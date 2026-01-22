# Contributing to LF Intelligence Platform

Thank you for your interest in contributing to LFIP! This document provides guidelines and instructions for contributing.

## Development Setup

### Prerequisites

- Rust (latest stable) - [Install Rust](https://www.rust-lang.org/tools/install)
- Node.js 18+ - [Install Node.js](https://nodejs.org/)
- pnpm or npm

### Getting Started

1. Clone the repository:
```bash
git clone <repo-url>
cd LF-Intelligence
```

2. Install dependencies:
```bash
npm install
```

3. Build the project:
```bash
npm run tauri:dev
```

## Project Structure

- `src/` - React frontend (TypeScript)
- `src-tauri/` - Tauri backend (Rust)
- `crates/` - Rust workspace crates

## Code Style

### Rust

- Follow Rust standard formatting (`cargo fmt`)
- Use `cargo clippy` for linting
- Document public APIs with doc comments
- Use meaningful variable and function names

### TypeScript/React

- Use TypeScript for all new code
- Follow React best practices (hooks, functional components)
- Use ESLint and Prettier (configured in project)
- Prefer named exports over default exports

## Commit Messages

Follow conventional commits:
- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `style:` Code style changes (formatting, etc.)
- `refactor:` Code refactoring
- `test:` Adding or updating tests
- `chore:` Maintenance tasks

Example:
```
feat: Add vector database persistence with Lance format
```

## Testing

- Write unit tests for Rust code
- Write integration tests for critical paths
- Test UI components with React Testing Library (future)

## Pull Request Process

1. Create a feature branch from `main`
2. Make your changes
3. Ensure all tests pass
4. Update documentation if needed
5. Submit a pull request with a clear description

## Questions?

Open an issue for questions or discussions about the project.

