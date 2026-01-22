use crate::chunking::ChunkingStrategy;
use crate::formats::FormatHandler;
use lfip_core::error::Result;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProcessingOptions {
    pub chunking_strategy: ChunkingStrategy,
    pub chunk_size: usize,
    pub chunk_overlap: usize,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ProcessingResult {
    pub document_id: String,
    pub chunks: Vec<Chunk>,
    pub metadata: HashMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Chunk {
    pub id: String,
    pub content: String,
    pub start_index: usize,
    pub end_index: usize,
    pub metadata: HashMap<String, serde_json::Value>,
}

pub struct DataProcessor {
    format_handlers: HashMap<String, Box<dyn FormatHandler>>,
}

impl DataProcessor {
    pub fn new() -> Self {
        Self {
            format_handlers: HashMap::new(),
        }
    }

    pub async fn process_file(
        &self,
        path: &str,
        options: ProcessingOptions,
    ) -> Result<ProcessingResult> {
        // TODO: Implement file processing
        Ok(ProcessingResult {
            document_id: uuid::Uuid::new_v4().to_string(),
            chunks: vec![],
            metadata: HashMap::new(),
        })
    }

    pub fn register_format_handler(
        &mut self,
        format: String,
        handler: Box<dyn FormatHandler>,
    ) {
        self.format_handlers.insert(format, handler);
    }
}

impl Default for DataProcessor {
    fn default() -> Self {
        Self::new()
    }
}

