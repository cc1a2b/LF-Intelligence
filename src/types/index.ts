export interface Agent {
  id: string;
  name: string;
  description: string;
  model: ModelConfig;
  dataSources: DataSourceConfig[];
  tools: ToolConfig[];
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  memory: MemoryConfig;
  plugins: string[];
  status: AgentStatus;
}

export interface ModelConfig {
  type: "llm" | "embedding" | "classifier";
  path: string;
  quantization?: "4bit" | "8bit" | "fp16";
  parameters: ModelParameters;
}

export interface ModelParameters {
  temperature: number;
  topP: number;
  topK: number;
  repeatPenalty: number;
  maxTokens: number;
  contextLength: number;
}

export interface DataSourceConfig {
  type: string;
  config: Record<string, any>;
  syncSchedule?: string;
}

export interface ToolConfig {
  pluginId: string;
  toolName: string;
  config: Record<string, any>;
}

export interface MemoryConfig {
  type: "none" | "buffer" | "summary" | "vector";
  maxMessages?: number;
  summaryModel?: string;
}

export type AgentStatus = "stopped" | "starting" | "running" | "stopping" | "error";

export interface AgentResponse {
  content: string;
  citations: Citation[];
  metadata: Record<string, any>;
}

export interface Citation {
  document_id: string;
  chunk_id: string;
  score: number;
  excerpt: string;
}

export interface AgentDefinition {
  id?: string;
  name: string;
  description: string;
  model: ModelConfig;
  dataSources: DataSourceConfig[];
  tools: ToolConfig[];
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
  memory: MemoryConfig;
  plugins: string[];
}

export interface SystemInfo {
  cpu_count: number;
  cpu_usage: number;
  total_memory: number;
  used_memory: number;
  available_memory: number;
  memory_usage_percent: number;
  total_disk: number;
  used_disk: number;
  available_disk: number;
  disk_usage_percent: number;
  os_name: string;
  os_version: string;
  hostname: string;
  uptime: number;
}

export interface AppMetrics {
  uptime_seconds: number;
  total_agents: number;
  running_agents: number;
  total_collections: number;
  total_documents: number;
}

