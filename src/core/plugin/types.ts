/**
 * Import common types from connectors
 */
import type { Connection, Document, Subscription } from '../connectors/types';

/**
 * Plugin metadata with version and permissions
 */
export interface PluginMetadata {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  permissions?: string[];
  homepage?: string;
  repository?: string;
}

/**
 * Plugin execution context provided during plugin lifecycle
 */
export interface PluginContext {
  api: PluginAPI;
  config: Record<string, any>;
}

/**
 * API provided to plugins for system interaction
 */
export interface PluginAPI {
  invoke: (command: string, args?: any) => Promise<any>;
  log: (message: string, level?: 'info' | 'warn' | 'error') => void;
  storage: {
    get: (key: string) => Promise<any>;
    set: (key: string, value: any) => Promise<void>;
    delete: (key: string) => Promise<void>;
    list: (prefix?: string) => Promise<string[]>;
  };
  emit: (event: string, data?: any) => void;
  on: (event: string, callback: (data: any) => void) => void;
}

/**
 * Tool definition with parameters and execution logic
 */
export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, ParameterDefinition>;
  execute: (params: Record<string, any>) => Promise<any>;
  examples?: ToolExample[];
}

/**
 * Tool usage example
 */
export interface ToolExample {
  description: string;
  parameters: Record<string, any>;
  expectedResult?: any;
}

/**
 * Parameter definition with validation rules
 */
export interface ParameterDefinition {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  required?: boolean;
  default?: any;
  min?: number;
  max?: number;
  pattern?: string;
  enum?: any[];
}

/**
 * Data source connector
 */
export interface DataSource {
  id: string;
  type: string;
  name: string;
  description?: string;
  connect: (config: Record<string, any>) => Promise<Connection>;
  disconnect: (connection: Connection) => Promise<void>;
  read: (connection: Connection, query: any) => AsyncIterable<Document>;
  write?: (connection: Connection, document: Document) => Promise<void>;
}

/**
 * Re-export common types from connectors
 */
export type { Connection, Document, Subscription } from '../connectors/types';

/**
 * Data processor for transformations
 */
export interface Processor {
  id: string;
  name: string;
  description?: string;
  inputType: string;
  outputType: string;
  process: (input: any, config?: Record<string, any>) => Promise<any>;
}

/**
 * Event trigger
 */
export interface Trigger {
  id: string;
  name: string;
  description?: string;
  subscribe: (callback: (event: any) => void) => Promise<Subscription>;
  unsubscribe?: (subscription: Subscription) => Promise<void>;
}

/**
 * Complete plugin interface
 */
export interface Plugin {
  metadata: PluginMetadata;
  onLoad?: (context: PluginContext) => Promise<void>;
  onUnload?: () => Promise<void>;
  onEnable?: () => Promise<void>;
  onDisable?: () => Promise<void>;
  registerTools?: () => Tool[];
  registerDataSources?: () => DataSource[];
  registerProcessors?: () => Processor[];
  registerTriggers?: () => Trigger[];
}

/**
 * Plugin permissions system
 */
export interface PluginPermissions {
  execute_tools: boolean;
  filesystem_read: boolean;
  filesystem_write: boolean;
  network_read: boolean;
  network_write: boolean;
  storage_read: boolean;
  storage_write: boolean;
  invoke_commands: string[];
}

/**
 * Plugin execution context with timeout and tracking
 */
export interface PluginExecutionContext {
  pluginId: string;
  toolId: string;
  startTime: number;
  timeout: number;
  metadata?: Record<string, any>;
}

/**
 * Plugin error types
 */
export class PluginError extends Error {
  constructor(
    message: string,
    public pluginId?: string,
    public code?: string
  ) {
    super(message);
    this.name = 'PluginError';
  }
}

export class PluginPermissionError extends PluginError {
  constructor(pluginId: string, permission: string) {
    super(`Permission denied: ${permission}`, pluginId, 'PERMISSION_DENIED');
    this.name = 'PluginPermissionError';
  }
}

export class PluginTimeoutError extends PluginError {
  constructor(pluginId: string, timeout: number) {
    super(`Plugin execution timeout after ${timeout}ms`, pluginId, 'TIMEOUT');
    this.name = 'PluginTimeoutError';
  }
}

export class PluginValidationError extends PluginError {
  constructor(pluginId: string, message: string) {
    super(message, pluginId, 'VALIDATION_ERROR');
    this.name = 'PluginValidationError';
  }
}
