use crate::error::{LfipError, Result};
use crate::types::{Agent, AgentDefinition, AgentStatus, ModelConfig, MemoryConfig};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tokio::sync::RwLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PersistedAgent {
    pub id: String,
    pub name: String,
    pub description: String,
    pub model: ModelConfig,
    pub data_sources: Vec<serde_json::Value>,
    pub tools: Vec<serde_json::Value>,
    pub system_prompt: String,
    pub temperature: f64,
    pub max_tokens: u32,
    pub memory: MemoryConfig,
    pub plugins: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PersistenceConfig {
    pub data_dir: PathBuf,
    pub agents_file: String,
    pub settings_file: String,
}

impl Default for PersistenceConfig {
    fn default() -> Self {
        Self {
            data_dir: PathBuf::from("./data"),
            agents_file: "agents.json".to_string(),
            settings_file: "settings.json".to_string(),
        }
    }
}

pub struct PersistenceLayer {
    config: PersistenceConfig,
    agents_cache: Arc<RwLock<HashMap<String, PersistedAgent>>>,
    settings_cache: Arc<RwLock<HashMap<String, serde_json::Value>>>,
}

impl PersistenceLayer {
    pub fn new(config: PersistenceConfig) -> Result<Self> {
        std::fs::create_dir_all(&config.data_dir).map_err(|e| {
            LfipError::Io(e)
        })?;

        Ok(Self {
            config,
            agents_cache: Arc::new(RwLock::new(HashMap::new())),
            settings_cache: Arc::new(RwLock::new(HashMap::new())),
        })
    }

    pub async fn load(&self) -> Result<()> {
        self.load_agents().await?;
        self.load_settings().await?;
        Ok(())
    }

    async fn load_agents(&self) -> Result<()> {
        let agents_path = self.config.data_dir.join(&self.config.agents_file);

        if !agents_path.exists() {
            return Ok(());
        }

        let data = tokio::fs::read_to_string(&agents_path)
            .await
            .map_err(|e| LfipError::Io(e))?;

        let agents: Vec<PersistedAgent> = serde_json::from_str(&data).map_err(|e| {
            LfipError::Serialization(format!("Failed to parse agents file: {}", e))
        })?;

        let mut cache = self.agents_cache.write().await;
        for agent in agents {
            cache.insert(agent.id.clone(), agent);
        }

        tracing::info!("Loaded {} agents from disk", cache.len());
        Ok(())
    }

    async fn load_settings(&self) -> Result<()> {
        let settings_path = self.config.data_dir.join(&self.config.settings_file);

        if !settings_path.exists() {
            return Ok(());
        }

        let data = tokio::fs::read_to_string(&settings_path)
            .await
            .map_err(|e| LfipError::Io(e))?;

        let settings: HashMap<String, serde_json::Value> =
            serde_json::from_str(&data).map_err(|e| {
                LfipError::Serialization(format!("Failed to parse settings file: {}", e))
            })?;

        let mut cache = self.settings_cache.write().await;
        *cache = settings;

        tracing::info!("Loaded settings from disk");
        Ok(())
    }

    pub async fn save_agent(&self, agent: PersistedAgent) -> Result<()> {
        {
            let mut cache = self.agents_cache.write().await;
            cache.insert(agent.id.clone(), agent);
        }
        self.flush_agents().await
    }

    pub async fn delete_agent(&self, agent_id: &str) -> Result<()> {
        {
            let mut cache = self.agents_cache.write().await;
            cache.remove(agent_id);
        }
        self.flush_agents().await
    }

    pub async fn list_agents(&self) -> Vec<PersistedAgent> {
        let cache = self.agents_cache.read().await;
        cache.values().cloned().collect()
    }

    pub async fn get_agent(&self, agent_id: &str) -> Option<PersistedAgent> {
        let cache = self.agents_cache.read().await;
        cache.get(agent_id).cloned()
    }

    pub async fn set_setting(&self, key: &str, value: serde_json::Value) -> Result<()> {
        {
            let mut cache = self.settings_cache.write().await;
            cache.insert(key.to_string(), value);
        }
        self.flush_settings().await
    }

    pub async fn get_setting(&self, key: &str) -> Option<serde_json::Value> {
        let cache = self.settings_cache.read().await;
        cache.get(key).cloned()
    }

    pub async fn delete_setting(&self, key: &str) -> Result<()> {
        {
            let mut cache = self.settings_cache.write().await;
            cache.remove(key);
        }
        self.flush_settings().await
    }

    pub async fn list_settings(&self) -> HashMap<String, serde_json::Value> {
        let cache = self.settings_cache.read().await;
        cache.clone()
    }

    async fn flush_agents(&self) -> Result<()> {
        let cache = self.agents_cache.read().await;
        let agents: Vec<&PersistedAgent> = cache.values().collect();

        let data = serde_json::to_string_pretty(&agents).map_err(|e| {
            LfipError::Serialization(format!("Failed to serialize agents: {}", e))
        })?;

        let agents_path = self.config.data_dir.join(&self.config.agents_file);
        tokio::fs::write(&agents_path, data)
            .await
            .map_err(|e| LfipError::Io(e))?;

        Ok(())
    }

    async fn flush_settings(&self) -> Result<()> {
        let cache = self.settings_cache.read().await;

        let data = serde_json::to_string_pretty(&*cache).map_err(|e| {
            LfipError::Serialization(format!("Failed to serialize settings: {}", e))
        })?;

        let settings_path = self.config.data_dir.join(&self.config.settings_file);
        tokio::fs::write(&settings_path, data)
            .await
            .map_err(|e| LfipError::Io(e))?;

        Ok(())
    }

    pub async fn flush_all(&self) -> Result<()> {
        self.flush_agents().await?;
        self.flush_settings().await?;
        Ok(())
    }
}

impl Default for PersistenceLayer {
    fn default() -> Self {
        Self::new(PersistenceConfig::default()).expect("Failed to create default persistence layer")
    }
}
