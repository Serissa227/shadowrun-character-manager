# Shadowrun Character Manager

English | [简体中文](README.zh-CN.md)

A desktop and server-assisted character manager for Shadowrun 5th Edition. The project focuses on a custom 800 Karma point-buy workflow, structured game data imports, character validation, and player-GM collaboration.

## Features

- Custom 800 Karma point-buy rule engine implemented in Rust
- Validation for attributes, metatype limits, skills, qualities, essence, Magic/Resonance, gear budget, and carry-in cash
- Chummer5a XML import pipeline for metatypes, skills, spells, qualities, weapons, armor, cyberware, bioware, gear, and vehicles
- Axum REST API for auth, rooms, characters, snapshots, shops, inventory, journals, and game data queries
- WebSocket room broadcast for character updates, status changes, and system notices
- React + TypeScript desktop UI packaged with Tauri 2
- `.sr` and `.srsession` JSON formats in the core library, including SHA-256 checksum support

## Workspace Layout

```text
crates/
  cs-core      Rust rule engine, character models, validation, export/import
  cs-import    Chummer XML to SQLite importer
  cs-server    Axum REST/WebSocket server
frontend/      React + TypeScript + Tauri desktop client
data/          Chummer XML source data
docs/          Project rules and extracted data notes
```

## Requirements

- Rust stable toolchain
- Node.js and npm
- Tauri 2 prerequisites for your platform

## Development

Run Rust tests:

```bash
cargo test
```

Import game data:

```bash
cargo run -p cs-import -- --data-dir data --output game_data.db
```

Run the server:

```bash
cargo run -p cs-server
```

Run the frontend in development mode:

```bash
cd frontend
npm install
npm run dev
```

Build the frontend:

```bash
cd frontend
npm run build
```

## Notes

This repository intentionally excludes generated databases, local secrets, large media assets, build outputs, and private reference books. Regenerate `game_data.db` locally with `cs-import` when needed.

For a deeper architecture overview, see [PROJECT_GUIDE.md](PROJECT_GUIDE.md).
