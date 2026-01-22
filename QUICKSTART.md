# Quick Start Guide

## Installation

1. **Install Rust** (if not already installed):
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

2. **Install Node.js 18+** (if not already installed):
```bash
# Using nvm (recommended)
nvm install 18
nvm use 18
```

3. **Install project dependencies**:
```bash
npm install
```

## Running the Application

### Development Mode

```bash
npm run tauri:dev
```

This will:
- Start the Vite dev server for the React frontend
- Build and run the Tauri application
- Enable hot-reload for both frontend and backend

### Building for Production

```bash
npm run tauri:build
```

The built application will be in `src-tauri/target/release/`.

## Project Structure Overview

```
LF-Intelligence/
├── src/                    # React frontend
│   ├── components/         # UI components
│   ├── pages/             # Page views
│   └── types/             # TypeScript types
│
├── src-tauri/             # Tauri backend
│   └── src/
│       ├── main.rs        # Entry point
│       └── commands/      # IPC handlers
│
└── crates/                # Rust crates
    ├── core/              # Core types
    ├── model-runtime/      # Model inference
    ├── vector-db/          # Vector database
    ├── data-processor/     # Document processing
    └── security/           # Security features
```

## Creating Your First Agent

1. Open the application
2. Navigate to "Agents" in the sidebar
3. Click "Create Agent"
4. Fill in:
   - Name: e.g., "My Assistant"
   - Description: e.g., "A helpful AI assistant"
   - Model Path: Path to your GGUF model file
   - System Prompt: Instructions for the agent
5. Click "Save Agent"
6. Start the agent from the Agents page

## Next Steps

- Add data sources to your agents
- Configure tools and plugins
- Create workflows for multi-agent orchestration
- Explore the plugin system

## Troubleshooting

### Rust compilation errors
- Ensure Rust is up to date: `rustup update`
- Clean and rebuild: `cd src-tauri && cargo clean && cargo build`

### Node/npm issues
- Clear node_modules: `rm -rf node_modules && npm install`
- Use pnpm instead: `pnpm install`

### Tauri build issues
- Check [Tauri prerequisites](https://tauri.app/v1/guides/getting-started/prerequisites)
- Ensure system dependencies are installed

## Getting Help

- Check the [Architecture Documentation](./ARCHITECTURE.md)
- Review [Contributing Guidelines](./CONTRIBUTING.md)
- Open an issue on GitHub

