# Local-First Intelligence Platform (LFIP)

<div align="center">

[![License](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue.svg)](LICENSE)
[![Rust](https://img.shields.io/badge/Rust-stable-B7410E?style=flat&logo=rust)](https://www.rust-lang.org)
[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?style=flat&logo=tauri)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6?style=flat&logo=typescript)](https://www.typescriptlang.org)
[![Privacy](https://img.shields.io/badge/privacy-first--class-success)](#-philosophy)

**🏠 Local-First AI Agent Platform — Zero External Dependencies**

*Build, deploy, and orchestrate AI agents entirely on your own infrastructure using your proprietary data — with no data ever leaving your premises.*

</div>

## 📖 About

**LFIP** is a comprehensive, privacy-first platform enabling organizations and individuals to build, deploy, and orchestrate AI agents entirely on their own infrastructure using their proprietary data — with zero external dependencies for inference and data processing. It pairs a Rust core engine with a Tauri + React desktop app, a built-in vector database for RAG, and a plugin architecture for unlimited customization.

<div align="center">
<img alt="LFIP Screenshot" src="https://placehold.co/1600x900/0a0a0a/22c55e?text=LFIP" width="100%">

*LFIP — local-first AI agents, on your infrastructure, with your data.*
</div>

---

## 📑 Table of Contents

- [About](#-about)
- [Philosophy](#-philosophy)
- [Features](#-features)
- [Architecture](#-architecture)
- [Installation](#-installation)
- [Quick Start](#-quick-start)
- [Project Structure](#-project-structure)
- [Development](#-development)
- [Contributing](#-contributing)
- [License](#-license)
- [Support](#-support)

---

## 🎯 Philosophy

LFIP is built on four uncompromising principles:

1. **🔒 Privacy by Architecture** — data never leaves user premises
2. **🔌 Extensibility First** — plugin-based architecture for unlimited customization
3. **🚀 Production-Ready** — enterprise-grade performance and security
4. **👨‍💻 Developer-Friendly** — both GUI and API interfaces

---

## ✨ Features

### 🎯 Core Capabilities
- **🏠 100% Local**: All computation happens on your infrastructure — inference, embedding, retrieval
- **🔒 Privacy-First**: No data sent to external APIs, ever
- **🔌 Extensible**: Plugin system for unlimited customization across data sources, models, and workflows
- **🤖 Multi-Agent**: Orchestrate complex workflows with multiple coordinating agents
- **📊 Vector Database**: Built-in RAG capabilities with persistent storage
- **🎨 Modern UI**: Beautiful desktop application built with Tauri + React 19

### 🧠 Local-First Intelligence
> **No outbound calls. No third-party telemetry. No vendor lock-in.**

- **🎯 Embedded Inference**: Run open models entirely on-device or on-prem
- **🏢 Vector RAG**: Built-in vector store with persistent local storage
- **🧠 Document Processing**: Local PDF, Markdown, code, and structured data ingestion
- **📊 Agent Orchestration**: Chain multiple agents into workflows that execute locally

### 🌐 Platform Architecture
<details>
<summary><strong>Four-layer stack — UI, orchestration, core engine, storage</strong></summary>

```
┌─────────────────────────────────────┐
│   Presentation Layer (Tauri/React)  │
├─────────────────────────────────────┤
│   Orchestration Layer (TypeScript)  │
├─────────────────────────────────────┤
│   Core Engine (Rust)                │
├─────────────────────────────────────┤
│   Storage Layer                     │
└─────────────────────────────────────┘
```

**Key crates:**
- **🔧 `core`** — shared utilities and types
- **🤖 `model-runtime`** — model inference engine (CPU + GPU paths)
- **📊 `vector-db`** — local vector database for RAG
- **📄 `data-processor`** — document ingestion and chunking
- **🔒 `security`** — sandboxing, isolation, and policy enforcement

</details>

---

## 🏗️ Architecture

```
.
├── src/                    # React frontend
│   ├── components/         # UI components
│   ├── core/               # Orchestration layer
│   ├── stores/             # State management
│   └── types/              # TypeScript types
├── src-tauri/              # Tauri backend
│   └── src/                # Rust entry point
├── crates/                 # Rust workspace crates
│   ├── core/               # Core utilities
│   ├── model-runtime/      # Model inference engine
│   ├── vector-db/          # Vector database
│   ├── data-processor/     # Document processing
│   └── security/           # Security & isolation
└── models/                 # Downloaded models
```

---

## 📦 Installation

### Prerequisites
- **Rust** (latest stable) — [Install Rust](https://www.rust-lang.org/tools/install)
- **Node.js 18+** — [Install Node.js](https://nodejs.org)
- **pnpm** or **npm**

### Clone & install
```bash
git clone https://github.com/cc1a2b/LF-Intelligence.git
cd LF-Intelligence
npm install
# Rust dependencies install automatically on first build
```

### System Requirements
- **Linux, macOS, or Windows** (64-bit)
- **8GB RAM minimum** (16GB+ recommended for larger models)
- **Optional GPU** (CUDA/Metal) for accelerated inference

---

## 🚀 Quick Start

### Development server (hot-reload)
```bash
npm run tauri:dev
```

### Production build
```bash
npm run tauri:build
```

For detailed setup instructions, see [QUICKSTART.md](./QUICKSTART.md).

---

## 📁 Project Structure

| Path | Purpose |
|---|---|
| `src/` | React 19 frontend with TypeScript |
| `src-tauri/` | Tauri Rust shell + IPC bridge |
| `crates/core/` | Shared utilities and types |
| `crates/model-runtime/` | Inference engine (open models) |
| `crates/vector-db/` | Local vector database for RAG |
| `crates/data-processor/` | Document ingestion + chunking |
| `crates/security/` | Sandboxing + isolation |
| `models/` | Downloaded model weights |

---

## 🔧 Development

```bash
# Frontend hot-reload
npm run dev

# Tauri dev with native shell
npm run tauri:dev

# Run Rust tests
cargo test --workspace

# Build a signed production bundle
npm run tauri:build
```

---

## 🤝 Contributing

Contributions welcome.

- **🐛 Report bugs** via [GitHub Issues](https://github.com/cc1a2b/LF-Intelligence/issues)
- **💡 Suggest features** that respect the local-first, no-egress posture
- **📝 Improve documentation**
- **🔧 Submit pull requests** for new model adapters, plugins, or UI improvements

### Development Setup
```bash
git clone https://github.com/cc1a2b/LF-Intelligence.git
cd LF-Intelligence
npm install
npm run tauri:dev
```

---

## 📄 License

LFIP is dual-licensed under **MIT OR Apache-2.0**. See [LICENSE](LICENSE) for details.

```
Copyright (c) 2024-2026 Hussain Alsharman
Licensed under MIT OR Apache-2.0 — choose either at your option
```

---

## ☕ Support

If LFIP helps your work:

<div align="center">

[![Buy Me A Coffee](https://cdn.buymeacoffee.com/buttons/default-orange.png)](https://www.buymeacoffee.com/cc1a2b)

**⭐ Star this repo** • **🐦 Follow [@cc1a2b](https://twitter.com/cc1a2b)** • **📢 Share with the local-first community**

</div>

---

<div align="center">

**🏠 LFIP — Local-First AI Agent Platform**

*Built with ❤️ by [cc1a2b](https://github.com/cc1a2b) for those who own their data*

</div>
