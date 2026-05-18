# 项目说明

[English](PROJECT_GUIDE.md) | 简体中文

## 概览

Shadowrun 角色管理器按照领域规则、数据导入、服务端协作和桌面端 UI 进行分层。

项目的核心设计目标是让角色创建规则保持可测试、可复用和可独立演进。`cs-core` crate 保存纯 Rust 的角色模型、Karma 计算与规则校验逻辑；服务端和前端都围绕这套领域模型构建，避免把规则散落在路由处理或 UI 组件中。

## 模块说明

### `cs-core`

纯 Rust 规则库，负责：

- 角色聚合模型
- 属性与派生值计算
- Karma 消耗计算
- 规则校验
- `.sr` 与 `.srsession` JSON 导入导出

### `cs-import`

命令行数据导入工具。它读取 Chummer5a XML 文件，抽取角色创建和管理所需字段，并写入 SQLite。

### `cs-server`

Axum 服务端，提供：

- 注册与登录
- JWT 鉴权 API
- 房间与邀请码管理
- 角色创建、查询、更新与删除
- GM 审核与审批流
- WebSocket 房间广播
- 快照、商店、日志、库存、SIN、Karma 和 Nuyen 相关 API

### `frontend`

React + TypeScript 前端，并通过 Tauri 2 打包为桌面应用。主要页面包括：

- 登录与房间列表
- 分步式角色创建向导
- Karma 预算侧栏
- 游戏数据浏览器
- 角色卡查看页
- GM 审批工具
- 商店、库存、日志、日历和 SIN 管理页面

## 数据流

1. `cs-import` 读取 `data/` 下的 XML 文件并生成 `game_data.db`。
2. `cs-server` 使用 `server.db` 保存运行时数据，使用 `game_data.db` 查询规则参考数据。
3. 前端通过 REST API 完成常规数据操作。
4. 房间内事件通过 WebSocket 广播给同房间客户端。
5. 角色导入导出使用 `cs-core` 中定义的 JSON 结构。

## Git 提交注意事项

不要提交以下内容：

- 生成的数据库文件
- 本地服务端运行数据
- 私钥和环境变量文件
- 大体积媒体资源
- 构建产物
- 私有规则书压缩包、PDF 或解包文件

`.gitignore` 已经覆盖这些常见情况。
