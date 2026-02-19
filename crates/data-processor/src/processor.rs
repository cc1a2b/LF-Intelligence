use crate::chunking::{Chunker, ChunkingStrategy};
use crate::formats::FormatHandlerRegistry;
use lfip_core::error::{LfipError, Result};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProcessingOptions {
    pub chunking_strategy: ChunkingStrategy,
    pub chunk_size: usize,
    pub chunk_overlap: usize,
}

impl Default for ProcessingOptions {
    fn default() -> Self {
        Self {
            chunking_strategy: ChunkingStrategy::Semantic,
            chunk_size: 512,
            chunk_overlap: 64,
        }
    }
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
    format_registry: FormatHandlerRegistry,
}

impl DataProcessor {
    pub fn new() -> Self {
        Self {
            format_registry: FormatHandlerRegistry::new(),
        }
    }

    pub async fn process_file(
        &self,
        path: &str,
        options: ProcessingOptions,
    ) -> Result<ProcessingResult> {
        let file_path = Path::new(path);

        if !file_path.exists() {
            return Err(LfipError::DataProcessor(format!(
                "File not found: {}",
                path
            )));
        }

        let file_name = file_path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("unknown")
            .to_string();

        let file_extension = file_path
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_string();

        let file_size = std::fs::metadata(path)
            .map(|m| m.len())
            .unwrap_or(0);

        tracing::info!(
            "Processing file: {} ({}bytes, .{})",
            file_name,
            file_size,
            file_extension
        );

        // Extract text from file
        let text = self.format_registry.extract_text(path).await?;

        if text.trim().is_empty() {
            return Err(LfipError::DataProcessor(format!(
                "No text content extracted from: {}",
                path
            )));
        }

        tracing::info!("Extracted {} characters from {}", text.len(), file_name);

        // Chunk the text
        let text_chunks = Chunker::chunk(
            &text,
            &options.chunking_strategy,
            options.chunk_size,
            options.chunk_overlap,
        );

        let document_id = uuid::Uuid::new_v4().to_string();

        // Build chunks with metadata
        let mut chunks = Vec::new();
        let mut char_offset = 0;

        for (idx, chunk_text) in text_chunks.into_iter().enumerate() {
            if chunk_text.trim().is_empty() {
                continue;
            }

            let chunk_len = chunk_text.len();
            let chunk_id = format!("{}_{}", document_id, idx);

            let mut chunk_metadata = HashMap::new();
            chunk_metadata.insert(
                "chunk_index".to_string(),
                serde_json::Value::Number(serde_json::Number::from(idx)),
            );
            chunk_metadata.insert(
                "document_id".to_string(),
                serde_json::Value::String(document_id.clone()),
            );
            chunk_metadata.insert(
                "source_file".to_string(),
                serde_json::Value::String(file_name.clone()),
            );
            chunk_metadata.insert(
                "content".to_string(),
                serde_json::Value::String(chunk_text.clone()),
            );
            chunk_metadata.insert(
                "chunk_id".to_string(),
                serde_json::Value::String(chunk_id.clone()),
            );

            chunks.push(Chunk {
                id: chunk_id,
                content: chunk_text,
                start_index: char_offset,
                end_index: char_offset + chunk_len,
                metadata: chunk_metadata,
            });

            char_offset += chunk_len;
        }

        tracing::info!(
            "Created {} chunks from {} (avg {} chars/chunk)",
            chunks.len(),
            file_name,
            if chunks.is_empty() {
                0
            } else {
                text.len() / chunks.len()
            }
        );

        // Build document metadata
        let mut metadata = HashMap::new();
        metadata.insert(
            "file_name".to_string(),
            serde_json::Value::String(file_name),
        );
        metadata.insert(
            "file_extension".to_string(),
            serde_json::Value::String(file_extension),
        );
        metadata.insert(
            "file_size".to_string(),
            serde_json::Value::Number(serde_json::Number::from(file_size)),
        );
        metadata.insert(
            "original_length".to_string(),
            serde_json::Value::Number(serde_json::Number::from(text.len())),
        );
        metadata.insert(
            "num_chunks".to_string(),
            serde_json::Value::Number(serde_json::Number::from(chunks.len())),
        );
        metadata.insert(
            "chunking_strategy".to_string(),
            serde_json::to_value(&options.chunking_strategy)
                .unwrap_or(serde_json::Value::Null),
        );
        metadata.insert(
            "processed_at".to_string(),
            serde_json::Value::String(chrono::Utc::now().to_rfc3339()),
        );

        Ok(ProcessingResult {
            document_id,
            chunks,
            metadata,
        })
    }

    pub fn supported_formats(&self) -> Vec<String> {
        self.format_registry.supported_formats()
    }
}

impl Default for DataProcessor {
    fn default() -> Self {
        Self::new()
    }
}
