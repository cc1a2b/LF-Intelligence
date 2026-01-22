# Architecture Documentation

## Project Structure

```
LF-Intelligence/
├── src/                    # React frontend (TypeScript)
│   ├── components/         # Reusable UI components
│   ├── pages/             # Page components
│   ├── types/             # TypeScript type definitions
│   ├── stores/            # State management (Zustand)
│   ├── hooks/             # Custom React hooks
│   └── utils/             # Utility functions
│
├── src-tauri/             # Tauri backend (Rust)
│   ├── src/
│   │   ├── main.rs        # Entry point
│   │   ├── commands/      # Tauri command handlers
│   │   └── state.rs       # Application state
│   └── Cargo.toml
│
├── crates/                # Rust workspace crates
│   ├── core/               # Core types and error handling
│   ├── model-runtime/     # Model inference engine
│   ├── vector-db/         # Vector database implementation
│   ├── data-processor/    # Document processing
│   └── security/          # Security and isolation
│
└── Cargo.toml             # Workspace configuration
```

## Component Architecture

### Frontend (React + TypeScript)

- **Pages**: Main application views (Dashboard, Agents, AgentBuilder)
- **Components**: Reusable UI components (Layout, StatCard, etc.)
- **Types**: Shared TypeScript interfaces matching Rust types
- **State**: Managed via TanStack Query for server state, Zustand for client state

### Backend (Rust + Tauri)

- **Commands**: Tauri IPC handlers that bridge frontend and Rust core
- **State**: Shared application state managed in Rust
- **Core Crates**: Modular Rust libraries for different concerns

### Core Engine (Rust Crates)

1. **core**: Shared types, error handling, common utilities
2. **model-runtime**: Model loading, inference, tokenization
3. **vector-db**: Vector storage, indexing, similarity search
4. **data-processor**: Document parsing, chunking, format handlers
5. **security**: Encryption, access control, audit logging

## Data Flow

```
Frontend (React)
    ↓ (Tauri IPC)
Tauri Commands
    ↓ (Rust function calls)
Core Crates
    ↓ (Native operations)
System Resources
```

## Communication Patterns

### Frontend → Backend
- Uses Tauri's `invoke()` API to call Rust commands
- Commands are defined in `src-tauri/src/commands/`
- Type-safe with TypeScript types matching Rust structs

### Backend → Core
- Direct Rust function calls
- Shared types via `lfip-core` crate
- Error propagation through `Result<T, LfipError>`

## State Management

### Frontend State
- **Server State**: TanStack Query for agent/model/data queries
- **Client State**: Zustand for UI state (modals, forms, etc.)

### Backend State
- **AppState**: Managed in Rust with `Arc<RwLock<T>>` for thread-safe access
- **Agent State**: Stored in memory, persisted to disk (future)

## Security Considerations

- All data processing happens locally
- No external API calls for inference
- Encryption at rest (AES-256-GCM)
- Access control per agent
- Audit logging for all operations

## Extension Points

1. **Plugins**: TypeScript/JavaScript plugins for tools and data sources
2. **Format Handlers**: Rust traits for custom document formats
3. **Model Runtimes**: Pluggable model backends (Candle, ONNX, etc.)

## Future Enhancements

- Persistent storage (SQLite for metadata, Lance for vectors)
- GPU acceleration (CUDA, Metal, ROCm)
- Multi-agent workflows
- Plugin marketplace
- API server mode

