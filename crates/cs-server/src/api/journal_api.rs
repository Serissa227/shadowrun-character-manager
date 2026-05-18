use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use super::extractors::AuthUser;
use super::approval_api;
use crate::state::AppState;

// ═══════════════════════════════════════
// Private character journals
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct CreateJournalRequest {
    pub game_date: String,
    pub content: String,
}

#[derive(Deserialize)]
pub struct UpdateJournalRequest {
    pub game_date: Option<String>,
    pub content: Option<String>,
}

#[derive(Serialize)]
pub struct JournalEntry {
    pub id: String,
    pub character_id: String,
    pub game_date: String,
    pub content: String,
    pub created_at: String,
    pub updated_at: String,
}

/// POST /api/characters/:id/journal - create private journal entry
pub async fn create_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<CreateJournalRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), (StatusCode, String)> {
    let conn = state.db.conn();

    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    // Check if approval is needed
    let requires_approval = approval_api::needs_approval(&conn, &char_id, &claims.role)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;

    if requires_approval {
        let new_data = serde_json::json!({
            "game_date": req.game_date,
            "content": req.content,
        });
        let new_data_str = serde_json::to_string(&new_data)
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        let description = format!("日志: {}", req.game_date);
        let change_id = approval_api::create_pending_change(
            &conn, &char_id, "journal", &description, None, &new_data_str, &claims.sub,
        ).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;

        return Ok((StatusCode::CREATED, Json(serde_json::json!({
            "pending": true,
            "pending_change_id": change_id,
            "message": "变更已提交审核 Change submitted for review",
        }))));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO character_journals (id, character_id, game_date, content, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![id, char_id, req.game_date, req.content, now, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(serde_json::json!({
        "id": id,
        "character_id": char_id,
        "game_date": req.game_date,
        "content": req.content,
        "created_at": now,
        "updated_at": now,
    }))))
}

/// GET /api/characters/:id/journal - list private journal entries
pub async fn list_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<Vec<JournalEntry>>, (StatusCode, String)> {
    let conn = state.db.conn();

    // Only owner or GM can read private journals
    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    let mut stmt = conn
        .prepare(
            "SELECT id, character_id, game_date, content, created_at, updated_at
             FROM character_journals WHERE character_id = ?1 ORDER BY game_date DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let entries = stmt
        .query_map([&char_id], |row| {
            Ok(JournalEntry {
                id: row.get(0)?,
                character_id: row.get(1)?,
                game_date: row.get(2)?,
                content: row.get(3)?,
                created_at: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(entries))
}

/// PUT /api/journal/:id - update a journal entry
pub async fn update_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(journal_id): Path<String>,
    Json(req): Json<UpdateJournalRequest>,
) -> Result<Json<JournalEntry>, (StatusCode, String)> {
    let conn = state.db.conn();

    let (char_id, old_game_date, old_content, created_at): (String, String, String, String) = conn
        .query_row(
            "SELECT character_id, game_date, content, created_at FROM character_journals WHERE id = ?1",
            [&journal_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Journal entry not found".to_string()))?;

    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    let now = chrono::Utc::now().to_rfc3339();
    let game_date = req.game_date.unwrap_or(old_game_date);
    let content = req.content.unwrap_or(old_content);

    conn.execute(
        "UPDATE character_journals SET game_date = ?1, content = ?2, updated_at = ?3 WHERE id = ?4",
        rusqlite::params![game_date, content, now, journal_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(JournalEntry {
        id: journal_id,
        character_id: char_id,
        game_date,
        content,
        created_at,
        updated_at: now,
    }))
}

/// DELETE /api/journal/:id - delete a journal entry
pub async fn delete_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(journal_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let char_id: String = conn
        .query_row("SELECT character_id FROM character_journals WHERE id = ?1", [&journal_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Journal entry not found".to_string()))?;

    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    conn.execute("DELETE FROM character_journals WHERE id = ?1", [&journal_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

// ═══════════════════════════════════════
// Public room journals
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct CreateRoomJournalRequest {
    pub game_date: String,
    pub content: String,
}

#[derive(Deserialize)]
pub struct UpdateRoomJournalRequest {
    pub content: String,
}

#[derive(Serialize)]
pub struct RoomJournalEntry {
    pub id: String,
    pub room_id: String,
    pub author_id: String,
    pub author_name: String,
    pub game_date: String,
    pub content: String,
    pub created_at: String,
}

/// POST /api/rooms/:id/journal - create public room journal entry (GM/Admin only)
pub async fn create_room_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(room_id): Path<String>,
    Json(req): Json<CreateRoomJournalRequest>,
) -> Result<(StatusCode, Json<RoomJournalEntry>), (StatusCode, String)> {
    let conn = state.db.conn();

    // Verify user is a room member (or GM/admin)
    let is_member: bool = conn
        .query_row(
            "SELECT COUNT(*) FROM room_members WHERE room_id = ?1 AND user_id = ?2",
            rusqlite::params![room_id, claims.sub],
            |row| row.get::<_, i64>(0),
        )
        .unwrap_or(0) > 0;

    if !is_member && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Must be a room member to post".to_string()));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "INSERT INTO room_journals (id, room_id, author_id, author_name, game_date, content, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        rusqlite::params![id, room_id, claims.sub, claims.display_name, req.game_date, req.content, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(RoomJournalEntry {
        id,
        room_id,
        author_id: claims.sub,
        author_name: claims.display_name,
        game_date: req.game_date,
        content: req.content,
        created_at: now,
    })))
}

/// PUT /api/room-journal/:id - update a room journal entry content (GM/Admin only)
pub async fn update_room_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(journal_id): Path<String>,
    Json(req): Json<UpdateRoomJournalRequest>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let room_id: String = conn
        .query_row("SELECT room_id FROM room_journals WHERE id = ?1", [&journal_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room journal entry not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can update room journal entries".to_string()));
    }

    conn.execute("UPDATE room_journals SET content = ?1 WHERE id = ?2", rusqlite::params![req.content, journal_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

/// DELETE /api/room-journal/:id - delete a room journal entry (GM/Admin only)
pub async fn delete_room_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(journal_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let room_id: String = conn
        .query_row("SELECT room_id FROM room_journals WHERE id = ?1", [&journal_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room journal entry not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can delete room journal entries".to_string()));
    }

    conn.execute("DELETE FROM room_journals WHERE id = ?1", [&journal_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

/// GET /api/rooms/:id/journal - list public room journal entries
pub async fn list_room_journal(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<RoomJournalEntry>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, room_id, author_id, author_name, game_date, content, created_at
             FROM room_journals WHERE room_id = ?1 ORDER BY game_date DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let entries = stmt
        .query_map([&room_id], |row| {
            Ok(RoomJournalEntry {
                id: row.get(0)?,
                room_id: row.get(1)?,
                author_id: row.get(2)?,
                author_name: row.get(3)?,
                game_date: row.get(4)?,
                content: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(entries))
}
