use async_trait::async_trait;
use lfip_core::error::{LfipError, Result};
use std::path::Path;

/// Trait for handling different document formats
#[async_trait]
pub trait FormatHandler: Send + Sync {
    async fn extract_text(&self, path: &str) -> Result<String>;
    fn supported_formats(&self) -> Vec<&str>;
    fn can_handle(&self, path: &str) -> bool {
        if let Some(extension) = Path::new(path)
            .extension()
            .and_then(|e| e.to_str())
        {
            self.supported_formats().contains(&extension.to_lowercase().as_str())
        } else {
            false
        }
    }
}

/// Plain text file handler
pub struct TextHandler;

#[async_trait]
impl FormatHandler for TextHandler {
    async fn extract_text(&self, path: &str) -> Result<String> {
        tokio::fs::read_to_string(path)
            .await
            .map_err(|e| LfipError::Io(e))
    }

    fn supported_formats(&self) -> Vec<&str> {
        vec!["txt", "md", "markdown", "log", "json", "xml", "csv", "yaml", "yml", "toml"]
    }
}

/// PDF file handler
pub struct PdfHandler;

#[async_trait]
impl FormatHandler for PdfHandler {
    async fn extract_text(&self, path: &str) -> Result<String> {
        // Run blocking PDF extraction in tokio blocking thread
        let path = path.to_string();
        tokio::task::spawn_blocking(move || {
            match pdf_extract::extract_text(&path) {
                Ok(text) => Ok(text),
                Err(e) => Err(LfipError::DataProcessor(format!(
                    "PDF extraction failed: {}",
                    e
                ))),
            }
        })
        .await
        .map_err(|e| LfipError::DataProcessor(format!("Task join error: {}", e)))?
    }

    fn supported_formats(&self) -> Vec<&str> {
        vec!["pdf"]
    }
}

/// DOCX (Microsoft Word) file handler
pub struct DocxHandler;

#[async_trait]
impl FormatHandler for DocxHandler {
    async fn extract_text(&self, path: &str) -> Result<String> {
        let path = path.to_string();
        tokio::task::spawn_blocking(move || {
            Self::extract_docx_text(&path)
        })
        .await
        .map_err(|e| LfipError::DataProcessor(format!("Task join error: {}", e)))?
    }

    fn supported_formats(&self) -> Vec<&str> {
        vec!["docx"]
    }
}

impl DocxHandler {
    fn extract_docx_text(path: &str) -> Result<String> {
        use std::fs::File;
        use std::io::Read;
        use zip::ZipArchive;

        // Open DOCX file (which is a ZIP archive)
        let file = File::open(path)
            .map_err(|e| LfipError::DataProcessor(format!("Failed to open DOCX: {}", e)))?;

        let mut archive = ZipArchive::new(file)
            .map_err(|e| LfipError::DataProcessor(format!("Failed to read DOCX archive: {}", e)))?;

        // Extract document.xml which contains the text content
        let mut document_xml = archive
            .by_name("word/document.xml")
            .map_err(|e| LfipError::DataProcessor(format!("Failed to find document.xml: {}", e)))?;

        let mut xml_content = String::new();
        document_xml.read_to_string(&mut xml_content)
            .map_err(|e| LfipError::DataProcessor(format!("Failed to read document.xml: {}", e)))?;

        // Extract text from XML (simple approach - finds all <w:t> tags)
        let text = Self::extract_text_from_xml(&xml_content);

        Ok(text)
    }

    fn extract_text_from_xml(xml: &str) -> String {
        use regex::Regex;

        // Simple XML parsing to extract text nodes
        let re = Regex::new(r"<w:t[^>]*>(.*?)</w:t>").unwrap();
        let mut text_parts = Vec::new();

        for cap in re.captures_iter(xml) {
            if let Some(text) = cap.get(1) {
                text_parts.push(text.as_str());
            }
        }

        text_parts.join("")
    }
}

/// XLSX (Microsoft Excel) file handler
pub struct XlsxHandler;

#[async_trait]
impl FormatHandler for XlsxHandler {
    async fn extract_text(&self, path: &str) -> Result<String> {
        let path = path.to_string();
        tokio::task::spawn_blocking(move || {
            Self::extract_xlsx_text(&path)
        })
        .await
        .map_err(|e| LfipError::DataProcessor(format!("Task join error: {}", e)))?
    }

    fn supported_formats(&self) -> Vec<&str> {
        vec!["xlsx", "xlsm", "xlsb", "xls"]
    }
}

