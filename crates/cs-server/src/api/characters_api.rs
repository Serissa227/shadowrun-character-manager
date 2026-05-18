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
use crate::messages::WsMessage;

#[derive(Serialize)]
pub struct CharacterSummary {
    pub id: String,
    pub name: String,
    pub user_id: String,
    pub room_id: Option<String>,
    pub status: String,
    pub updated_at: String,
}

#[derive(Deserialize)]
pub struct CreateCharacterRequest {
    pub room_id: Option<String>,
    pub character: serde_json::Value,
}

#[derive(Deserialize)]
pub struct UpdateCharacterRequest {
    pub character: serde_json::Value,
}

#[derive(Deserialize)]
pub struct UpdateStatusRequest {
    pub status: String,
    pub gm_notes: Option<String>,
}

/// POST /api/characters — Create a new character
pub async fn create_character(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Json(req): Json<CreateCharacterRequest>,
) -> Result<(StatusCode, Json<CharacterSummary>), (StatusCode, String)> {
    let char_obj = &req.character;
    let id = char_obj.get("id").and_then(|v| v.as_str()).unwrap_or("").to_string();
    let name = char_obj.get("name").and_then(|v| v.as_str()).unwrap_or("Unnamed").to_string();
    let data = serde_json::to_string(char_obj)
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    let conn = state.db.conn();
    conn.execute(
        "INSERT INTO characters (id, user_id, room_id, name, data, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![
            id,
            claims.sub,
            req.room_id,
            name,
            data,
            "Draft",
        ],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((
        StatusCode::CREATED,
        Json(CharacterSummary {
            id,
            name,
            user_id: claims.sub,
            room_id: req.room_id,
            status: "Draft".to_string(),
            updated_at: chrono::Utc::now().to_rfc3339(),
        }),
    ))
}

/// GET /api/characters/:id — Get a character
pub async fn get_character(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let conn = state.db.conn();
    let (data, room_id, user_id, status): (String, Option<String>, String, String) = conn
        .query_row(
            "SELECT data, room_id, user_id, status FROM characters WHERE id = ?1",
            [&char_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "角色不存在".to_string()))?;

    let mut character: serde_json::Value = serde_json::from_str(&data)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Inject DB-level fields into the JSON response
    if let Some(obj) = character.as_object_mut() {
        obj.insert("room_id".to_string(), serde_json::json!(room_id));
        obj.insert("user_id".to_string(), serde_json::json!(user_id));
        obj.insert("status".to_string(), serde_json::json!(status));
    }

    Ok(Json(character))
}

/// Validate that an approved/in-play character doesn't have items removed or attributes lowered.
fn validate_no_removals(old: &serde_json::Value, new: &serde_json::Value) -> Result<(), String> {
    let arrays = ["skills", "spells", "qualities", "contacts", "adept_powers", "complex_forms", "cyberware", "bioware"];
    for key in &arrays {
        let old_len = old.get(key).and_then(|v| v.as_array()).map(|a| a.len()).unwrap_or(0);
        let new_len = new.get(key).and_then(|v| v.as_array()).map(|a| a.len()).unwrap_or(0);
        if new_len < old_len {
            return Err(format!("Cannot remove items from {} after approval", key));
        }
    }
    // Check attributes not lowered
    if let (Some(old_attrs), Some(new_attrs)) = (old.get("attributes"), new.get("attributes")) {
        for key in ["body", "agility", "reaction", "strength", "willpower", "logic", "intuition", "charisma"] {
            let old_val = old_attrs.get(key).and_then(|v| v.as_u64()).unwrap_or(0);
            let new_val = new_attrs.get(key).and_then(|v| v.as_u64()).unwrap_or(0);
            if new_val < old_val {
                return Err(format!("Cannot lower {} after approval", key));
            }
        }
    }
    Ok(())
}

