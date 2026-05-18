use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use super::extractors::AuthUser;
use crate::state::AppState;
use crate::messages::WsMessage;

#[derive(Serialize)]
pub struct PendingChange {
    pub id: String,
    pub character_id: String,
    pub character_name: String,
    pub change_type: String,
    pub description: String,
    pub old_data: Option<String>,
    pub new_data: String,
    pub status: String,
    pub submitted_by: String,
    pub submitted_by_name: String,
    pub reviewed_by: Option<String>,
    pub submitted_at: String,
    pub reviewed_at: Option<String>,
}

#[derive(Deserialize)]
pub struct SubmitChangeRequest {
    pub change_type: String,
    pub description: String,
    pub new_data: serde_json::Value,
    pub old_data: Option<serde_json::Value>,
}

/// Helper: create a pending_changes entry and return it
pub fn create_pending_change(
    conn: &rusqlite::Connection,
    character_id: &str,
    change_type: &str,
    description: &str,
    old_data: Option<&str>,
    new_data: &str,
    submitted_by: &str,
) -> Result<String, String> {
    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO pending_changes (id, character_id, change_type, description, old_data, new_data, status, submitted_by, submitted_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'Pending', ?7, ?8)",
        rusqlite::params![id, character_id, change_type, description, old_data, new_data, submitted_by, now],
    )
    .map_err(|e| e.to_string())?;

    Ok(id)
}

/// Helper: check if character is Approved or InPlay and caller is not GM
pub fn needs_approval(conn: &rusqlite::Connection, char_id: &str, caller_role: &str) -> Result<bool, String> {
    let status: String = conn
        .query_row("SELECT status FROM characters WHERE id = ?1", [char_id], |row| row.get(0))
        .map_err(|_| "Character not found".to_string())?;

    let is_gm = caller_role == "admin" || caller_role == "gm";
    Ok((status == "Approved" || status == "InPlay") && !is_gm)
}

