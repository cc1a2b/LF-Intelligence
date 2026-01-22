use crate::error::{LfipError, Result};
use crate::types::{Agent, AgentResponse, AgentStatus, Citation, ModelConfig};
use std::sync::Arc;
use tokio::sync::RwLock;

/// Agent executor with RAG capabilities
pub struct AgentExecutor {
    agent: Arc<RwLock<Agent>>,
    model_runtime: Option<Arc<lfip_model_runtime::ModelRuntime>>,
    vector_db: Option<Arc<lfip_vector_db::VectorDB>>,
    data_processor: Option<Arc<lfip_data_processor::DataProcessor>>,
}

impl AgentExecutor {
    /// Create a new agent executor
    pub fn new(agent: Agent) -> Self {
        Self {
            agent: Arc::new(RwLock::new(agent)),
            model_runtime: None,
            vector_db: None,
            data_processor: None,
        }
    }

    /// Set model runtime
    pub fn with_model_runtime(mut self, runtime: Arc<lfip_model_runtime::ModelRuntime>) -> Self {
        self.model_runtime = Some(runtime);
        self
    }

    /// Set vector database
    pub fn with_vector_db(mut self, db: Arc<lfip_vector_db::VectorDB>) -> Self {
        self.vector_db = Some(db);
        self
    }

    /// Set data processor
    pub fn with_data_processor(mut self, processor: Arc<lfip_data_processor::DataProcessor>) -> Self {
        self.data_processor = Some(processor);
        self
    }

    /// Start the agent
    pub async fn start(&self) -> Result<()> {
        let mut agent = self.agent.write().await;
        agent.status = AgentStatus::Starting;

        // Load model if not already loaded
        if let Some(ref runtime) = self.model_runtime {
            let model_path = agent.model.path.clone();
            let model_config = agent.model.clone();

            // Convert to lfip_core::ModelConfig
            let core_config = self.convert_model_config(&model_config);

            runtime.load_model(&model_path, core_config).await
                .map_err(|e| LfipError::Agent(format!("Failed to load model: {}", e)))?;

            tracing::info!("Model loaded for agent {}", agent.id);
        }

        agent.status = AgentStatus::Running;
        Ok(())
    }

    /// Stop the agent
    pub async fn stop(&self) -> Result<()> {
        let mut agent = self.agent.write().await;
        agent.status = AgentStatus::Stopping;

        // Cleanup resources
        // Model runtime handles cleanup automatically

        agent.status = AgentStatus::Stopped;
        Ok(())
    }

    /// Process a query using RAG pipeline
    pub async fn query(&self, query: &str) -> Result<AgentResponse> {
        let agent = self.agent.read().await;

        // Check if agent is running
        if !matches!(agent.status, AgentStatus::Running) {
            return Err(LfipError::Agent(format!(
                "Agent {} is not running (status: {:?})",
                agent.id, agent.status
            )));
        }

        tracing::info!("Processing query for agent {}: {}", agent.id, query);

        // Step 1: Retrieve relevant context from vector database
        let context_chunks = if let Some(ref vector_db) = self.vector_db {
            self.retrieve_context(vector_db, query, 5).await?
        } else {
            vec![]
        };

        // Step 2: Build prompt with context
        let prompt = self.build_prompt(&agent, query, &context_chunks);

        // Step 3: Generate response using model
        let response_text = if let Some(ref runtime) = self.model_runtime {
            self.generate_response(runtime, &prompt, &agent.model).await?
        } else {
            format!("No model runtime available. Echo: {}", query)
        };

        // Step 4: Create citations from context chunks
        let citations = context_chunks
            .into_iter()
            .map(|(doc_id, chunk_id, score, excerpt)| Citation {
                document_id: doc_id,
                chunk_id,
                score,
                excerpt,
            })
            .collect();

        Ok(AgentResponse {
            content: response_text,
            citations,
            metadata: std::collections::HashMap::new(),
        })
    }

    /// Retrieve relevant context from vector database
    async fn retrieve_context(
        &self,
        vector_db: &Arc<lfip_vector_db::VectorDB>,
        query: &str,
        k: usize,
    ) -> Result<Vec<(String, String, f32, String)>> {
        // Generate query embedding
        let query_embedding = if let Some(ref runtime) = self.model_runtime {
            // Use embedding model or same model for embeddings
            let agent = self.agent.read().await;
            let model_id = format!("agent_{}_model", agent.id);

            runtime.embed(&model_id, query).await
                .map_err(|e| LfipError::Agent(format!("Failed to generate embedding: {}", e)))?
        } else {
            return Ok(vec![]);
        };

        // Search vector database
        let agent = self.agent.read().await;
        let collection_name = format!("agent_{}_docs", agent.id);

        let matches = vector_db
            .search(&collection_name, &query_embedding, k)
            .await
            .map_err(|e| LfipError::Agent(format!("Vector search failed: {}", e)))?;

        // Convert matches to context chunks
        let mut chunks = Vec::new();
        for m in matches {
            let doc_id = m.id.clone();
            let chunk_id = m.metadata.get("chunk_id")
                .and_then(|v| v.as_str())
                .unwrap_or("0")
                .to_string();
            let content = m.metadata.get("content")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();

            chunks.push((doc_id, chunk_id, m.score, content));
        }

        Ok(chunks)
    }

