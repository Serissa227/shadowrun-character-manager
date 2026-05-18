# Project Guide

English | [简体中文](PROJECT_GUIDE.zh-CN.md)

## Overview

Shadowrun Character Manager is organized around a clear separation between domain rules, data import, server coordination, and desktop UI.

The core design goal is to keep Shadowrun character creation rules testable and reusable. The `cs-core` crate contains pure Rust models and validation logic. The server and frontend build on top of that domain model instead of embedding rule logic directly into route handlers or UI components.

## Modules

### `cs-core`

Pure Rust library for:

- character aggregate types
- attribute and derived-stat calculation
- Karma cost calculation
- rule validation
- `.sr` and `.srsession` JSON export/import

### `cs-import`

Command-line importer for Chummer5a XML files. It extracts the fields needed for character creation and stores them in SQLite.

### `cs-server`

Axum application that provides:

- registration and login
- JWT-based authenticated APIs
- room and invite-code management
- character CRUD
- GM review and approval flow
- WebSocket room broadcast
- snapshot, shop, journal, inventory, SIN, Karma, and Nuyen APIs

### `frontend`

React + TypeScript frontend packaged by Tauri 2. It includes:

- login and room views
- character creation wizard
- Karma budget sidebar
- game data browser
- character sheet view
- GM approval tools
- shop, inventory, journal, calendar, and SIN pages

## Data Flow

1. `cs-import` reads XML files under `data/` and creates `game_data.db`.
2. `cs-server` opens `server.db` for runtime data and `game_data.db` for reference queries.
3. The frontend calls REST APIs for normal data operations.
4. Room-level events are broadcast through WebSocket channels.
5. Character export/import uses JSON structures defined in `cs-core`.

## Git Hygiene

Do not commit:

- generated databases
- local server data
- private keys
- large media assets
- build outputs
- private rulebook archives or extracted reference books

The `.gitignore` file is configured for these cases.
