use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use super::extractors::AuthUser;
use crate::messages::WsMessage;
use crate::state::AppState;

#[derive(Deserialize)]
pub struct AwardKarmaRequest {
    pub character_id: String,
    pub amount: i32,
    pub reason: String,
}

#[derive(Serialize)]
pub struct KarmaAward {
    pub id: String,
    pub character_id: String,
    pub character_name: String,
    pub amount: i32,
    pub reason: String,
    pub awarded_by: String,
    pub created_at: String,
}

#[derive(Serialize)]
pub struct KarmaSummary {
    pub character_id: String,
    pub character_name: String,
    pub total_earned: i32,
    pub awards: Vec<KarmaAward>,
}

/// POST /api/rooms/:id/karma — GM awards karma to a character
pub async fn award_karma(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(room_id): Path<String>,
    Json(req): Json<AwardKarmaRequest>,
) -> Result<(StatusCode, Json<KarmaAward>), (StatusCode, String)> {
    let char_name: String;
    let award_id = uuid::Uuid::new_v4().to_string();

    {
        let conn = state.db.conn();

        // Verify GM or admin
        let gm_id: String = conn
            .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
            .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

        if gm_id != claims.sub && !claims.user_role().is_admin() {
            return Err((StatusCode::FORBIDDEN, "Only GM can award karma".to_string()));
        }

        // Get character name
        char_name = conn
            .query_row("SELECT name FROM characters WHERE id = ?1", [&req.character_id], |row| row.get(0))
            .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

        // Insert award
        conn.execute(
            "INSERT INTO karma_awards (id, character_id, room_id, amount, reason, awarded_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            rusqlite::params![award_id, req.character_id, room_id, req.amount, req.reason, claims.sub],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    }

    // Broadcast via WebSocket
    let tx = state.get_room_tx(&room_id).await;
    let _ = tx.send(WsMessage::SystemNotice {
        message: format!("{} 获得了 {} Karma: {}", char_name, req.amount, req.reason),
    });

    Ok((
        StatusCode::CREATED,
        Json(KarmaAward {
            id: award_id,
            character_id: req.character_id,
            character_name: char_name,
            amount: req.amount,
            reason: req.reason,
            awarded_by: claims.display_name,
            created_at: chrono::Utc::now().to_rfc3339(),
        }),
    ))
}

/// GET /api/rooms/:id/karma — List all karma awards in a room
pub async fn list_karma_awards(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<KarmaAward>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT ka.id, ka.character_id, c.name, ka.amount, ka.reason, u.display_name, ka.created_at
             FROM karma_awards ka
             JOIN characters c ON ka.character_id = c.id
             JOIN users u ON ka.awarded_by = u.id
             WHERE ka.room_id = ?1
             ORDER BY ka.created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let awards = stmt
        .query_map([&room_id], |row| {
            Ok(KarmaAward {
                id: row.get(0)?,
                character_id: row.get(1)?,
                character_name: row.get(2)?,
                amount: row.get(3)?,
                reason: row.get(4)?,
                awarded_by: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(awards))
}

/// GET /api/characters/:id/karma — Get karma summary for a character
pub async fn character_karma_summary(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<KarmaSummary>, (StatusCode, String)> {
    let conn = state.db.conn();

    let char_name: String = conn
        .query_row("SELECT name FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    let mut stmt = conn
        .prepare(
            "SELECT ka.id, ka.character_id, ?2 as name, ka.amount, ka.reason, u.display_name, ka.created_at
             FROM karma_awards ka
             JOIN users u ON ka.awarded_by = u.id
             WHERE ka.character_id = ?1
             ORDER BY ka.created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let awards: Vec<KarmaAward> = stmt
        .query_map(rusqlite::params![char_id, char_name], |row| {
            Ok(KarmaAward {
                id: row.get(0)?,
                character_id: row.get(1)?,
                character_name: row.get(2)?,
                amount: row.get(3)?,
                reason: row.get(4)?,
                awarded_by: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    let total_earned: i32 = awards.iter().map(|a| a.amount).sum();

    Ok(Json(KarmaSummary {
        character_id: char_id,
        character_name: char_name,
        total_earned,
        awards,
    }))
}

// ═══════════════════════════════════════
// 新円 Nuyen Awards
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct AwardNuyenRequest {
    pub character_id: String,
    pub amount: i32,
    pub reason: String,
}

#[derive(Serialize)]
pub struct NuyenAward {
    pub id: String,
    pub character_id: String,
    pub character_name: String,
    pub amount: i32,
    pub reason: String,
    pub awarded_by: String,
    pub created_at: String,
}

/// POST /api/rooms/:id/nuyen — GM gives nuyen to a character
pub async fn award_nuyen(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(room_id): Path<String>,
    Json(req): Json<AwardNuyenRequest>,
) -> Result<(StatusCode, Json<NuyenAward>), (StatusCode, String)> {
    let char_name: String;
    let award_id = uuid::Uuid::new_v4().to_string();

    {
        let conn = state.db.conn();
        let gm_id: String = conn
            .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
            .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

        if gm_id != claims.sub && !claims.user_role().is_admin() {
            return Err((StatusCode::FORBIDDEN, "Only GM can award nuyen".to_string()));
        }

        char_name = conn
            .query_row("SELECT name FROM characters WHERE id = ?1", [&req.character_id], |row| row.get(0))
            .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

        conn.execute(
            "INSERT INTO nuyen_awards (id, character_id, room_id, amount, reason, awarded_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            rusqlite::params![award_id, req.character_id, room_id, req.amount, req.reason, claims.sub],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    }

    let tx = state.get_room_tx(&room_id).await;
    let _ = tx.send(WsMessage::SystemNotice {
        message: format!("{} 获得了 {}¥: {}", char_name, req.amount, req.reason),
    });

    Ok((StatusCode::CREATED, Json(NuyenAward {
        id: award_id, character_id: req.character_id, character_name: char_name,
        amount: req.amount, reason: req.reason, awarded_by: claims.display_name,
        created_at: chrono::Utc::now().to_rfc3339(),
    })))
}

/// GET /api/rooms/:id/nuyen — List nuyen awards in room
pub async fn list_nuyen_awards(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<NuyenAward>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT na.id, na.character_id, c.name, na.amount, na.reason, u.display_name, na.created_at
             FROM nuyen_awards na JOIN characters c ON na.character_id = c.id JOIN users u ON na.awarded_by = u.id
             WHERE na.room_id = ?1 ORDER BY na.created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let awards = stmt
        .query_map([&room_id], |row| {
            Ok(NuyenAward {
                id: row.get(0)?, character_id: row.get(1)?, character_name: row.get(2)?,
                amount: row.get(3)?, reason: row.get(4)?, awarded_by: row.get(5)?, created_at: row.get(6)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(awards))
}

/// GET /api/characters/:id/nuyen — Character nuyen summary
pub async fn character_nuyen_summary(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let conn = state.db.conn();

    // Creation carry-in: min(5000, karma_nuyen_total - creation_spent)
    let char_data_str: String = conn
        .query_row("SELECT data FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .unwrap_or_else(|_| "{}".to_string());
    let char_data: serde_json::Value = serde_json::from_str(&char_data_str).unwrap_or(serde_json::json!({}));
    let creation_total = char_data.get("nuyen_total").and_then(|v| v.as_i64()).unwrap_or(0);
    let creation_spent = char_data.get("nuyen_spent").and_then(|v| v.as_i64()).unwrap_or(0);
    let carry_in = std::cmp::min(5000, creation_total - creation_spent);

    // GM-awarded nuyen
    let nuyen_awarded: i64 = conn
        .query_row("SELECT COALESCE(SUM(amount),0) FROM nuyen_awards WHERE character_id = ?1", [&char_id], |row| row.get(0))
        .unwrap_or(0);

    // Shop purchases spent
    let shop_spent: i64 = conn
        .query_row("SELECT COALESCE(SUM(cost),0) FROM purchases WHERE character_id = ?1 AND status = 'Approved'", [&char_id], |row| row.get(0))
        .unwrap_or(0);

    let balance = carry_in + nuyen_awarded - shop_spent;

    Ok(Json(serde_json::json!({
        "character_id": char_id,
        "carry_in": carry_in,
        "nuyen_awarded": nuyen_awarded,
        "shop_spent": shop_spent,
        "balance": balance
    })))
}
