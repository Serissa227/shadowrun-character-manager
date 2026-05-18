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
pub struct CreateSinRequest {
    pub name: String,
    pub rating: Option<i32>,
    pub sin_type: Option<String>,
    pub licenses: Option<serde_json::Value>,
    pub issuer: Option<String>,
    pub lifestyle: Option<String>,
    pub credit_account_name: Option<String>,
    pub credit_balance: Option<i64>,
    pub criminal_record: Option<String>,
    pub notes: Option<String>,
}

#[derive(Deserialize)]
pub struct UpdateSinRequest {
    pub name: Option<String>,
    pub rating: Option<i32>,
    pub sin_type: Option<String>,
    pub licenses: Option<serde_json::Value>,
    pub status: Option<String>,
    pub issuer: Option<String>,
    pub lifestyle: Option<String>,
    pub credit_account_name: Option<String>,
    pub credit_balance: Option<i64>,
    pub criminal_record: Option<String>,
    pub notes: Option<String>,
}

#[derive(Serialize)]
pub struct SinCard {
    pub id: String,
    pub character_id: String,
    pub name: String,
    pub rating: i32,
    pub sin_type: String,
    pub licenses: serde_json::Value,
    pub status: String,
    pub issuer: String,
    pub lifestyle: String,
    pub credit_account_name: String,
    pub credit_balance: i64,
    pub criminal_record: String,
    pub notes: String,
    pub created_at: String,
    pub updated_at: String,
}

/// POST /api/characters/:id/sins - create a SIN card
pub async fn create_sin(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<CreateSinRequest>,
) -> Result<(StatusCode, Json<SinCard>), (StatusCode, String)> {
    let conn = state.db.conn();

    // Verify ownership or GM
    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let rating = req.rating.unwrap_or(1);
    let sin_type = req.sin_type.unwrap_or_else(|| "Fake".to_string());
    let licenses = req.licenses.unwrap_or_else(|| serde_json::json!([]));
    let licenses_str = serde_json::to_string(&licenses).unwrap_or_else(|_| "[]".to_string());
    let issuer = req.issuer.unwrap_or_default();
    let lifestyle = req.lifestyle.unwrap_or_default();
    let credit_account_name = req.credit_account_name.unwrap_or_default();
    let credit_balance = req.credit_balance.unwrap_or(0);
    let criminal_record = req.criminal_record.unwrap_or_default();
    let notes = req.notes.unwrap_or_default();

    conn.execute(
        "INSERT INTO sin_cards (id, character_id, name, rating, sin_type, licenses, status, issuer, lifestyle, credit_account_name, credit_balance, criminal_record, notes, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
        rusqlite::params![
            id, char_id, req.name, rating, sin_type, licenses_str, "Active",
            issuer, lifestyle, credit_account_name, credit_balance, criminal_record, notes, now, now
        ],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(SinCard {
        id,
        character_id: char_id,
        name: req.name,
        rating,
        sin_type,
        licenses,
        status: "Active".to_string(),
        issuer,
        lifestyle,
        credit_account_name,
        credit_balance,
        criminal_record,
        notes,
        created_at: now.clone(),
        updated_at: now,
    })))
}

/// GET /api/characters/:id/sins - list SIN cards for a character
pub async fn list_sins(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<Vec<SinCard>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, character_id, name, rating, sin_type, licenses, status, issuer, lifestyle,
                    credit_account_name, credit_balance, criminal_record, notes, created_at, updated_at
             FROM sin_cards WHERE character_id = ?1 ORDER BY created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let cards = stmt
        .query_map([&char_id], |row| {
            let licenses_str: String = row.get(5)?;
            let licenses: serde_json::Value =
                serde_json::from_str(&licenses_str).unwrap_or_else(|_| serde_json::json!([]));
            Ok(SinCard {
                id: row.get(0)?,
                character_id: row.get(1)?,
                name: row.get(2)?,
                rating: row.get(3)?,
                sin_type: row.get(4)?,
                licenses,
                status: row.get(6)?,
                issuer: row.get(7)?,
                lifestyle: row.get(8)?,
                credit_account_name: row.get(9)?,
                credit_balance: row.get(10)?,
                criminal_record: row.get(11)?,
                notes: row.get(12)?,
                created_at: row.get(13)?,
                updated_at: row.get(14)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(cards))
}

/// PUT /api/sins/:id - update a SIN card
pub async fn update_sin(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(sin_id): Path<String>,
    Json(req): Json<UpdateSinRequest>,
) -> Result<Json<SinCard>, (StatusCode, String)> {
    let conn = state.db.conn();

    // Fetch existing SIN and verify ownership
    let (char_id, old_name, old_rating, old_sin_type, old_licenses_str, old_status,
         old_issuer, old_lifestyle, old_credit_name, old_credit_balance,
         old_criminal, old_notes, created_at): (String, String, i32, String, String, String, String, String, String, i64, String, String, String) = conn
        .query_row(
            "SELECT character_id, name, rating, sin_type, licenses, status, issuer, lifestyle,
                    credit_account_name, credit_balance, criminal_record, notes, created_at
             FROM sin_cards WHERE id = ?1",
            [&sin_id],
            |row| Ok((
                row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?,
                row.get(4)?, row.get(5)?, row.get(6)?, row.get(7)?,
                row.get(8)?, row.get(9)?, row.get(10)?, row.get(11)?, row.get(12)?,
            )),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "SIN not found".to_string()))?;

    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    let now = chrono::Utc::now().to_rfc3339();
    let name = req.name.unwrap_or(old_name);
    let rating = req.rating.unwrap_or(old_rating);
    let sin_type = req.sin_type.unwrap_or(old_sin_type);
    let licenses = req.licenses.unwrap_or_else(|| {
        serde_json::from_str(&old_licenses_str).unwrap_or_else(|_| serde_json::json!([]))
    });
    let licenses_str = serde_json::to_string(&licenses).unwrap_or_else(|_| "[]".to_string());
    let status = req.status.unwrap_or(old_status);
    let issuer = req.issuer.unwrap_or(old_issuer);
    let lifestyle = req.lifestyle.unwrap_or(old_lifestyle);
    let credit_account_name = req.credit_account_name.unwrap_or(old_credit_name);
    let credit_balance = req.credit_balance.unwrap_or(old_credit_balance);
    let criminal_record = req.criminal_record.unwrap_or(old_criminal);
    let notes = req.notes.unwrap_or(old_notes);

    conn.execute(
        "UPDATE sin_cards SET name=?1, rating=?2, sin_type=?3, licenses=?4, status=?5,
         issuer=?6, lifestyle=?7, credit_account_name=?8, credit_balance=?9,
         criminal_record=?10, notes=?11, updated_at=?12 WHERE id=?13",
        rusqlite::params![
            name, rating, sin_type, licenses_str, status,
            issuer, lifestyle, credit_account_name, credit_balance,
            criminal_record, notes, now, sin_id
        ],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(SinCard {
        id: sin_id,
        character_id: char_id,
        name,
        rating,
        sin_type,
        licenses,
        status,
        issuer,
        lifestyle,
        credit_account_name,
        credit_balance,
        criminal_record,
        notes,
        created_at,
        updated_at: now,
    }))
}

/// DELETE /api/sins/:id - delete a SIN card
pub async fn delete_sin(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(sin_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let char_id: String = conn
        .query_row("SELECT character_id FROM sin_cards WHERE id = ?1", [&sin_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "SIN not found".to_string()))?;

    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    conn.execute("DELETE FROM sin_cards WHERE id = ?1", [&sin_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}