/// PUT /api/characters/:id — Update a character
pub async fn update_character(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<UpdateCharacterRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let data = serde_json::to_string(&req.character)
        .map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?;

    let now = chrono::Utc::now().to_rfc3339();
    let room_id: Option<String>;

    // Scope DB access to drop MutexGuard before any .await
    {
        let conn = state.db.conn();

        let (owner, current_status, old_data_str): (String, String, String) = conn
            .query_row(
                "SELECT user_id, status, data FROM characters WHERE id = ?1",
                [&char_id],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .map_err(|_| (StatusCode::NOT_FOUND, "角色不存在".to_string()))?;

        // Owner or GM/Admin can edit
        if owner != claims.sub && !claims.user_role().is_gm_or_above() {
            return Err((StatusCode::FORBIDDEN, "只能编辑自己的角色".to_string()));
        }

        // If character is Approved or InPlay AND caller is not GM, create pending change
        if (current_status == "Approved" || current_status == "InPlay")
            && !claims.user_role().is_gm_or_above()
        {
            let old_data: serde_json::Value = serde_json::from_str(&old_data_str)
                .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
            validate_no_removals(&old_data, &req.character)
                .map_err(|e| (StatusCode::BAD_REQUEST, e))?;

            let char_name = req.character.get("name").and_then(|v| v.as_str()).unwrap_or("Unnamed");
            let description = format!("角色编辑: {}", char_name);
            let change_id = approval_api::create_pending_change(
                &conn,
                &char_id,
                "edit",
                &description,
                Some(&old_data_str),
                &data,
                &claims.sub,
            )
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e))?;

            room_id = conn
                .query_row("SELECT room_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
                .ok();

            // Return early - change is pending
            return Ok(Json(serde_json::json!({
                "pending": true,
                "pending_change_id": change_id,
                "message": "变更已提交审核 Change submitted for review",
                "id": char_id,
                "name": char_name,
                "user_id": claims.sub,
                "room_id": room_id,
                "status": current_status,
                "updated_at": now,
            })));
        }

        let name = req.character.get("name").and_then(|v| v.as_str()).unwrap_or("Unnamed").to_string();
        conn.execute(
            "UPDATE characters SET name = ?1, data = ?2, updated_at = ?3 WHERE id = ?4",
            rusqlite::params![name, data, now, char_id],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        room_id = conn
            .query_row(
                "SELECT room_id FROM characters WHERE id = ?1",
                [&char_id],
                |row| row.get(0),
            )
            .ok();
    } // conn dropped here

    // Now safe to .await
    if let Some(ref rid) = room_id {
        let tx = state.get_room_tx(rid).await;
        let _ = tx.send(WsMessage::CharacterUpdated {
            character_id: char_id.clone(),
            user_id: claims.sub.clone(),
        });
    }

    let char_name = req.character.get("name").and_then(|v| v.as_str()).unwrap_or("Unnamed").to_string();
    Ok(Json(serde_json::json!({
        "id": char_id,
        "name": char_name,
        "user_id": claims.sub,
        "room_id": room_id,
        "status": "Draft",
        "updated_at": now,
    })))
}

/// DELETE /api/characters/:id — Delete a character
pub async fn delete_character(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let owner: String = conn
        .query_row(
            "SELECT user_id FROM characters WHERE id = ?1",
            [&char_id],
            |row| row.get(0),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "角色不存在".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "只能删除自己的角色".to_string()));
    }

    // Delete all related data first (foreign key constraints)
    let tables = [
        "purchases", "inventory_items", "pending_changes",
        "karma_awards", "nuyen_awards", "sin_cards",
        "lifestyle_records", "character_journals", "shop_access",
    ];
    for table in &tables {
        conn.execute(
            &format!("DELETE FROM {} WHERE character_id = ?1", table),
            [&char_id],
        ).ok(); // Ignore errors for tables that may not reference this character
    }

    conn.execute("DELETE FROM characters WHERE id = ?1", [&char_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

/// PUT /api/characters/:id/status — GM updates character status
pub async fn update_status(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<UpdateStatusRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    // Only GM/Admin can change character status, OR owner can submit for review (Draft → Submitted)
    let now = chrono::Utc::now().to_rfc3339();
    let room_id: Option<String>;

    {
        let conn = state.db.conn();

        let (owner, current_status): (String, String) = conn
            .query_row(
                "SELECT user_id, status FROM characters WHERE id = ?1",
                [&char_id],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )
            .map_err(|_| (StatusCode::NOT_FOUND, "角色不存在".to_string()))?;

        let is_owner = owner == claims.sub;
        let is_gm = claims.user_role().is_gm_or_above();
        // Owner can only: Draft → Submitted
        if !is_gm && !(is_owner && current_status == "Draft" && req.status == "Submitted") {
            return Err((StatusCode::FORBIDDEN, "只有GM可以更改角色状态".to_string()));
        }

        conn.execute(
            "UPDATE characters SET status = ?1, gm_notes = ?2, updated_at = ?3 WHERE id = ?4",
            rusqlite::params![req.status, req.gm_notes, now, char_id],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        room_id = conn
            .query_row(
                "SELECT room_id FROM characters WHERE id = ?1",
                [&char_id],
                |row| row.get(0),
            )
            .ok();
    } // conn dropped

    if let Some(ref rid) = room_id {
        let tx = state.get_room_tx(rid).await;
        let _ = tx.send(WsMessage::CharacterStatusChanged {
            character_id: char_id.clone(),
            status: req.status.clone(),
        });
    }

    Ok(Json(serde_json::json!({
        "character_id": char_id,
        "status": req.status,
        "gm_notes": req.gm_notes,
    })))
}

/// GET /api/rooms/:id/characters — List characters in a room
pub async fn list_room_characters(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<CharacterSummary>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, name, user_id, room_id, status, updated_at
             FROM characters WHERE room_id = ?1 ORDER BY updated_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let chars = stmt
        .query_map([&room_id], |row| {
            Ok(CharacterSummary {
                id: row.get(0)?,
                name: row.get(1)?,
                user_id: row.get(2)?,
                room_id: row.get(3)?,
                status: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(chars))
}
