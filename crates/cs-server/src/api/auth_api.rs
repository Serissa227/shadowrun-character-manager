use axum::{extract::State, http::StatusCode, Json};
use std::sync::Arc;

use crate::auth::{jwt, password, AuthResponse, LoginRequest, RegisterRequest, UserInfo};
use crate::state::AppState;

/// POST /api/auth/register
/// 第一个注册的用户自动成为管理员 / First user becomes admin
pub async fn register(
    State(state): State<Arc<AppState>>,
    Json(req): Json<RegisterRequest>,
) -> Result<Json<AuthResponse>, (StatusCode, String)> {
    if req.username.len() < 2 || req.password.len() < 4 {
        return Err((
            StatusCode::BAD_REQUEST,
            "Username min 2 chars, password min 4 chars".to_string(),
        ));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let hash = password::hash_password(&req.password);

    let conn = state.db.conn();

    // Check if this is the first user → make admin
    let user_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM users", [], |row| row.get(0))
        .unwrap_or(0);

    let role = if user_count == 0 { "admin" } else { "player" };
    let is_approved = if user_count == 0 { 1 } else { 0 }; // Admin auto-approved

    conn.execute(
        "INSERT INTO users (id, username, password_hash, display_name, role, is_approved) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        rusqlite::params![id, req.username, hash, req.display_name, role, is_approved],
    )
    .map_err(|e| {
        if e.to_string().contains("UNIQUE") {
            (StatusCode::CONFLICT, "Username already exists".to_string())
        } else {
            (StatusCode::INTERNAL_SERVER_ERROR, e.to_string())
        }
    })?;

    let token = jwt::create_token(&id, &req.username, &req.display_name, role)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(AuthResponse {
        token,
        user: UserInfo {
            id,
            username: req.username,
            display_name: req.display_name,
            role: role.to_string(),
        },
    }))
}

/// POST /api/auth/login
pub async fn login(
    State(state): State<Arc<AppState>>,
    Json(req): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, (StatusCode, String)> {
    let conn = state.db.conn();
    let result = conn.query_row(
        "SELECT id, username, password_hash, display_name, role FROM users WHERE username = ?1",
        [&req.username],
        |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
            ))
        },
    );

    let (id, username, hash, display_name, role) = result
        .map_err(|_| (StatusCode::UNAUTHORIZED, "Invalid credentials".to_string()))?;

    if !password::verify_password(&req.password, &hash) {
        return Err((StatusCode::UNAUTHORIZED, "Invalid credentials".to_string()));
    }

    let token = jwt::create_token(&id, &username, &display_name, &role)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(AuthResponse {
        token,
        user: UserInfo {
            id,
            username,
            display_name,
            role,
        },
    }))
}
