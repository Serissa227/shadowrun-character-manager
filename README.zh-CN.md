# Shadowrun 角色管理器

[English](README.md) | 简体中文

这是一个面向 Shadowrun 5th Edition 的桌面端与服务端协作角色管理工具。项目围绕自定义 `800 Karma` 购点流程、结构化游戏数据导入、角色规则校验，以及玩家和 GM 的协作审查流程展开。

## 功能特性

- 使用 Rust 实现自定义 `800 Karma` 购点规则引擎
- 支持属性、种族上限、技能、优劣势、精粹、Magic/Resonance、装备预算、带入现金等规则校验
- 支持从 Chummer5a XML 数据源导入种族、技能、法术、优劣势、武器、护甲、义体、生体改造、装备和载具等数据
- 基于 Axum 提供认证、房间、角色、快照、商店、库存、日志和游戏数据查询等 REST API
- 基于 WebSocket 实现房间级角色更新、状态变更和系统通知广播
- 使用 React + TypeScript 构建前端界面，并通过 Tauri 2 打包为桌面应用
- 在核心库中定义 `.sr` 和 `.srsession` JSON 文件格式，并支持 SHA-256 校验

## 项目结构

```text
crates/
  cs-core      Rust 规则引擎、角色模型、规则校验、导入导出
  cs-import    Chummer XML 到 SQLite 的导入工具
  cs-server    Axum REST/WebSocket 服务端
frontend/      React + TypeScript + Tauri 桌面客户端
data/          Chummer XML 源数据
docs/          项目规则与数据整理文档
```

## 环境要求

- Rust stable toolchain
- Node.js 与 npm
- 对应平台的 Tauri 2 构建依赖

## 本地开发

运行 Rust 测试：

```bash
cargo test
```

导入游戏数据：

```bash
cargo run -p cs-import -- --data-dir data --output game_data.db
```

启动服务端：

```bash
cargo run -p cs-server
```

启动前端开发服务器：

```bash
cd frontend
npm install
npm run dev
```

构建前端：

```bash
cd frontend
npm run build
```

## 说明

仓库有意排除了生成数据库、本地运行数据、私钥、大体积媒体资源、构建产物以及私有规则书资料。需要 `game_data.db` 时，请在本地通过 `cs-import` 重新生成。

更详细的架构说明见 [PROJECT_GUIDE.zh-CN.md](PROJECT_GUIDE.zh-CN.md)。