impl XlsxHandler {
    fn extract_xlsx_text(path: &str) -> Result<String> {
        use calamine::{open_workbook_auto, Reader};

        let mut workbook = open_workbook_auto(path)
            .map_err(|e| LfipError::DataProcessor(format!("Failed to open Excel file: {}", e)))?;

        let mut all_text = Vec::new();

        // Iterate through all worksheets
        for sheet_name in workbook.sheet_names().to_owned() {
            if let Ok(range) = workbook.worksheet_range(&sheet_name) {
                all_text.push(format!("=== Sheet: {} ===\n", sheet_name));

                // Extract all cell values
                for row in range.rows() {
                    let row_text: Vec<String> = row
                        .iter()
                        .map(|cell| cell.to_string())
                        .filter(|s| !s.is_empty())
                        .collect();

                    if !row_text.is_empty() {
                        all_text.push(row_text.join("\t"));
                        all_text.push("\n".to_string());
                    }
                }

                all_text.push("\n".to_string());
            }
        }

        Ok(all_text.join(""))
    }
}

/// HTML file handler
pub struct HtmlHandler;

#[async_trait]
impl FormatHandler for HtmlHandler {
    async fn extract_text(&self, path: &str) -> Result<String> {
        let html_content = tokio::fs::read_to_string(path)
            .await
            .map_err(|e| LfipError::Io(e))?;

        Ok(Self::strip_html_tags(&html_content))
    }

    fn supported_formats(&self) -> Vec<&str> {
        vec!["html", "htm"]
    }
}

impl HtmlHandler {
    fn strip_html_tags(html: &str) -> String {
        use regex::Regex;

        // Remove script and style tags with content
        let script_re = Regex::new(r"<(script|style)[^>]*>.*?</\1>").unwrap();
        let mut text = script_re.replace_all(html, "").to_string();

        // Remove HTML tags
        let tag_re = Regex::new(r"<[^>]+>").unwrap();
        text = tag_re.replace_all(&text, " ").to_string();

        // Decode HTML entities
        text = text
            .replace("&nbsp;", " ")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&amp;", "&")
            .replace("&quot;", "\"")
            .replace("&#39;", "'");

        // Clean up whitespace
        let whitespace_re = Regex::new(r"\s+").unwrap();
        text = whitespace_re.replace_all(&text, " ").to_string();

        text.trim().to_string()
    }
}

/// Code file handler (supports multiple programming languages)
pub struct CodeHandler;

#[async_trait]
impl FormatHandler for CodeHandler {
    async fn extract_text(&self, path: &str) -> Result<String> {
        tokio::fs::read_to_string(path)
            .await
            .map_err(|e| LfipError::Io(e))
    }

    fn supported_formats(&self) -> Vec<&str> {
        vec![
            "rs", "py", "js", "ts", "tsx", "jsx", "java", "c", "cpp", "h", "hpp",
            "go", "rb", "php", "swift", "kt", "cs", "sh", "bash", "sql", "r",
        ]
    }
}

/// Format handler registry
pub struct FormatHandlerRegistry {
    handlers: Vec<Box<dyn FormatHandler>>,
}

impl FormatHandlerRegistry {
    /// Create a new registry with all default handlers
    pub fn new() -> Self {
        let mut registry = Self {
            handlers: Vec::new(),
        };

        // Register all handlers
        registry.register(Box::new(TextHandler));
        registry.register(Box::new(PdfHandler));
        registry.register(Box::new(DocxHandler));
        registry.register(Box::new(XlsxHandler));
        registry.register(Box::new(HtmlHandler));
        registry.register(Box::new(CodeHandler));

        registry
    }

    /// Register a custom format handler
    pub fn register(&mut self, handler: Box<dyn FormatHandler>) {
        self.handlers.push(handler);
    }

    /// Extract text from a file using the appropriate handler
    pub async fn extract_text(&self, path: &str) -> Result<String> {
        // Find handler that supports this file format
        for handler in &self.handlers {
            if handler.can_handle(path) {
                tracing::debug!("Extracting text from {} using handler", path);
                return handler.extract_text(path).await;
            }
        }

        Err(LfipError::DataProcessor(format!(
            "No handler found for file: {}",
            path
        )))
    }

    /// Get all supported formats
    pub fn supported_formats(&self) -> Vec<String> {
        let mut formats: Vec<String> = self
            .handlers
            .iter()
            .flat_map(|h| h.supported_formats())
            .map(|s| s.to_string())
            .collect();

        formats.sort();
        formats.dedup();
        formats
    }
}

impl Default for FormatHandlerRegistry {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_html_strip_tags() {
        let html = r#"<html><body><h1>Title</h1><p>Paragraph with <b>bold</b> text.</p></body></html>"#;
        let text = HtmlHandler::strip_html_tags(html);
        assert!(text.contains("Title"));
        assert!(text.contains("Paragraph"));
        assert!(text.contains("bold"));
        assert!(!text.contains("<"));
    }

    #[test]
    fn test_supported_formats() {
        let registry = FormatHandlerRegistry::new();
        let formats = registry.supported_formats();

        assert!(formats.contains(&"pdf".to_string()));
        assert!(formats.contains(&"docx".to_string()));
        assert!(formats.contains(&"xlsx".to_string()));
        assert!(formats.contains(&"txt".to_string()));
    }
}
