use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::{broadcast, RwLock};

use crate::db::Database;
use crate::messages::WsMessage;

/// 全局应用状态 / Global application state
pub struct AppState {
    /// 服务器数据库 / Server database (users, rooms, characters)
    pub db: Database,
    /// 游戏数据库路径 / Game data database path (read-only reference data)
    pub game_db_path: PathBuf,
    /// WebSocket 房间广播频道 / WebSocket room broadcast channels
    pub rooms: RwLock<HashMap<String, broadcast::Sender<WsMessage>>>,
}

impl AppState {
    pub fn new(db: Database, game_db_path: PathBuf) -> Arc<Self> {
        Arc::new(Self {
            db,
            game_db_path,
            rooms: RwLock::new(HashMap::new()),
        })
    }

    /// Get or create a broadcast channel for a room
    pub async fn get_room_tx(&self, room_id: &str) -> broadcast::Sender<WsMessage> {
        let mut rooms = self.rooms.write().await;
        rooms
            .entry(room_id.to_string())
            .or_insert_with(|| broadcast::channel(100).0)
            .clone()
    }
}
