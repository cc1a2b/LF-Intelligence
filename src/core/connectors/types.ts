/**
 * Connector configuration
 */
export interface ConnectorConfig {
  type: string;
  path?: string;
  root?: string;
  recursive?: boolean;
  filePattern?: string;
  ignored?: RegExp | string;
  [key: string]: any;
}

/**
 * Active connection to a data source
 */
export interface Connection {
  id: string;
  type: string;
  config: ConnectorConfig;
  connected: boolean;
  connectedAt?: Date;
  metadata?: Record<string, any>;
}

/**
 * Document representation
 */
export interface Document {
  id: string;
  content: string;
  metadata: Record<string, any>;
  source?: string;
  sourceType?: 'file' | 'url' | 'database' | 'api' | 'email' | 'git' | 'rss';
  timestamp?: Date;
  createdAt?: Date;
  modifiedAt?: Date;
}

/**
 * Query parameters for reading data
 */
export interface Query {
  type?: 'all' | 'filter' | 'search' | 'range';
  filter?: Record<string, any>;
  search?: string;
  pattern?: string;
  range?: {
    field: string;
    start: any;
    end: any;
  };
  limit?: number;
  offset?: number;
}

/**
 * Change event from data source
 */
export interface ChangeEvent {
  type: 'created' | 'updated' | 'deleted';
  documentId: string;
  document?: Document;
  timestamp: Date;
}

/**
 * Subscription handle for watching data sources
 */
export interface Subscription {
  id?: string;
  unsubscribe: () => Promise<void>;
}

/**
 * Data connector interface
 */
export interface DataConnector {
  id: string;
  type: string;
  name?: string;
  description?: string;
  connect(config: ConnectorConfig): Promise<Connection>;
  disconnect(connection: Connection): Promise<void>;
  read(connection: Connection, query?: Query): AsyncIterable<Document>;
  write?(connection: Connection, document: Document | Document[]): Promise<void>;
  delete?(connection: Connection, documentId: string): Promise<void>;
  watch?(
    connection: Connection,
    callback: (event: ChangeEvent) => void
  ): Promise<Subscription>;
  healthCheck?(connection: Connection): Promise<boolean>;
}

/**
 * Connector manager configuration
 */
export interface ConnectorManagerConfig {
  maxConnections?: number;
  connectionTimeout?: number;
  retryAttempts?: number;
}

/**
 * Connector stats
 */
export interface ConnectorStats {
  totalConnections: number;
  activeConnections: number;
  totalDocumentsProcessed: number;
  lastActivity?: Date;
}
