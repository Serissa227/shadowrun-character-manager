use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use super::extractors::AuthUser;
use crate::auth::UserInfo;
use crate::state::AppState;

// ── Helper: require admin ──

fn require_admin(claims: &crate::auth::jwt::Claims) -> Result<(), (StatusCode, String)> {
    if !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Admin only".to_string()));
    }
    Ok(())
}

// ── User management ──

#[derive(Serialize)]
pub struct UserAdminInfo {
    pub id: String,
    pub username: String,
    pub display_name: String,
    pub role: String,
    pub is_approved: bool,
    pub created_at: String,
}

#[derive(Deserialize)]
pub struct UpdateUserRoleRequest {
    pub role: String, // "gm" | "player"
}

/// GET /api/admin/users — List all users (admin only)
pub async fn list_users(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
) -> Result<Json<Vec<UserAdminInfo>>, (StatusCode, String)> {
    require_admin(&claims)?;

    let conn = state.db.conn();
    let mut stmt = conn
        .prepare("SELECT id, username, display_name, role, is_approved, created_at FROM users ORDER BY created_at")
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let users = stmt
        .query_map([], |row| {
            Ok(UserAdminInfo {
                id: row.get(0)?,
                username: row.get(1)?,
                display_name: row.get(2)?,
                role: row.get(3)?,
                is_approved: row.get(4)?,
                created_at: row.get(5)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(users))
}

/// PUT /api/admin/users/:id/role — Change user role (admin only)
pub async fn set_user_role(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(user_id): Path<String>,
    Json(req): Json<UpdateUserRoleRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    require_admin(&claims)?;

    if req.role != "gm" && req.role != "player" {
        return Err((StatusCode::BAD_REQUEST, "Role must be 'gm' or 'player'".to_string()));
    }

    let conn = state.db.conn();
    let affected = conn
        .execute(
            "UPDATE users SET role = ?1 WHERE id = ?2 AND role != 'admin'",
            rusqlite::params![req.role, user_id],
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if affected == 0 {
        return Err((StatusCode::NOT_FOUND, "User not found or is admin".to_string()));
    }

    Ok(Json(serde_json::json!({
        "user_id": user_id,
        "role": req.role,
    })))
}

/// PUT /api/admin/users/:id/approve — Approve a user (admin only)
pub async fn approve_user(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(user_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    require_admin(&claims)?;

    let conn = state.db.conn();
    conn.execute(
        "UPDATE users SET is_approved = 1 WHERE id = ?1",
        [&user_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(serde_json::json!({
        "user_id": user_id,
        "is_approved": true,
    })))
}

// ── Invite code management ──

fn generate_invite_code() -> String {
    use rand::Rng;
    let mut rng = rand::rng();
    let chars: Vec<char> = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789".chars().collect();
    (0..6)
        .map(|_| chars[rng.random_range(0..chars.len())])
        .collect()
}

#[derive(Serialize)]
pub struct InviteCodeInfo {
    pub code: String,
    pub room_id: Option<String>,
    pub room_name: Option<String>,
    pub max_uses: u32,
    pub used_count: u32,
    pub is_active: bool,
    pub created_at: String,
}

#[derive(Deserialize)]
pub struct CreateInviteRequest {
    pub room_id: Option<String>,
    pub max_uses: Option<u32>,
}

/// POST /api/admin/invites — Generate a new invite code (admin only)
pub async fn create_invite(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Json(req): Json<CreateInviteRequest>,
) -> Result<(StatusCode, Json<InviteCodeInfo>), (StatusCode, String)> {
    require_admin(&claims)?;

    let code = generate_invite_code();
    let max_uses = req.max_uses.unwrap_or(1);

    let conn = state.db.conn();
    conn.execute(
        "INSERT INTO invite_codes (code, created_by, room_id, max_uses) VALUES (?1, ?2, ?3, ?4)",
        rusqlite::params![code, claims.sub, req.room_id, max_uses],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // Get room name if provided
    let room_name: Option<String> = req.room_id.as_ref().and_then(|rid| {
        conn.query_row("SELECT name FROM rooms WHERE id = ?1", [rid], |row| {
            row.get(0)
        })
        .ok()
    });

    Ok((
        StatusCode::CREATED,
        Json(InviteCodeInfo {
            code,
            room_id: req.room_id,
            room_name,
            max_uses,
            used_count: 0,
            is_active: true,
            created_at: chrono::Utc::now().to_rfc3339(),
        }),
    ))
}

/// GET /api/admin/invites — List all invite codes (admin only)
pub async fn list_invites(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
) -> Result<Json<Vec<InviteCodeInfo>>, (StatusCode, String)> {
    require_admin(&claims)?;

    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT ic.code, ic.room_id, r.name, ic.max_uses, ic.used_count, ic.is_active, ic.created_at
             FROM invite_codes ic
             LEFT JOIN rooms r ON ic.room_id = r.id
             ORDER BY ic.created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let invites = stmt
        .query_map([], |row| {
            Ok(InviteCodeInfo {
                code: row.get(0)?,
                room_id: row.get(1)?,
                room_name: row.get(2)?,
                max_uses: row.get(3)?,
                used_count: row.get(4)?,
                is_active: row.get(5)?,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(invites))
}

/// DELETE /api/admin/invites/:code — Deactivate an invite code
pub async fn deactivate_invite(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(code): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    require_admin(&claims)?;

    let conn = state.db.conn();
    conn.execute(
        "UPDATE invite_codes SET is_active = 0 WHERE code = ?1",
        [&code],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}