/// POST /api/characters/:id/submit-change - Player submits a pending change
pub async fn submit_change(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<SubmitChangeRequest>,
) -> Result<(StatusCode, Json<PendingChange>), (StatusCode, String)> {
    let conn = state.db.conn();

    // Verify ownership
    let (owner, char_name): (String, String) = conn
        .query_row(
            "SELECT user_id, name FROM characters WHERE id = ?1",
            [&char_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    let new_data_str = serde_json::to_string(&req.new_data)
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;
    let old_data_str = req.old_data.as_ref().map(|v| serde_json::to_string(v).unwrap_or_default());

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO pending_changes (id, character_id, change_type, description, old_data, new_data, status, submitted_by, submitted_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'Pending', ?7, ?8)",
        rusqlite::params![id, char_id, req.change_type, req.description, old_data_str, new_data_str, claims.sub, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(PendingChange {
        id,
        character_id: char_id,
        character_name: char_name,
        change_type: req.change_type,
        description: req.description,
        old_data: old_data_str,
        new_data: new_data_str,
        status: "Pending".to_string(),
        submitted_by: claims.sub.clone(),
        submitted_by_name: claims.display_name,
        reviewed_by: None,
        submitted_at: now,
        reviewed_at: None,
    })))
}

/// GET /api/characters/:id/pending - Get pending changes for a character
pub async fn list_character_pending(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<Vec<PendingChange>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT pc.id, pc.character_id, c.name, pc.change_type, pc.description, pc.old_data,
                    pc.new_data, pc.status, pc.submitted_by, u.display_name, pc.reviewed_by, pc.submitted_at, pc.reviewed_at
             FROM pending_changes pc
             JOIN characters c ON c.id = pc.character_id
             LEFT JOIN users u ON u.id = pc.submitted_by
             WHERE pc.character_id = ?1 AND pc.status = 'Pending'
             ORDER BY pc.submitted_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let changes = stmt
        .query_map([&char_id], |row| {
            Ok(PendingChange {
                id: row.get(0)?,
                character_id: row.get(1)?,
                character_name: row.get(2)?,
                change_type: row.get(3)?,
                description: row.get(4)?,
                old_data: row.get(5)?,
                new_data: row.get(6)?,
                status: row.get(7)?,
                submitted_by: row.get(8)?,
                submitted_by_name: row.get::<_, Option<String>>(9)?.unwrap_or_default(),
                reviewed_by: row.get(10)?,
                submitted_at: row.get(11)?,
                reviewed_at: row.get(12)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(changes))
}

/// GET /api/rooms/:id/pending - GM gets all pending changes in a room
pub async fn list_room_pending(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<PendingChange>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT pc.id, pc.character_id, c.name, pc.change_type, pc.description, pc.old_data,
                    pc.new_data, pc.status, pc.submitted_by, u.display_name, pc.reviewed_by, pc.submitted_at, pc.reviewed_at
             FROM pending_changes pc
             JOIN characters c ON c.id = pc.character_id
             LEFT JOIN users u ON u.id = pc.submitted_by
             WHERE c.room_id = ?1 AND pc.status = 'Pending'
             ORDER BY pc.submitted_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let changes = stmt
        .query_map([&room_id], |row| {
            Ok(PendingChange {
                id: row.get(0)?,
                character_id: row.get(1)?,
                character_name: row.get(2)?,
                change_type: row.get(3)?,
                description: row.get(4)?,
                old_data: row.get(5)?,
                new_data: row.get(6)?,
                status: row.get(7)?,
                submitted_by: row.get(8)?,
                submitted_by_name: row.get::<_, Option<String>>(9)?.unwrap_or_default(),
                reviewed_by: row.get(10)?,
                submitted_at: row.get(11)?,
                reviewed_at: row.get(12)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(changes))
}

/// PUT /api/pending/:id/approve - GM approves a pending change
pub async fn approve_change(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(change_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    if !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "Only GM/Admin can approve changes".to_string()));
    }

    let room_id: Option<String>;

    {
        let conn = state.db.conn();

        // Fetch the pending change
        let (char_id, change_type, new_data_str, status): (String, String, String, String) = conn
            .query_row(
                "SELECT character_id, change_type, new_data, status FROM pending_changes WHERE id = ?1",
                [&change_id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
            )
            .map_err(|_| (StatusCode::NOT_FOUND, "Pending change not found".to_string()))?;

        if status != "Pending" {
            return Err((StatusCode::BAD_REQUEST, "Change is not pending".to_string()));
        }

        let now = chrono::Utc::now().to_rfc3339();

        // Apply the change based on type
        match change_type.as_str() {
            "edit" => {
                // new_data is the full character JSON
                let new_data: serde_json::Value = serde_json::from_str(&new_data_str)
                    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
                let name = new_data.get("name").and_then(|v| v.as_str()).unwrap_or("Unnamed");
                conn.execute(
                    "UPDATE characters SET name = ?1, data = ?2, updated_at = ?3 WHERE id = ?4",
                    rusqlite::params![name, new_data_str, now, char_id],
                )
                .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
            }
            "date_sync" => {
                // new_data contains { current_date, lifestyle_records: [...] }
                let payload: serde_json::Value = serde_json::from_str(&new_data_str)
                    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

                // Update current_date in character data
                if let Some(new_date) = payload.get("current_date").and_then(|v| v.as_str()) {
                    let data_str: String = conn
                        .query_row("SELECT data FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
                        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;
                    let mut data: serde_json::Value = serde_json::from_str(&data_str)
                        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
                    data["current_date"] = serde_json::Value::String(new_date.to_string());
                    let new_data_str = serde_json::to_string(&data)
                        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
                    conn.execute(
                        "UPDATE characters SET data = ?1, updated_at = ?2 WHERE id = ?3",
                        rusqlite::params![new_data_str, now, char_id],
                    )
                    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
                }

                // Insert lifestyle records
                if let Some(records) = payload.get("lifestyle_records").and_then(|v| v.as_array()) {
                    for rec in records {
                        let rec_id = uuid::Uuid::new_v4().to_string();
                        let month = rec.get("game_month").and_then(|v| v.as_str()).unwrap_or("");
                        let level = rec.get("lifestyle_level").and_then(|v| v.as_str()).unwrap_or("");
                        let cost = rec.get("cost").and_then(|v| v.as_i64()).unwrap_or(0);
                        let notes = rec.get("notes").and_then(|v| v.as_str()).unwrap_or("");
                        conn.execute(
                            "INSERT INTO lifestyle_records (id, character_id, game_month, lifestyle_level, cost, notes, created_at)
                             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                            rusqlite::params![rec_id, char_id, month, level, cost, notes, now],
                        )
                        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
                    }
                }
            }
            "journal" => {
                // new_data contains { game_date, content }
                let payload: serde_json::Value = serde_json::from_str(&new_data_str)
                    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
                let game_date = payload.get("game_date").and_then(|v| v.as_str()).unwrap_or("");
                let content = payload.get("content").and_then(|v| v.as_str()).unwrap_or("");
                let journal_id = uuid::Uuid::new_v4().to_string();
                conn.execute(
                    "INSERT INTO character_journals (id, character_id, game_date, content, created_at, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                    rusqlite::params![journal_id, char_id, game_date, content, now, now],
                )
                .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
            }
            "lifestyle" => {
                // new_data contains { game_month, lifestyle_level, cost, notes }
                let payload: serde_json::Value = serde_json::from_str(&new_data_str)
                    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
                let month = payload.get("game_month").and_then(|v| v.as_str()).unwrap_or("");
                let level = payload.get("lifestyle_level").and_then(|v| v.as_str()).unwrap_or("");
                let cost = payload.get("cost").and_then(|v| v.as_i64()).unwrap_or(0);
                let notes = payload.get("notes").and_then(|v| v.as_str()).unwrap_or("");
                let rec_id = uuid::Uuid::new_v4().to_string();
                conn.execute(
                    "INSERT INTO lifestyle_records (id, character_id, game_month, lifestyle_level, cost, notes, created_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                    rusqlite::params![rec_id, char_id, month, level, cost, notes, now],
                )
                .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
            }
            _ => {
                return Err((StatusCode::BAD_REQUEST, format!("Unknown change type: {}", change_type)));
            }
        }

        // Update pending change status
        conn.execute(
            "UPDATE pending_changes SET status = 'Approved', reviewed_by = ?1, reviewed_at = ?2 WHERE id = ?3",
            rusqlite::params![claims.sub, now, change_id],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        // Get room_id for WS notification
        room_id = conn
            .query_row(
                "SELECT c.room_id FROM pending_changes pc JOIN characters c ON c.id = pc.character_id WHERE pc.id = ?1",
                [&change_id],
                |row| row.get(0),
            )
            .ok();
    } // conn dropped

    // Broadcast WS notification
    if let Some(ref rid) = room_id {
        let tx = state.get_room_tx(rid).await;
        let _ = tx.send(WsMessage::SystemNotice {
            message: format!("Change approved: {}", change_id),
        });
    }

    Ok(Json(serde_json::json!({
        "id": change_id,
        "status": "Approved",
    })))
}

/// PUT /api/pending/:id/reject - GM rejects a pending change
pub async fn reject_change(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(change_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    if !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "Only GM/Admin can reject changes".to_string()));
    }

    let room_id: Option<String>;

    {
        let conn = state.db.conn();

        let status: String = conn
            .query_row(
                "SELECT status FROM pending_changes WHERE id = ?1",
                [&change_id],
                |row| row.get(0),
            )
            .map_err(|_| (StatusCode::NOT_FOUND, "Pending change not found".to_string()))?;

        if status != "Pending" {
            return Err((StatusCode::BAD_REQUEST, "Change is not pending".to_string()));
        }

        let now = chrono::Utc::now().to_rfc3339();
        conn.execute(
            "UPDATE pending_changes SET status = 'Rejected', reviewed_by = ?1, reviewed_at = ?2 WHERE id = ?3",
            rusqlite::params![claims.sub, now, change_id],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        room_id = conn
            .query_row(
                "SELECT c.room_id FROM pending_changes pc JOIN characters c ON c.id = pc.character_id WHERE pc.id = ?1",
                [&change_id],
                |row| row.get(0),
            )
            .ok();
    } // conn dropped

    if let Some(ref rid) = room_id {
        let tx = state.get_room_tx(rid).await;
        let _ = tx.send(WsMessage::SystemNotice {
            message: format!("Change rejected: {}", change_id),
        });
    }

    Ok(Json(serde_json::json!({
        "id": change_id,
        "status": "Rejected",
    })))
}

/// DELETE /api/pending/:id - Player withdraws a pending change
pub async fn withdraw_change(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(change_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let (submitted_by, status): (String, String) = conn
        .query_row(
            "SELECT submitted_by, status FROM pending_changes WHERE id = ?1",
            [&change_id],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Pending change not found".to_string()))?;

    if status != "Pending" {
        return Err((StatusCode::BAD_REQUEST, "Can only withdraw pending changes".to_string()));
    }

    if submitted_by != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    conn.execute("DELETE FROM pending_changes WHERE id = ?1", [&change_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}
