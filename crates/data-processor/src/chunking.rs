use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ChunkingStrategy {
    FixedSize,
    Semantic,
    SlidingWindow,
    Hierarchical,
    Custom(String),
}

pub struct Chunker;

impl Chunker {
    pub fn chunk(
        text: &str,
        strategy: &ChunkingStrategy,
        chunk_size: usize,
        overlap: usize,
    ) -> Vec<String> {
        match strategy {
            ChunkingStrategy::FixedSize => {
                Self::fixed_size_chunking(text, chunk_size, overlap)
            }
            ChunkingStrategy::Semantic => {
                Self::semantic_chunking(text, chunk_size)
            }
            ChunkingStrategy::SlidingWindow => {
                Self::sliding_window_chunking(text, chunk_size, overlap)
            }
            _ => Self::fixed_size_chunking(text, chunk_size, overlap),
        }
    }

    fn fixed_size_chunking(text: &str, chunk_size: usize, overlap: usize) -> Vec<String> {
        let mut chunks = Vec::new();
        let chars: Vec<char> = text.chars().collect();
        let mut start = 0;

        while start < chars.len() {
            let end = (start + chunk_size).min(chars.len());
            let chunk: String = chars[start..end].iter().collect();
            chunks.push(chunk);
            start = end.saturating_sub(overlap);
        }

        chunks
    }

    fn semantic_chunking(text: &str, chunk_size: usize) -> Vec<String> {
        // Simple sentence-based chunking
        let sentences: Vec<&str> = text
            .split(|c: char| c == '.' || c == '!' || c == '?')
            .collect();

        let mut chunks = Vec::new();
        let mut current_chunk = String::new();

        for sentence in sentences {
            if current_chunk.len() + sentence.len() > chunk_size && !current_chunk.is_empty() {
                chunks.push(current_chunk.trim().to_string());
                current_chunk = String::new();
            }
            current_chunk.push_str(sentence);
            current_chunk.push('.');
        }

        if !current_chunk.is_empty() {
            chunks.push(current_chunk.trim().to_string());
        }

        chunks
    }

    fn sliding_window_chunking(text: &str, chunk_size: usize, overlap: usize) -> Vec<String> {
        Self::fixed_size_chunking(text, chunk_size, overlap)
    }
}

