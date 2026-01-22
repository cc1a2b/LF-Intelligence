use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Serialize, Deserialize)]
pub struct FileMetadata {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub is_dir: bool,
    pub extension: Option<String>,
    pub modified: Option<String>,
    pub created: Option<String>,
}

#[tauri::command]
pub async fn path_exists(path: String) -> Result<bool, String> {
    Ok(std::path::Path::new(&path).exists())
}

#[tauri::command]
pub async fn read_file(path: String) -> Result<String, String> {
    tokio::fs::read_to_string(&path)
        .await
        .map_err(|e| format!("Failed to read file: {}", e))
}

#[tauri::command]
pub async fn write_file(path: String, content: String) -> Result<(), String> {
    // Create parent directories if they don't exist
    if let Some(parent) = std::path::Path::new(&path).parent() {
        tokio::fs::create_dir_all(parent)
            .await
            .map_err(|e| format!("Failed to create parent directories: {}", e))?;
    }

    tokio::fs::write(&path, content)
        .await
        .map_err(|e| format!("Failed to write file: {}", e))
}

#[tauri::command]
pub async fn delete_file(path: String) -> Result<(), String> {
    let path_obj = std::path::Path::new(&path);

    if path_obj.is_dir() {
        tokio::fs::remove_dir_all(&path)
            .await
            .map_err(|e| format!("Failed to delete directory: {}", e))
    } else {
        tokio::fs::remove_file(&path)
            .await
            .map_err(|e| format!("Failed to delete file: {}", e))
    }
}

#[tauri::command]
pub async fn list_files(
    path: String,
    recursive: bool,
    pattern: Option<String>,
    max_files: Option<usize>,
) -> Result<Vec<String>, String> {
    let mut files = Vec::new();
    let max = max_files.unwrap_or(1000);

    collect_files(&path, recursive, &pattern, &mut files, max)
        .await
        .map_err(|e| format!("Failed to list files: {}", e))?;

    Ok(files)
}

async fn collect_files(
    path: &str,
    recursive: bool,
    pattern: &Option<String>,
    files: &mut Vec<String>,
    max: usize,
) -> Result<(), std::io::Error> {
    if files.len() >= max {
        return Ok(());
    }

    let mut entries = tokio::fs::read_dir(path).await?;

    while let Some(entry) = entries.next_entry().await? {
        if files.len() >= max {
            break;
        }

        let path = entry.path();
        let path_str = path.to_string_lossy().to_string();

        if path.is_file() {
            // Check pattern match
            if let Some(ref pat) = pattern {
                if !matches_pattern(&path_str, pat) {
                    continue;
                }
            }

            files.push(path_str);
        } else if path.is_dir() && recursive {
            collect_files(&path_str, recursive, pattern, files, max).await?;
        }
    }

    Ok(())
}

fn matches_pattern(path: &str, pattern: &str) -> bool {
    if pattern == "*" {
        return true;
    }

    // Simple glob matching
    let regex_pattern = pattern
        .replace('.', "\\.")
        .replace('*', ".*")
        .replace('?', ".");

    if let Ok(re) = regex::Regex::new(&format!("^{}$", regex_pattern)) {
        re.is_match(path)
    } else {
        true
    }
}

#[tauri::command]
pub async fn get_file_metadata(path: String) -> Result<FileMetadata, String> {
    let path_obj = PathBuf::from(&path);

    let metadata = tokio::fs::metadata(&path)
        .await
        .map_err(|e| format!("Failed to get metadata: {}", e))?;

    let name = path_obj
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("")
        .to_string();

    let extension = path_obj
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_string());

    let modified = metadata
        .modified()
        .ok()
        .and_then(|t| {
            t.duration_since(std::time::UNIX_EPOCH)
                .ok()
                .map(|d| d.as_secs())
        })
        .map(|secs| chrono::DateTime::from_timestamp(secs as i64, 0)
            .map(|dt| dt.to_rfc3339())
            .unwrap_or_default());

    let created = metadata
        .created()
        .ok()
        .and_then(|t| {
            t.duration_since(std::time::UNIX_EPOCH)
                .ok()
                .map(|d| d.as_secs())
        })
        .map(|secs| chrono::DateTime::from_timestamp(secs as i64, 0)
            .map(|dt| dt.to_rfc3339())
            .unwrap_or_default());

    Ok(FileMetadata {
        name,
        path,
        size: metadata.len(),
        is_dir: metadata.is_dir(),
        extension,
        modified,
        created,
    })
}

#[tauri::command]
pub async fn create_directory(path: String) -> Result<(), String> {
    tokio::fs::create_dir_all(&path)
        .await
        .map_err(|e| format!("Failed to create directory: {}", e))
}
