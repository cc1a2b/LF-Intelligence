use lfip_core::AgentManager;
use lfip_data_processor::DataProcessor;
use lfip_model_runtime::ModelRuntime;
use lfip_vector_db::VectorDB;
use std::sync::Arc;

/// Application state with all core services
pub struct AppState {
    pub agent_manager: Arc<AgentManager>,
    pub model_runtime: Arc<ModelRuntime>,
    pub vector_db: Arc<VectorDB>,
    pub data_processor: Arc<DataProcessor>,
}

impl AppState {
    pub fn new() -> Self {
        // Initialize core services
        let model_runtime = Arc::new(ModelRuntime::new());
        let vector_db = Arc::new(VectorDB::new());
        let data_processor = Arc::new(DataProcessor::new());

        // Create agent manager with dependencies
        let agent_manager = Arc::new(AgentManager::new(
            model_runtime.clone(),
            vector_db.clone(),
            data_processor.clone(),
        ));

        Self {
            agent_manager,
            model_runtime,
            vector_db,
            data_processor,
        }
    }
}

impl Default for AppState {
    fn default() -> Self {
        Self::new()
    }
}