    /// Build prompt with system message and context
    fn build_prompt(
        &self,
        agent: &Agent,
        query: &str,
        context_chunks: &[(String, String, f32, String)],
    ) -> String {
        let mut prompt = String::new();

        // Add system prompt
        prompt.push_str(&agent.system_prompt);
        prompt.push_str("\n\n");

        // Add context if available
        if !context_chunks.is_empty() {
            prompt.push_str("Context from knowledge base:\n");
            for (idx, (_, _, score, content)) in context_chunks.iter().enumerate() {
                prompt.push_str(&format!("[{}] (relevance: {:.2}) {}\n", idx + 1, score, content));
            }
            prompt.push_str("\n");
        }

        // Add user query
        prompt.push_str(&format!("User: {}\n", query));
        prompt.push_str("Assistant:");

        prompt
    }

    /// Generate response using model runtime
    async fn generate_response(
        &self,
        runtime: &Arc<lfip_model_runtime::ModelRuntime>,
        prompt: &str,
        _model_config: &ModelConfig,
    ) -> Result<String> {
        let agent = self.agent.read().await;
        let model_id = format!("agent_{}_model", agent.id);

        // Tokenize prompt
        // For now, we'll use a simple character-level tokenization
        // In production, this should use the model's tokenizer
        let tokens: Vec<u32> = prompt.chars().map(|c| c as u32).collect();

        // Generate response
        let result = runtime.infer(&model_id, &tokens).await
            .map_err(|e| LfipError::Agent(format!("Inference failed: {}", e)))?;

        Ok(result.text)
    }

    /// Convert agent ModelConfig to core ModelConfig
    fn convert_model_config(&self, config: &ModelConfig) -> crate::ModelConfig {
        crate::ModelConfig {
            model_type: Some(match config.r#type {
                crate::types::ModelType::Llm => "causal-lm".to_string(),
                crate::types::ModelType::Embedding => "embedding".to_string(),
                crate::types::ModelType::Classifier => "classifier".to_string(),
            }),
            max_length: Some(config.parameters.context_length),
            embedding_dimension: None,
            quantization: config.quantization.as_ref().map(|q| match q {
                crate::types::Quantization::Q4Bit => "4bit".to_string(),
                crate::types::Quantization::Q8Bit => "8bit".to_string(),
                crate::types::Quantization::Fp16 => "fp16".to_string(),
            }),
        }
    }

    /// Get agent status
    pub async fn status(&self) -> AgentStatus {
        self.agent.read().await.status.clone()
    }

    /// Get agent clone
    pub async fn get_agent(&self) -> Agent {
        self.agent.read().await.clone()
    }
}

/// Agent manager for handling multiple agents
pub struct AgentManager {
    executors: Arc<RwLock<std::collections::HashMap<String, Arc<AgentExecutor>>>>,
    model_runtime: Arc<lfip_model_runtime::ModelRuntime>,
    vector_db: Arc<lfip_vector_db::VectorDB>,
    data_processor: Arc<lfip_data_processor::DataProcessor>,
}

impl AgentManager {
    /// Create a new agent manager
    pub fn new(
        model_runtime: Arc<lfip_model_runtime::ModelRuntime>,
        vector_db: Arc<lfip_vector_db::VectorDB>,
        data_processor: Arc<lfip_data_processor::DataProcessor>,
    ) -> Self {
        Self {
            executors: Arc::new(RwLock::new(std::collections::HashMap::new())),
            model_runtime,
            vector_db,
            data_processor,
        }
    }

    /// Create and register a new agent
    pub async fn create_agent(&self, agent: Agent) -> Result<String> {
        let id = agent.id.clone();

        let executor = Arc::new(
            AgentExecutor::new(agent)
                .with_model_runtime(self.model_runtime.clone())
                .with_vector_db(self.vector_db.clone())
                .with_data_processor(self.data_processor.clone()),
        );

        self.executors.write().await.insert(id.clone(), executor);

        Ok(id)
    }

    /// Get an agent executor by ID
    pub async fn get_executor(&self, agent_id: &str) -> Option<Arc<AgentExecutor>> {
        self.executors.read().await.get(agent_id).cloned()
    }

    /// List all agents
    pub async fn list_agents(&self) -> Vec<Agent> {
        let executors = self.executors.read().await;
        let mut agents = Vec::new();

        for executor in executors.values() {
            agents.push(executor.get_agent().await);
        }

        agents
    }

    /// Start an agent
    pub async fn start_agent(&self, agent_id: &str) -> Result<()> {
        let executor = self.get_executor(agent_id).await
            .ok_or_else(|| LfipError::Agent(format!("Agent {} not found", agent_id)))?;

        executor.start().await
    }

    /// Stop an agent
    pub async fn stop_agent(&self, agent_id: &str) -> Result<()> {
        let executor = self.get_executor(agent_id).await
            .ok_or_else(|| LfipError::Agent(format!("Agent {} not found", agent_id)))?;

        executor.stop().await
    }

    /// Query an agent
    pub async fn query_agent(&self, agent_id: &str, query: &str) -> Result<AgentResponse> {
        let executor = self.get_executor(agent_id).await
            .ok_or_else(|| LfipError::Agent(format!("Agent {} not found", agent_id)))?;

        executor.query(query).await
    }

    /// Delete an agent
    pub async fn delete_agent(&self, agent_id: &str) -> Result<()> {
        // Stop the agent first
        if let Some(executor) = self.get_executor(agent_id).await {
            let _ = executor.stop().await;
        }

        // Remove from registry
        self.executors.write().await.remove(agent_id);

        Ok(())
    }
}
