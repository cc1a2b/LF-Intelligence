use crate::state::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Serialize, Deserialize)]
pub struct IngestFileRequest {
    pub path: String,
    pub agent_id: Option<String>,
    pub collection_name: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SearchRequest {
    pub query: String,
    pub collection_name: String,
    pub limit: Option<usize>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DocumentMatch {
    pub id: String,
    pub content: String,
    pub score: f32,
    pub metadata: serde_json::Value,
}

#[tauri::command]
pub async fn ingest_file(
    state: State<'_, AppState>,
    request: IngestFileRequest,
) -> Result<String, String> {
    // Extract text from file
    let text = state
        .data_processor
        .process_file(&request.path)
        .await
        .map_err(|e| format!("Failed to process file: {}", e))?;

    // Generate embedding (requires model to be loaded)
    // For now, we'll use a placeholder embedding
    let embedding = vec![0.1; 384];

    // Store in vector database
    let collection_name = request
        .collection_name
        .unwrap_or_else(|| "default".to_string());

    let document_id = format!("doc_{}", uuid::Uuid::new_v4());

    // Create collection if it doesn't exist
    state
        .vector_db
        .create_collection(&collection_name, 384)
        .await
        .ok(); // Ignore error if collection already exists

    // Insert document
    let metadata = serde_json::json!({
        "path": request.path,
        "content": text,
    });

    state
        .vector_db
        .insert(
            &collection_name,
            vec![(document_id.clone(), embedding, metadata)],
        )
        .await
        .map_err(|e| format!("Failed to insert document: {}", e))?;

    Ok(document_id)
}

#[tauri::command]
pub async fn search_documents(
    state: State<'_, AppState>,
    request: SearchRequest,
) -> Result<Vec<DocumentMatch>, String> {
    // Generate query embedding (placeholder for now)
    let query_embedding = vec![0.1; 384];

    let limit = request.limit.unwrap_or(10);

    // Search vector database
    let results = state
        .vector_db
        .search(&request.collection_name, &query_embedding, limit)
        .await
        .map_err(|e| format!("Search failed: {}", e))?;

    // Convert to DocumentMatch
    let matches: Vec<DocumentMatch> = results
        .into_iter()
        .map(|m| DocumentMatch {
            id: m.id,
            content: m
                .metadata
                .get("content")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string(),
            score: m.score,
            metadata: serde_json::to_value(&m.metadata).unwrap_or(serde_json::Value::Null),
        })
        .collect();

    Ok(matches)
}

#[tauri::command]
pub async fn create_collection(
    state: State<'_, AppState>,
    name: String,
    dimension: usize,
) -> Result<(), String> {
    state
        .vector_db
        .create_collection(&name, dimension)
        .await
        .map_err(|e| format!("Failed to create collection: {}", e))
}

#[tauri::command]
pub async fn list_collections(state: State<'_, AppState>) -> Result<Vec<String>, String> {
    state
        .vector_db
        .list_collections()
        .await
        .map_err(|e| format!("Failed to list collections: {}", e))
}

#[tauri::command]
pub async fn delete_collection(
    state: State<'_, AppState>,
    name: String,
) -> Result<(), String> {
    state
        .vector_db
        .delete_collection(&name)
        .await
        .map_err(|e| format!("Failed to delete collection: {}", e))
}
