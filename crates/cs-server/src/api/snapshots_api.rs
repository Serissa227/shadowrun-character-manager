use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use super::extractors::AuthUser;
use crate::state::AppState;

#[derive(Deserialize)]
pub struct CreateSnapshotRequest {
    pub name: String,
}

#[derive(Serialize)]
pub struct SnapshotSummary {
    pub id: String,
    pub room_id: String,
    pub name: String,
    pub created_at: String,
}

/// POST /api/rooms/:id/snapshots — GM saves a session snapshot
pub async fn create_snapshot(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(room_id): Path<String>,
    Json(req): Json<CreateSnapshotRequest>,
) -> Result<(StatusCode, Json<SnapshotSummary>), (StatusCode, String)> {
    let conn = state.db.conn();

    // Verify GM
    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| {
            row.get(0)
        })
        .map_err(|_| (StatusCode::NOT_FOUND, "房间不存在".to_string()))?;

    if gm_id != claims.sub {
        return Err((StatusCode::FORBIDDEN, "只有GM可以保存快照".to_string()));
    }

    // Collect all character data in the room
    let mut stmt = conn
        .prepare("SELECT data FROM characters WHERE room_id = ?1")
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let char_data: Vec<String> = stmt
        .query_map([&room_id], |row| row.get::<_, String>(0))
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    let snapshot_data = serde_json::json!({
        "characters": char_data.iter()
            .filter_map(|d| serde_json::from_str::<serde_json::Value>(d).ok())
            .collect::<Vec<_>>(),
        "gm_id": claims.sub,
    });

    let id = uuid::Uuid::new_v4().to_string();
    let data_str = serde_json::to_string(&snapshot_data)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    conn.execute(
        "INSERT INTO snapshots (id, room_id, name, data) VALUES (?1, ?2, ?3, ?4)",
        rusqlite::params![id, room_id, req.name, data_str],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((
        StatusCode::CREATED,
        Json(SnapshotSummary {
            id,
            room_id,
            name: req.name,
            created_at: chrono::Utc::now().to_rfc3339(),
        }),
    ))
}

/// GET /api/rooms/:id/snapshots — List snapshots for a room
pub async fn list_snapshots(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<SnapshotSummary>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, room_id, name, created_at FROM snapshots
             WHERE room_id = ?1 ORDER BY created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let snapshots = stmt
        .query_map([&room_id], |row| {
            Ok(SnapshotSummary {
                id: row.get(0)?,
                room_id: row.get(1)?,
                name: row.get(2)?,
                created_at: row.get(3)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(snapshots))
}

/// GET /api/snapshots/:id — Get a specific snapshot
pub async fn get_snapshot(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(snap_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let conn = state.db.conn();
    let (name, data_str, created_at): (String, String, String) = conn
        .query_row(
            "SELECT name, data, created_at FROM snapshots WHERE id = ?1",
            [&snap_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "快照不存在".to_string()))?;

    let data: serde_json::Value = serde_json::from_str(&data_str)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(serde_json::json!({
        "id": snap_id,
        "name": name,
        "data": data,
        "created_at": created_at,
    })))
}
