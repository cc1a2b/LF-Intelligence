use thiserror::Error;

#[derive(Error, Debug)]
pub enum LfipError {
    #[error("Agent error: {0}")]
    Agent(String),

    #[error("Model error: {0}")]
    Model(String),

    #[error("Vector DB error: {0}")]
    VectorDb(String),

    #[error("Data processing error: {0}")]
    DataProcessing(String),

    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Serialization error: {0}")]
    Serialization(#[from] serde_json::Error),

    #[error("Configuration error: {0}")]
    Configuration(String),
}

pub type Result<T> = std::result::Result<T, LfipError>;

