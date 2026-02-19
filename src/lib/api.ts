import { invoke } from '@tauri-apps/api/tauri';
import {
  Agent,
  AgentDefinition,
  AgentResponse,
  SystemInfo,
  AppMetrics,
} from '../types';

export const api = {
  // Agent operations
  agents: {
    list: (): Promise<Agent[]> => invoke('list_agents'),
    create: (definition: AgentDefinition): Promise<string> =>
      invoke('create_agent', { request: { definition } }),
    start: (agentId: string): Promise<void> =>
      invoke('start_agent', { agentId }),
    stop: (agentId: string): Promise<void> =>
      invoke('stop_agent', { agentId }),
    query: (agentId: string, query: string, context?: string): Promise<AgentResponse> =>
      invoke('query_agent', { agentId, query, context: context ?? null }),
    delete: (agentId: string): Promise<void> =>
      invoke('delete_agent', { agentId }),
  },

  // Model operations
  models: {
    list: (): Promise<any[]> => invoke('list_models'),
    load: (path: string, config: Record<string, any>): Promise<string> =>
      invoke('load_model', { path, config }),
    unload: (handleId: string): Promise<void> =>
      invoke('unload_model', { handleId }),
    generateText: (handleId: string, prompt: string, params: Record<string, any>): Promise<string> =>
      invoke('generate_text', { handleId, prompt, params }),
    generateEmbedding: (handleId: string, text: string): Promise<number[]> =>
      invoke('generate_embedding', { handleId, text }),
  },

  // Data operations
  data: {
    ingestFile: (filePath: string, collectionId: string, options?: Record<string, any>): Promise<any> =>
      invoke('ingest_file', { filePath, collectionId, options: options ?? {} }),
    search: (collectionId: string, query: string, limit: number): Promise<any[]> =>
      invoke('search_documents', { collectionId, query, limit }),
    createCollection: (name: string, dimension: number): Promise<string> =>
      invoke('create_collection', { name, dimension }),
    listCollections: (): Promise<any[]> => invoke('list_collections'),
    deleteCollection: (collectionId: string): Promise<void> =>
      invoke('delete_collection', { collectionId }),
  },

  // Filesystem operations
  fs: {
    exists: (path: string): Promise<boolean> => invoke('path_exists', { path }),
    read: (path: string): Promise<string> => invoke('read_file', { path }),
    write: (path: string, content: string): Promise<void> =>
      invoke('write_file', { path, content }),
    delete: (path: string): Promise<void> => invoke('delete_file', { path }),
    list: (path: string): Promise<any[]> => invoke('list_files', { path }),
    metadata: (path: string): Promise<any> => invoke('get_file_metadata', { path }),
    mkdir: (path: string): Promise<void> => invoke('create_directory', { path }),
  },

  // System operations
  system: {
    info: (): Promise<SystemInfo> => invoke('get_system_info'),
    metrics: (): Promise<AppMetrics> => invoke('get_app_metrics'),
  },
};
