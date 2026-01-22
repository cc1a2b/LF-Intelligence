use crate::state::AppState;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Serialize, Deserialize)]
pub struct ModelInfo {
    pub id: String,
    pub name: String,
    pub path: String,
    pub loaded: bool,
}

#[tauri::command]
pub async fn list_models(state: State<'_, AppState>) -> Result<Vec<ModelInfo>, String> {
    let loaded_models = state.model_runtime.list_loaded_models().await;

    let models: Vec<ModelInfo> = loaded_models
        .into_iter()
        .map(|m| ModelInfo {
            id: m.id,
            name: std::path::Path::new(&m.path)
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("Unknown")
                .to_string(),
            path: m.path,
            loaded: m.loaded,
        })
        .collect();

    Ok(models)
}

#[tauri::command]
pub async fn load_model(
    state: State<'_, AppState>,
    path: String,
    model_type: Option<String>,
) -> Result<String, String> {
    // Create model config
    let config = lfip_core::ModelConfig {
        model_type,
        max_length: Some(2048),
        embedding_dimension: Some(384),
        quantization: None,
    };

    state
        .model_runtime
        .load_model(&path, config)
        .await
        .map_err(|e| format!("Failed to load model: {}", e))
}

#[tauri::command]
pub async fn unload_model(
    state: State<'_, AppState>,
    model_id: String,
) -> Result<(), String> {
    state
        .model_runtime
        .unload_model(&model_id)
        .await
        .map_err(|e| format!("Failed to unload model: {}", e))
}

#[tauri::command]
pub async fn generate_text(
    state: State<'_, AppState>,
    model_id: String,
    prompt: String,
) -> Result<String, String> {
    // Tokenize prompt (simple character-based for now)
    let tokens: Vec<u32> = prompt.chars().map(|c| c as u32).collect();

    let result = state
        .model_runtime
        .infer(&model_id, &tokens)
        .await
        .map_err(|e| format!("Text generation failed: {}", e))?;

    Ok(result.text)
}

#[tauri::command]
pub async fn generate_embedding(
    state: State<'_, AppState>,
    model_id: String,
    text: String,
) -> Result<Vec<f32>, String> {
    state
        .model_runtime
        .embed(&model_id, &text)
        .await
        .map_err(|e| format!("Embedding generation failed: {}", e))
}
