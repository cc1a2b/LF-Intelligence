use crate::model::{ModelHandle, ModelInfo, GenerationResult};
use lfip_core::error::Result;
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::RwLock;
use uuid::Uuid;

pub struct ModelRuntime {
    models: Arc<RwLock<HashMap<String, ModelHandle>>>,
}

impl ModelRuntime {
    pub fn new() -> Self {
        Self {
            models: Arc::new(RwLock::new(HashMap::new())),
        }
    }

    pub async fn load_model(
        &self,
        path: &str,
        config: lfip_core::ModelConfig,
    ) -> Result<String> {
        let handle_id = Uuid::new_v4().to_string();
        let handle = ModelHandle::new(handle_id.clone(), path, config)?;

        self.models.write().await.insert(handle_id.clone(), handle);
        Ok(handle_id)
    }

    pub async fn infer(
        &self,
        handle_id: &str,
        input: &[u32],
    ) -> Result<GenerationResult> {
        let models = self.models.read().await;
        let handle = models
            .get(handle_id)
            .ok_or_else(|| lfip_core::error::LfipError::Model("Model not found".to_string()))?;

        handle.infer(input).await
    }

    pub async fn embed(&self, handle_id: &str, text: &str) -> Result<Vec<f32>> {
        let models = self.models.read().await;
        let handle = models
            .get(handle_id)
            .ok_or_else(|| lfip_core::error::LfipError::Model("Model not found".to_string()))?;

        handle.embed(text).await
    }

    pub async fn unload_model(&self, handle_id: &str) -> Result<()> {
        self.models.write().await.remove(handle_id);
        Ok(())
    }

    pub async fn list_loaded_models(&self) -> Vec<ModelInfo> {
        let models = self.models.read().await;
        models
            .values()
            .map(|handle| handle.info())
            .collect()
    }
}

impl Default for ModelRuntime {
    fn default() -> Self {
        Self::new()
    }
}

