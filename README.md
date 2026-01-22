# Local-First Intelligence Platform (LFIP)

A comprehensive, privacy-first platform enabling organizations and individuals to build, deploy, and orchestrate AI agents entirely on their own infrastructure using their proprietary data, with zero external dependencies for inference and data processing.

## Core Philosophy

- **Privacy by Architecture**: Data never leaves user premises
- **Extensibility First**: Plugin-based architecture for unlimited customization
- **Production-Ready**: Enterprise-grade performance and security
- **Developer-Friendly**: Both GUI and API interfaces

## Features

- 🏠 **100% Local**: All computation happens on your infrastructure
- 🔒 **Privacy-First**: No data sent to external APIs
- 🔌 **Extensible**: Plugin system for unlimited customization
- 🤖 **Multi-Agent**: Orchestrate complex workflows with multiple agents
- 📊 **Vector Database**: Built-in RAG capabilities with persistent storage
- 🎨 **Modern UI**: Beautiful desktop application built with Tauri + React

## Architecture

```
┌─────────────────────────────────────┐
│   Presentation Layer (Tauri/React) │
├─────────────────────────────────────┤
│   Orchestration Layer (TypeScript) │
├─────────────────────────────────────┤
│   Core Engine (Rust)                │
├─────────────────────────────────────┤
│   Storage Layer                     │
└─────────────────────────────────────┘
```

## Getting Started

### Prerequisites

- Rust (latest stable) - [Install Rust](https://www.rust-lang.org/tools/install)
- Node.js 18+ - [Install Node.js](https://nodejs.org/)
- pnpm or npm

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd LF-Intelligence

# Install dependencies
npm install

# Rust dependencies will be installed automatically on first build
```

### Development

```bash
# Start development server (with hot-reload)
npm run tauri:dev
```

### Building

```bash
# Build for production
npm run tauri:build
```

For detailed setup instructions, see [QUICKSTART.md](./QUICKSTART.md).

## Project Structure

```
.
├── src/                    # React frontend
│   ├── components/         # UI components
│   ├── core/              # Orchestration layer
│   ├── stores/            # State management
│   └── types/             # TypeScript types
├── src-tauri/             # Tauri backend
│   └── src/               # Rust entry point
├── crates/                # Rust workspace crates
│   ├── core/              # Core utilities
│   ├── model-runtime/     # Model inference engine
│   ├── vector-db/         # Vector database
│   ├── data-processor/    # Document processing
│   └── security/          # Security & isolation
└── models/            # Downloaded models
```

## License

MIT OR Apache-2.0

