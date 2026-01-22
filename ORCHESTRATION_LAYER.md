# Orchestration Layer Implementation

## Overview

The Orchestration Layer is implemented in TypeScript and provides high-level coordination of agents, workflows, plugins, and inter-agent communication. This layer sits between the React frontend and the Rust core engine.

## Components

### 1. Workflow Engine (`src/core/workflow/`)

**Purpose**: Enable complex multi-agent orchestration with conditional logic, loops, and parallel execution.

**Features**:
- DAG-based execution planning
- Support for sequential, parallel, conditional, and loop nodes
- Variable resolution and expression evaluation
- Error handling with retry and fallback support
- Execution state tracking

**Key Files**:
- `types.ts`: Workflow type definitions
- `engine.ts`: Workflow execution engine

**Usage Example**:
```typescript
const engine = new WorkflowEngine();
const execution = await engine.execute(workflowDefinition, initialVariables);
```

**Node Types**:
- `agent`: Execute an agent with input
- `condition`: Conditional branching
- `parallel`: Execute multiple nodes in parallel
- `sequential`: Execute nodes sequentially
- `loop`: Loop execution with condition
- `transform`: Transform data
- `tool`: Execute a tool via plugin system

### 2. Plugin System (`src/core/plugin/`)

**Purpose**: Hot-reloadable TypeScript/JavaScript plugins with sandboxed execution.

**Features**:
- Plugin lifecycle management (load/unload)
- Extension points: Tools, Data Sources, Processors, Triggers
- Permission system (filesystem, network, model access)
- Parameter validation
- Tool execution

**Key Files**:
- `types.ts`: Plugin type definitions
- `manager.ts`: Plugin manager implementation

**Plugin Structure**:
```typescript
interface Plugin {
  metadata: PluginMetadata;
  onLoad?: (context: PluginContext) => Promise<void>;
  onUnload?: () => Promise<void>;
  registerTools?: () => Tool[];
  registerDataSources?: () => DataSource[];
  registerProcessors?: () => Processor[];
  registerTriggers?: () => Trigger[];
}
```

**Extension Points**:
1. **Tools**: Extend agent capabilities (web search, calculations, API calls)
2. **Data Sources**: Integrate with external data sources
3. **Processors**: Custom document processing logic
4. **Triggers**: Event sources for workflows

### 3. Message Bus (`src/core/message-bus/`)

**Purpose**: Enable inter-agent communication and event distribution.

**Features**:
- Pub/sub pattern for event distribution
- Request/response pattern for agent queries
- Message routing based on subscriptions
- Message history and search
- Dead letter queue for failed deliveries
- Broadcast messaging

**Key Files**:
- `types.ts`: Message type definitions
- `bus.ts`: Message bus implementation

**Message Types**:
- `query`: Direct query from one agent to another
- `response`: Response to a query
- `event`: Topic-based event
- `broadcast`: Broadcast to all agents

**Usage Example**:
```typescript
const bus = new MessageBus();

// Subscribe to events
const subId = bus.subscribe({
  agentId: 'agent-1',
  topics: ['document.updated'],
  callback: (message) => console.log(message)
});

// Query another agent
const response = await bus.query('agent-1', 'agent-2', 'What is the status?');

// Emit event
await bus.emitEvent('agent-1', 'document.updated', { docId: '123' });
```

### 4. Data Connectors (`src/core/connectors/`)

**Purpose**: Unified interface for connecting to various data sources.

**Features**:
- Connector registration and management
- Connection lifecycle management
- Document reading with query support
- Change monitoring (watch)
- Built-in filesystem connector

**Key Files**:
- `types.ts`: Connector type definitions
- `manager.ts`: Connector manager
- `filesystem.ts`: Filesystem connector implementation

**Connector Interface**:
```typescript
interface DataConnector {
  id: string;
  type: string;
  connect(config: ConnectorConfig): Promise<Connection>;
  disconnect(connection: Connection): Promise<void>;
  read(connection: Connection, query: Query): AsyncIterable<Document>;
  write?(connection: Connection, documents: Document[]): Promise<void>;
  watch?(connection: Connection, callback: (event: ChangeEvent) => void): Promise<Subscription>;
}
```

**Built-in Connectors**:
- Filesystem: Local files and directories with watch support

**Planned Connectors**:
- Databases: PostgreSQL, MySQL, SQLite, MongoDB
- Cloud Storage: S3-compatible APIs
- APIs: REST/GraphQL with authentication
- Email: IMAP/POP3
- Git: Repository monitoring
- RSS/Atom: Feed aggregation

## Integration with Frontend

The orchestration layer components are used throughout the React frontend:

- **Workflows Page**: Uses `WorkflowEngine` to execute workflows
- **Agent Manager**: Will use `MessageBus` for inter-agent communication
- **Plugin System**: Uses `PluginManager` to load and manage plugins
- **Data Sources**: Uses `ConnectorManager` to connect to data sources

## Integration with Backend (Rust)

The orchestration layer communicates with the Rust backend via Tauri IPC:

- Agent operations: `invoke('query_agent', ...)`
- Model operations: `invoke('load_model', ...)`
- Data operations: `invoke('ingest_file', ...)`

## Future Enhancements

1. **Plugin Sandboxing**: Implement VM2-based sandboxing for plugin execution
2. **Workflow Persistence**: Save workflow definitions and execution history
3. **Message Persistence**: Persist messages to disk for durability
4. **Connector Extensions**: Add more built-in connectors
5. **Workflow Designer**: Visual drag-and-drop workflow builder
6. **Plugin Marketplace**: UI for discovering and installing plugins

## Testing

Unit tests should be added for:
- Workflow execution logic
- Plugin loading and validation
- Message routing and delivery
- Connector operations

## Security Considerations

- Plugin permissions are validated before loading
- Message bus can be extended with authentication
- Connectors should validate configurations
- Workflow execution should have resource limits

