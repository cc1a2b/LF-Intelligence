use crate::state::AppState;
use lfip_core::types::{Agent, AgentDefinition, AgentResponse};
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateAgentRequest {
    pub definition: AgentDefinition,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct QueryAgentRequest {
    pub agent_id: String,
    pub query: String,
}

#[tauri::command]
pub async fn create_agent(
    state: State<'_, AppState>,
    request: CreateAgentRequest,
) -> Result<String, String> {
    let agent = Agent::from_definition(request.definition)
        .map_err(|e| format!("Failed to create agent: {}", e))?;

    state
        .agent_manager
        .create_agent(agent)
        .await
        .map_err(|e| format!("Failed to register agent: {}", e))
}

#[tauri::command]
pub async fn list_agents(state: State<'_, AppState>) -> Result<Vec<Agent>, String> {
    Ok(state.agent_manager.list_agents().await)
}

#[tauri::command]
pub async fn start_agent(
    state: State<'_, AppState>,
    agent_id: String,
) -> Result<(), String> {
    state
        .agent_manager
        .start_agent(&agent_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn stop_agent(
    state: State<'_, AppState>,
    agent_id: String,
) -> Result<(), String> {
    state
        .agent_manager
        .stop_agent(&agent_id)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn query_agent(
    state: State<'_, AppState>,
    agent_id: String,
    query: String,
    context: Option<serde_json::Value>,
) -> Result<AgentResponse, String> {
    state
        .agent_manager
        .query_agent(&agent_id, &query)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_agent(
    state: State<'_, AppState>,
    agent_id: String,
) -> Result<(), String> {
    state
        .agent_manager
        .delete_agent(&agent_id)
        .await
        .map_err(|e| e.to_string())
}
