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
pub struct CreateRoomRequest {
    pub name: String,
    pub gm_user_id: Option<String>,
    pub karma_budget: Option<u32>,
    pub billing_start: Option<String>,
}

#[derive(Serialize)]
pub struct RoomResponse {
    pub id: String,
    pub name: String,
    pub gm_id: String,
    pub invite_code: String,
    pub karma_budget: u32,
    pub billing_start: String,
    pub created_at: String,
}

#[derive(Deserialize)]
pub struct JoinRoomRequest {
    pub invite_code: String,
}

#[derive(Serialize)]
pub struct RoomListResponse {
    pub rooms: Vec<RoomResponse>,
}

fn generate_invite_code() -> String {
    use rand::Rng;
    let mut rng = rand::rng();
    let chars: Vec<char> = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".chars().collect();
    (0..6).map(|_| chars[rng.random_range(0..chars.len())]).collect()
}

/// POST /api/rooms — Admin creates a room
pub async fn create_room(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Json(req): Json<CreateRoomRequest>,
) -> Result<Json<RoomResponse>, (StatusCode, String)> {
    // Only admin can create rooms
    if !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only admin can create rooms".to_string()));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let invite_code = generate_invite_code();
    let gm_id = req.gm_user_id.unwrap_or_else(|| claims.sub.clone());

    let conn = state.db.conn();

    // If assigning a different GM, promote them to GM role
    if gm_id != claims.sub {
        conn.execute(
            "UPDATE users SET role = 'gm' WHERE id = ?1 AND role = 'player'",
            [&gm_id],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    }

    let karma_budget = req.karma_budget.unwrap_or(800);
    let billing_start = req.billing_start.as_deref().unwrap_or("2077-02");

    conn.execute(
        "INSERT INTO rooms (id, name, gm_id, invite_code, karma_budget, billing_start) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![id, req.name, gm_id, invite_code, karma_budget, billing_start],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // GM auto-joins the room
    conn.execute(
        "INSERT OR IGNORE INTO room_members (room_id, user_id) VALUES (?1, ?2)",
        rusqlite::params![id, gm_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Admin also joins if different from GM
    if gm_id != claims.sub {
        conn.execute(
            "INSERT OR IGNORE INTO room_members (room_id, user_id) VALUES (?1, ?2)",
            rusqlite::params![id, claims.sub],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    }

    Ok(Json(RoomResponse {
        id,
        name: req.name,
        gm_id,
        invite_code,
        karma_budget,
        billing_start: billing_start.to_string(),
        created_at: chrono::Utc::now().to_rfc3339(),
    }))
}

/// POST /api/rooms/join — Player joins a room with admin-issued invite code
pub async fn join_room(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Json(req): Json<JoinRoomRequest>,
) -> Result<Json<RoomResponse>, (StatusCode, String)> {
    let conn = state.db.conn();

    // Check invite_codes table first (admin-issued codes)
    let invite_result = conn.query_row(
        "SELECT ic.code, ic.room_id, ic.max_uses, ic.used_count, ic.is_active
         FROM invite_codes ic WHERE ic.code = ?1",
        [&req.invite_code],
        |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, Option<String>>(1)?,
                row.get::<_, u32>(2)?,
                row.get::<_, u32>(3)?,
                row.get::<_, bool>(4)?,
            ))
        },
    );

    // Also fallback to rooms.invite_code for backward compat
    let room_id: String;

    if let Ok((_code, opt_room_id, max_uses, used_count, is_active)) = invite_result {
        if !is_active {
            return Err((StatusCode::GONE, "Invite code deactivated".to_string()));
        }
        if used_count >= max_uses {
            return Err((StatusCode::GONE, "Invite code fully used".to_string()));
        }

        // If invite has a room_id, use it; otherwise find by room's own invite_code
        if let Some(rid) = opt_room_id {
            room_id = rid;
        } else {
            return Err((StatusCode::BAD_REQUEST, "Invite code has no room assigned".to_string()));
        }

        // Increment used_count
        conn.execute(
            "UPDATE invite_codes SET used_count = used_count + 1 WHERE code = ?1",
            [&req.invite_code],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    } else {
        // Fallback: try rooms.invite_code directly
        room_id = conn
            .query_row(
                "SELECT id FROM rooms WHERE invite_code = ?1 AND is_active = 1",
                [&req.invite_code],
                |row| row.get(0),
            )
            .map_err(|_| (StatusCode::NOT_FOUND, "Invalid invite code".to_string()))?;
    }

    // Add user to room
    conn.execute(
        "INSERT OR IGNORE INTO room_members (room_id, user_id) VALUES (?1, ?2)",
        rusqlite::params![room_id, claims.sub],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Approve user automatically when they join a room
    conn.execute(
        "UPDATE users SET is_approved = 1 WHERE id = ?1",
        [&claims.sub],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Return room info
    let room = conn
        .query_row(
            "SELECT id, name, gm_id, invite_code, karma_budget, billing_start, created_at FROM rooms WHERE id = ?1",
            [&room_id],
            |row| {
                Ok(RoomResponse {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    gm_id: row.get(2)?,
                    invite_code: row.get(3)?,
                    karma_budget: row.get(4)?,
                    billing_start: row.get(5)?,
                    created_at: row.get(6)?,
                })
            },
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    Ok(Json(room))
}

/// GET /api/rooms — List rooms the user is in (admin sees all rooms)
pub async fn list_rooms(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
) -> Result<Json<RoomListResponse>, (StatusCode, String)> {
    let conn = state.db.conn();

    let rooms = if claims.user_role().is_admin() {
        // Admin sees all rooms
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.name, r.gm_id, r.invite_code, r.karma_budget, r.billing_start, r.created_at
                 FROM rooms r
                 ORDER BY r.created_at DESC",
            )
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        stmt.query_map([], |row| {
                Ok(RoomResponse {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    gm_id: row.get(2)?,
                    invite_code: row.get(3)?,
                    karma_budget: row.get(4)?,
                    billing_start: row.get(5)?,
                    created_at: row.get(6)?,
                })
            })
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
            .filter_map(|r| r.ok())
            .collect()
    } else {
        // Non-admin: only rooms they are a member of
        let mut stmt = conn
            .prepare(
                "SELECT r.id, r.name, r.gm_id, r.invite_code, r.karma_budget, r.billing_start, r.created_at
                 FROM rooms r
                 JOIN room_members rm ON r.id = rm.room_id
                 WHERE rm.user_id = ?1
                 ORDER BY r.created_at DESC",
            )
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

        stmt.query_map([&claims.sub], |row| {
                Ok(RoomResponse {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    gm_id: row.get(2)?,
                    invite_code: row.get(3)?,
                    karma_budget: row.get(4)?,
                    billing_start: row.get(5)?,
                    created_at: row.get(6)?,
                })
            })
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
            .filter_map(|r| r.ok())
            .collect()
    };

    Ok(Json(RoomListResponse { rooms }))
}

/// GET /api/rooms/:id — Get room details
pub async fn get_room(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<RoomResponse>, (StatusCode, String)> {
    let conn = state.db.conn();
    conn.query_row(
        "SELECT id, name, gm_id, invite_code, karma_budget, billing_start, created_at FROM rooms WHERE id = ?1",
        [&room_id],
        |row| {
            Ok(RoomResponse {
                id: row.get(0)?,
                name: row.get(1)?,
                gm_id: row.get(2)?,
                invite_code: row.get(3)?,
                karma_budget: row.get(4)?,
                billing_start: row.get(5)?,
                created_at: row.get(6)?,
            })
        },
    )
    .map(Json)
    .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))
}

/// DELETE /api/rooms/:id — Admin deletes a room and all related data
pub async fn delete_room(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    if !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only admin can delete rooms".to_string()));
    }

    let conn = state.db.conn();

    // First delete all per-character data (tables with FOREIGN KEY to characters)
    let char_tables = [
        "purchases", "inventory_items", "pending_changes",
        "sin_cards", "lifestyle_records", "character_journals",
        "shop_access",
    ];
    for table in &char_tables {
        conn.execute(
            &format!("DELETE FROM {} WHERE character_id IN (SELECT id FROM characters WHERE room_id = ?1)", table),
            [&room_id],
        ).ok();
    }

    // Then delete room-level data
    conn.execute("DELETE FROM karma_awards WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM nuyen_awards WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM bbs_posts WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM room_journals WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM price_overrides WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM shop_items WHERE shop_id IN (SELECT id FROM shops WHERE room_id = ?1)", [&room_id]).ok();
    conn.execute("DELETE FROM shops WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM snapshots WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM characters WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM room_members WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM invite_codes WHERE room_id = ?1", [&room_id]).ok();
    conn.execute("DELETE FROM rooms WHERE id = ?1", [&room_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}
