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

#[derive(Deserialize)]
pub struct AdvanceDateRequest {
    pub current_date: String,
}

#[derive(Deserialize)]
pub struct RecordLifestyleRequest {
    pub game_month: String,
    pub lifestyle_level: String,
    pub cost: i64,
    pub notes: Option<String>,
}

#[derive(Serialize)]
pub struct LifestyleRecord {
    pub id: String,
    pub character_id: String,
    pub game_month: String,
    pub lifestyle_level: String,
    pub cost: i64,
    pub notes: String,
    pub created_at: String,
}

#[derive(Serialize)]
pub struct NuyenBalance {
    pub character_id: String,
    pub creation_leftover: i64,
    pub awards: i64,
    pub lifestyle_spent: i64,
    pub purchase_spent: i64,
    pub balance: i64,
}

/// PUT /api/characters/:id/date - advance character date
pub async fn advance_date(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<AdvanceDateRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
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
        let new_data = serde_json::json!({ "current_date": req.current_date });
        let new_data_str = serde_json::to_string(&new_data)
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        let description = format!("日期同步: {}", req.current_date);
        let change_id = approval_api::create_pending_change(
            &conn, &char_id, "date_sync", &description, None, &new_data_str, &claims.sub,
        ).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;

        return Ok(Json(serde_json::json!({
            "pending": true,
            "pending_change_id": change_id,
            "message": "变更已提交审核 Change submitted for review",
            "character_id": char_id,
            "current_date": req.current_date,
        })));
    }

    // Fetch and parse character data JSON
    let data_str: String = conn
        .query_row("SELECT data FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    let mut data: serde_json::Value = serde_json::from_str(&data_str)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    data["current_date"] = serde_json::Value::String(req.current_date.clone());

    let new_data_str = serde_json::to_string(&data)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let now = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE characters SET data = ?1, updated_at = ?2 WHERE id = ?3",
        rusqlite::params![new_data_str, now, char_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(serde_json::json!({
        "character_id": char_id,
        "current_date": req.current_date,
    })))
}

/// POST /api/characters/:id/lifestyle - record monthly lifestyle payment
pub async fn record_lifestyle(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<RecordLifestyleRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), (StatusCode, String)> {
    let conn = state.db.conn();

    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    let notes = req.notes.unwrap_or_default();

    // Check if approval is needed
    let requires_approval = approval_api::needs_approval(&conn, &char_id, &claims.role)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;

    if requires_approval {
        let new_data = serde_json::json!({
            "game_month": req.game_month,
            "lifestyle_level": req.lifestyle_level,
            "cost": req.cost,
            "notes": notes,
        });
        let new_data_str = serde_json::to_string(&new_data)
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        let description = format!("生活费: {} {} {}¥", req.game_month, req.lifestyle_level, req.cost);
        let change_id = approval_api::create_pending_change(
            &conn, &char_id, "lifestyle", &description, None, &new_data_str, &claims.sub,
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
        "INSERT INTO lifestyle_records (id, character_id, game_month, lifestyle_level, cost, notes, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        rusqlite::params![id, char_id, req.game_month, req.lifestyle_level, req.cost, notes, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(serde_json::json!({
        "id": id,
        "character_id": char_id,
        "game_month": req.game_month,
        "lifestyle_level": req.lifestyle_level,
        "cost": req.cost,
        "notes": notes,
        "created_at": now,
    }))))
}

/// GET /api/characters/:id/lifestyle - list lifestyle records
pub async fn list_lifestyle(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<Vec<LifestyleRecord>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, character_id, game_month, lifestyle_level, cost, notes, created_at
             FROM lifestyle_records WHERE character_id = ?1 ORDER BY game_month DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let records = stmt
        .query_map([&char_id], |row| {
            Ok(LifestyleRecord {
                id: row.get(0)?,
                character_id: row.get(1)?,
                game_month: row.get(2)?,
                lifestyle_level: row.get(3)?,
                cost: row.get(4)?,
                notes: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(records))
}

/// GET /api/characters/:id/balance - compute nuyen balance
pub async fn get_balance(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<NuyenBalance>, (StatusCode, String)> {
    let conn = state.db.conn();

    // Parse character JSON for creation leftover
    let data_str: String = conn
        .query_row("SELECT data FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    let data: serde_json::Value = serde_json::from_str(&data_str)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let nuyen_total = data.get("nuyen_total").and_then(|v| v.as_i64()).unwrap_or(0);
    let nuyen_spent = data.get("nuyen_spent").and_then(|v| v.as_i64()).unwrap_or(0);
    let creation_leftover = nuyen_total - nuyen_spent;

    let awards: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(amount),0) FROM nuyen_awards WHERE character_id = ?1",
            [&char_id],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let lifestyle_spent: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(cost),0) FROM lifestyle_records WHERE character_id = ?1",
            [&char_id],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let purchase_spent: i64 = conn
        .query_row(
            "SELECT COALESCE(SUM(cost),0) FROM purchases WHERE character_id = ?1 AND status = 'Approved'",
            [&char_id],
            |row| row.get(0),
        )
        .unwrap_or(0);

    let balance = creation_leftover + awards - lifestyle_spent - purchase_spent;

    Ok(Json(NuyenBalance {
        character_id: char_id,
        creation_leftover,
        awards,
        lifestyle_spent,
        purchase_spent,
        balance,
    }))
}
