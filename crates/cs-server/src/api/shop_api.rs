use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use super::extractors::AuthUser;
use super::pricing;
use crate::state::AppState;

// ═══════════════════════════════════════
// GM Shops
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct CreateShopRequest {
    pub name: String,
    pub description: Option<String>,
}

#[derive(Deserialize)]
pub struct UpdateShopRequest {
    pub name: Option<String>,
    pub description: Option<String>,
    pub is_active: Option<bool>,
}

#[derive(Serialize)]
pub struct Shop {
    pub id: String,
    pub room_id: String,
    pub name: String,
    pub description: String,
    pub created_by: String,
    pub is_active: bool,
    pub created_at: String,
}

/// POST /api/rooms/:id/shops - create a shop (GM/Admin)
pub async fn create_shop(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(room_id): Path<String>,
    Json(req): Json<CreateShopRequest>,
) -> Result<(StatusCode, Json<Shop>), (StatusCode, String)> {
    let conn = state.db.conn();

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can create shops".to_string()));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let description = req.description.unwrap_or_default();

    conn.execute(
        "INSERT INTO shops (id, room_id, name, description, created_by, is_active, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        rusqlite::params![id, room_id, req.name, description, claims.sub, 1, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(Shop {
        id,
        room_id,
        name: req.name,
        description,
        created_by: claims.sub,
        is_active: true,
        created_at: now,
    })))
}

/// GET /api/rooms/:id/shops - list shops in a room
pub async fn list_shops(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<Shop>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, room_id, name, description, created_by, is_active, created_at
             FROM shops WHERE room_id = ?1 ORDER BY created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let shops = stmt
        .query_map([&room_id], |row| {
            let is_active_int: i32 = row.get(5)?;
            Ok(Shop {
                id: row.get(0)?,
                room_id: row.get(1)?,
                name: row.get(2)?,
                description: row.get(3)?,
                created_by: row.get(4)?,
                is_active: is_active_int != 0,
                created_at: row.get(6)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(shops))
}

/// PUT /api/shops/:id - update a shop
pub async fn update_shop(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(shop_id): Path<String>,
    Json(req): Json<UpdateShopRequest>,
) -> Result<Json<Shop>, (StatusCode, String)> {
    let conn = state.db.conn();

    let (room_id, old_name, old_desc, created_by, old_active_int, created_at): (String, String, String, String, i32, String) = conn
        .query_row(
            "SELECT room_id, name, description, created_by, is_active, created_at FROM shops WHERE id = ?1",
            [&shop_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?, row.get(5)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Shop not found".to_string()))?;

    // Verify GM of the room or admin
    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can update shops".to_string()));
    }

    let name = req.name.unwrap_or(old_name);
    let description = req.description.unwrap_or(old_desc);
    let is_active = req.is_active.unwrap_or(old_active_int != 0);
    let is_active_int: i32 = if is_active { 1 } else { 0 };

    conn.execute(
        "UPDATE shops SET name = ?1, description = ?2, is_active = ?3 WHERE id = ?4",
        rusqlite::params![name, description, is_active_int, shop_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(Shop {
        id: shop_id,
        room_id,
        name,
        description,
        created_by,
        is_active,
        created_at,
    }))
}

/// DELETE /api/shops/:id - delete a shop
pub async fn delete_shop(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(shop_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let room_id: String = conn
        .query_row("SELECT room_id FROM shops WHERE id = ?1", [&shop_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Shop not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can delete shops".to_string()));
    }

    // Delete related data first
    conn.execute("DELETE FROM shop_access WHERE shop_id = ?1", [&shop_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    conn.execute("DELETE FROM shop_items WHERE shop_id = ?1", [&shop_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    conn.execute("DELETE FROM shops WHERE id = ?1", [&shop_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

// ═══════════════════════════════════════
// Shop Items
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct AddShopItemRequest {
    pub item_name: String,
    pub item_category: Option<String>,
    pub item_cost: Option<i64>,
    pub item_avail: Option<String>,
    pub item_data: Option<serde_json::Value>,
    pub is_custom: Option<bool>,
    pub quantity: Option<i32>,
}

#[derive(Serialize)]
pub struct ShopItem {
    pub id: String,
    pub shop_id: String,
    pub item_name: String,
    pub item_category: String,
    pub item_cost: i64,
    pub item_avail: String,
    pub item_data: serde_json::Value,
    pub is_custom: bool,
    pub quantity: Option<i32>,
    pub created_at: String,
}

/// GET /api/shops/:id/items - list items in a shop
pub async fn list_shop_items(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(shop_id): Path<String>,
) -> Result<Json<Vec<ShopItem>>, (StatusCode, String)> {
    let conn = state.db.conn();

    let mut stmt = conn
        .prepare("SELECT id, shop_id, item_name, item_category, item_cost, item_avail, item_data, is_custom, quantity, created_at FROM shop_items WHERE shop_id = ?1 ORDER BY created_at DESC")
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let items: Vec<ShopItem> = stmt
        .query_map([&shop_id], |row| {
            let data_str: String = row.get(6)?;
            let data = serde_json::from_str(&data_str).unwrap_or_else(|_| serde_json::json!({}));
            Ok(ShopItem {
                id: row.get(0)?,
                shop_id: row.get(1)?,
                item_name: row.get(2)?,
                item_category: row.get(3)?,
                item_cost: row.get(4)?,
                item_avail: row.get(5)?,
                item_data: data,
                is_custom: row.get::<_, i32>(7)? != 0,
                quantity: row.get(8)?,
                created_at: row.get(9)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(items))
}

/// POST /api/shops/:id/items - add item to shop
pub async fn add_shop_item(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(shop_id): Path<String>,
    Json(req): Json<AddShopItemRequest>,
) -> Result<(StatusCode, Json<ShopItem>), (StatusCode, String)> {
    let conn = state.db.conn();

    let room_id: String = conn
        .query_row("SELECT room_id FROM shops WHERE id = ?1", [&shop_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Shop not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can add shop items".to_string()));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let item_category = req.item_category.unwrap_or_default();
    let item_cost = req.item_cost.unwrap_or(0);
    let item_avail = req.item_avail.unwrap_or_default();
    let item_data = req.item_data.unwrap_or_else(|| serde_json::json!({}));
    let item_data_str = serde_json::to_string(&item_data).unwrap_or_else(|_| "{}".to_string());
    let is_custom = req.is_custom.unwrap_or(false);
    let is_custom_int: i32 = if is_custom { 1 } else { 0 };

    conn.execute(
        "INSERT INTO shop_items (id, shop_id, item_name, item_category, item_cost, item_avail, item_data, is_custom, quantity, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        rusqlite::params![id, shop_id, req.item_name, item_category, item_cost, item_avail, item_data_str, is_custom_int, req.quantity, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(ShopItem {
        id,
        shop_id,
        item_name: req.item_name,
        item_category,
        item_cost,
        item_avail,
        item_data,
        is_custom,
        quantity: req.quantity,
        created_at: now,
    })))
}

/// DELETE /api/shop-items/:id - remove item from shop
pub async fn delete_shop_item(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(item_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let shop_id: String = conn
        .query_row("SELECT shop_id FROM shop_items WHERE id = ?1", [&item_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Shop item not found".to_string()))?;

    let room_id: String = conn
        .query_row("SELECT room_id FROM shops WHERE id = ?1", [&shop_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Shop not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can remove shop items".to_string()));
    }

    conn.execute("DELETE FROM shop_items WHERE id = ?1", [&item_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

// ═══════════════════════════════════════
// Shop Access Control
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct GrantAccessRequest {
    pub character_id: String,
}

/// POST /api/shops/:id/access - grant character access to shop
pub async fn grant_access(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(shop_id): Path<String>,
    Json(req): Json<GrantAccessRequest>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let room_id: String = conn
        .query_row("SELECT room_id FROM shops WHERE id = ?1", [&shop_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Shop not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can grant shop access".to_string()));
    }

    conn.execute(
        "INSERT OR IGNORE INTO shop_access (shop_id, character_id) VALUES (?1, ?2)",
        rusqlite::params![shop_id, req.character_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::CREATED)
}

/// DELETE /api/shops/:id/access/:char_id - revoke character access
pub async fn revoke_access(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path((shop_id, char_id)): Path<(String, String)>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let room_id: String = conn
        .query_row("SELECT room_id FROM shops WHERE id = ?1", [&shop_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Shop not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can revoke shop access".to_string()));
    }

    conn.execute(
        "DELETE FROM shop_access WHERE shop_id = ?1 AND character_id = ?2",
        rusqlite::params![shop_id, char_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}

// ═══════════════════════════════════════
// Black Market Level
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct SetMarketLevelRequest {
    pub level: i32,
}

/// PUT /api/characters/:id/market-level - set black market level (GM only)
pub async fn set_market_level(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<SetMarketLevelRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    if !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can set market level".to_string()));
    }

    if req.level < 0 || req.level > 10 {
        return Err((StatusCode::BAD_REQUEST, "Level must be 0-10".to_string()));
    }

    let conn = state.db.conn();

    // Verify character exists
    conn.query_row("SELECT id FROM characters WHERE id = ?1", [&char_id], |row| row.get::<_, String>(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    conn.execute(
        "UPDATE characters SET black_market_level = ?1 WHERE id = ?2",
        rusqlite::params![req.level, char_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(Json(serde_json::json!({
        "character_id": char_id,
        "black_market_level": req.level,
    })))
}

/// GET /api/characters/:id/market-level - get black market level
pub async fn get_market_level(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let conn = state.db.conn();

    let level: i32 = conn
        .query_row("SELECT black_market_level FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    Ok(Json(serde_json::json!({
        "character_id": char_id,
        "black_market_level": level,
    })))
}

// ═══════════════════════════════════════
// Purchases
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct CreatePurchaseRequest {
    pub item_name: String,
    pub item_data: Option<serde_json::Value>,
    pub cost: i64,
    pub shop_type: Option<String>,
}

#[derive(Serialize)]
pub struct Purchase {
    pub id: String,
    pub character_id: String,
    pub shop_type: String,
    pub item_name: String,
    pub item_data: serde_json::Value,
    pub cost: i64,
    pub status: String,
    pub approved_by: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

/// POST /api/characters/:id/purchases - create a pending purchase
pub async fn create_purchase(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<CreatePurchaseRequest>,
) -> Result<(StatusCode, Json<Purchase>), (StatusCode, String)> {
    let conn = state.db.conn();

    let owner: String = conn
        .query_row("SELECT user_id FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    if owner != claims.sub && !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "No permission".to_string()));
    }

    // Check character has enough nuyen (same formula as approve_purchase)
    let char_data_str: String = conn
        .query_row("SELECT data FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .unwrap_or_else(|_| "{}".to_string());

    let char_data: serde_json::Value =
        serde_json::from_str(&char_data_str).unwrap_or_else(|_| serde_json::json!({}));

    let creation_total = char_data.get("nuyen_total").and_then(|v| v.as_i64()).unwrap_or(0);
    let creation_spent = char_data.get("nuyen_spent").and_then(|v| v.as_i64()).unwrap_or(0);
    let carry_in = std::cmp::min(5000, creation_total - creation_spent);

    let nuyen_awarded: i64 = conn
        .query_row("SELECT COALESCE(SUM(amount),0) FROM nuyen_awards WHERE character_id = ?1", [&char_id], |row| row.get(0))
        .unwrap_or(0);

    let shop_spent: i64 = conn
        .query_row("SELECT COALESCE(SUM(cost),0) FROM purchases WHERE character_id = ?1 AND status = 'Approved'", [&char_id], |row| row.get(0))
        .unwrap_or(0);

    let balance = carry_in + nuyen_awarded - shop_spent;

    if balance < req.cost {
        return Err((StatusCode::BAD_REQUEST, format!(
            "余额不足 Insufficient funds (balance: {}, cost: {})", balance, req.cost
        )));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let shop_type = req.shop_type.unwrap_or_else(|| "legal".to_string());
    let item_data = req.item_data.unwrap_or_else(|| serde_json::json!({}));
    let item_data_str = serde_json::to_string(&item_data).unwrap_or_else(|_| "{}".to_string());

    conn.execute(
        "INSERT INTO purchases (id, character_id, shop_type, item_name, item_data, cost, status, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        rusqlite::params![id, char_id, shop_type, req.item_name, item_data_str, req.cost, "Pending", now, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(Purchase {
        id,
        character_id: char_id,
        shop_type,
        item_name: req.item_name,
        item_data,
        cost: req.cost,
        status: "Pending".to_string(),
        approved_by: None,
        created_at: now.clone(),
        updated_at: now,
    })))
}

/// GET /api/characters/:id/purchases - list purchases for a character
pub async fn list_purchases(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<Vec<Purchase>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, character_id, shop_type, item_name, item_data, cost, status, approved_by, created_at, updated_at
             FROM purchases WHERE character_id = ?1 ORDER BY created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let purchases = stmt
        .query_map([&char_id], |row| {
            let item_data_str: String = row.get(4)?;
            let item_data: serde_json::Value =
                serde_json::from_str(&item_data_str).unwrap_or_else(|_| serde_json::json!({}));
            Ok(Purchase {
                id: row.get(0)?,
                character_id: row.get(1)?,
                shop_type: row.get(2)?,
                item_name: row.get(3)?,
                item_data,
                cost: row.get(5)?,
                status: row.get(6)?,
                approved_by: row.get(7)?,
                created_at: row.get(8)?,
                updated_at: row.get(9)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(purchases))
}

/// PUT /api/purchases/:id/approve - approve a purchase (GM only, moves item to inventory)
pub async fn approve_purchase(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(purchase_id): Path<String>,
) -> Result<Json<Purchase>, (StatusCode, String)> {
    if !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can approve purchases".to_string()));
    }

    let conn = state.db.conn();

    let (char_id, shop_type, item_name, item_data_str, cost, status): (String, String, String, String, i64, String) = conn
        .query_row(
            "SELECT character_id, shop_type, item_name, item_data, cost, status FROM purchases WHERE id = ?1",
            [&purchase_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?, row.get(5)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Purchase not found".to_string()))?;

    if status != "Pending" {
        return Err((StatusCode::BAD_REQUEST, format!("Purchase is already {}", status)));
    }

    // Check character has enough nuyen
    // Balance = min(5000, creation_remaining) + sum(nuyen_awards) - sum(approved shop purchases)
    let char_data_str: String = conn
        .query_row("SELECT data FROM characters WHERE id = ?1", [&char_id], |row| row.get(0))
        .unwrap_or_else(|_| "{}".to_string());

    let char_data: serde_json::Value =
        serde_json::from_str(&char_data_str).unwrap_or_else(|_| serde_json::json!({}));

    let creation_total = char_data.get("nuyen_total").and_then(|v| v.as_i64()).unwrap_or(0);
    let creation_spent = char_data.get("nuyen_spent").and_then(|v| v.as_i64()).unwrap_or(0);
    let carry_in = std::cmp::min(5000, creation_total - creation_spent);

    let nuyen_awarded: i64 = conn
        .query_row("SELECT COALESCE(SUM(amount),0) FROM nuyen_awards WHERE character_id = ?1", [&char_id], |row| row.get(0))
        .unwrap_or(0);

    let shop_spent: i64 = conn
        .query_row("SELECT COALESCE(SUM(cost),0) FROM purchases WHERE character_id = ?1 AND status = 'Approved'", [&char_id], |row| row.get(0))
        .unwrap_or(0);

    let balance = carry_in + nuyen_awarded - shop_spent;

    if balance < cost {
        return Err((StatusCode::BAD_REQUEST, format!(
            "余额不足 Insufficient funds (balance: {}, cost: {})", balance, cost
        )));
    }

    let now = chrono::Utc::now().to_rfc3339();
    let inventory_id = uuid::Uuid::new_v4().to_string();

    // Insert into inventory
    conn.execute(
        "INSERT INTO inventory_items (id, character_id, item_name, item_category, item_data, source, source_id, quantity, notes, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        rusqlite::params![inventory_id, char_id, item_name, "", item_data_str, "purchase", purchase_id, 1, "", now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    // No need to update character nuyen_spent — balance is computed from
    // carry_in + nuyen_awards - approved purchases dynamically

    // Update purchase status
    conn.execute(
        "UPDATE purchases SET status = 'Approved', approved_by = ?1, updated_at = ?2 WHERE id = ?3",
        rusqlite::params![claims.sub, now, purchase_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let item_data: serde_json::Value =
        serde_json::from_str(&item_data_str).unwrap_or_else(|_| serde_json::json!({}));

    Ok(Json(Purchase {
        id: purchase_id,
        character_id: char_id,
        shop_type,
        item_name,
        item_data,
        cost,
        status: "Approved".to_string(),
        approved_by: Some(claims.sub),
        created_at: now.clone(),
        updated_at: now,
    }))
}

/// PUT /api/purchases/:id/reject - reject a purchase
pub async fn reject_purchase(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(purchase_id): Path<String>,
) -> Result<Json<Purchase>, (StatusCode, String)> {
    if !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can reject purchases".to_string()));
    }

    let conn = state.db.conn();

    let (char_id, shop_type, item_name, item_data_str, cost, status): (String, String, String, String, i64, String) = conn
        .query_row(
            "SELECT character_id, shop_type, item_name, item_data, cost, status FROM purchases WHERE id = ?1",
            [&purchase_id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?, row.get(5)?)),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Purchase not found".to_string()))?;

    if status != "Pending" {
        return Err((StatusCode::BAD_REQUEST, format!("Purchase is already {}", status)));
    }

    let now = chrono::Utc::now().to_rfc3339();

    conn.execute(
        "UPDATE purchases SET status = 'Rejected', approved_by = ?1, updated_at = ?2 WHERE id = ?3",
        rusqlite::params![claims.sub, now, purchase_id],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let item_data: serde_json::Value =
        serde_json::from_str(&item_data_str).unwrap_or_else(|_| serde_json::json!({}));

    Ok(Json(Purchase {
        id: purchase_id,
        character_id: char_id,
        shop_type,
        item_name,
        item_data,
        cost,
        status: "Rejected".to_string(),
        approved_by: Some(claims.sub),
        created_at: now.clone(),
        updated_at: now,
    }))
}

// ═══════════════════════════════════════
// Inventory
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct AddInventoryRequest {
    pub item_name: String,
    pub item_category: Option<String>,
    pub item_data: Option<serde_json::Value>,
    pub notes: Option<String>,
}

#[derive(Serialize)]
pub struct InventoryItem {
    pub id: String,
    pub character_id: String,
    pub item_name: String,
    pub item_category: String,
    pub item_data: serde_json::Value,
    pub source: String,
    pub source_id: Option<String>,
    pub quantity: i32,
    pub notes: String,
    pub created_at: String,
}

/// GET /api/characters/:id/inventory - list inventory items
pub async fn list_inventory(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(char_id): Path<String>,
) -> Result<Json<Vec<InventoryItem>>, (StatusCode, String)> {
    let conn = state.db.conn();
    let mut stmt = conn
        .prepare(
            "SELECT id, character_id, item_name, item_category, item_data, source, source_id, quantity, notes, created_at
             FROM inventory_items WHERE character_id = ?1 ORDER BY created_at DESC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let items = stmt
        .query_map([&char_id], |row| {
            let item_data_str: String = row.get(4)?;
            let item_data: serde_json::Value =
                serde_json::from_str(&item_data_str).unwrap_or_else(|_| serde_json::json!({}));
            Ok(InventoryItem {
                id: row.get(0)?,
                character_id: row.get(1)?,
                item_name: row.get(2)?,
                item_category: row.get(3)?,
                item_data,
                source: row.get(5)?,
                source_id: row.get(6)?,
                quantity: row.get(7)?,
                notes: row.get(8)?,
                created_at: row.get(9)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(items))
}

/// POST /api/characters/:id/inventory - GM adds item directly to inventory
pub async fn add_inventory(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(char_id): Path<String>,
    Json(req): Json<AddInventoryRequest>,
) -> Result<(StatusCode, Json<InventoryItem>), (StatusCode, String)> {
    if !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can add inventory directly".to_string()));
    }

    let conn = state.db.conn();

    // Verify character exists
    conn.query_row("SELECT id FROM characters WHERE id = ?1", [&char_id], |row| row.get::<_, String>(0))
        .map_err(|_| (StatusCode::NOT_FOUND, "Character not found".to_string()))?;

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let item_category = req.item_category.unwrap_or_default();
    let item_data = req.item_data.unwrap_or_else(|| serde_json::json!({}));
    let item_data_str = serde_json::to_string(&item_data).unwrap_or_else(|_| "{}".to_string());
    let notes = req.notes.unwrap_or_default();

    conn.execute(
        "INSERT INTO inventory_items (id, character_id, item_name, item_category, item_data, source, source_id, quantity, notes, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        rusqlite::params![id, char_id, req.item_name, item_category, item_data_str, "gm_grant", Option::<String>::None, 1, notes, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(InventoryItem {
        id,
        character_id: char_id,
        item_name: req.item_name,
        item_category,
        item_data,
        source: "gm_grant".to_string(),
        source_id: None,
        quantity: 1,
        notes,
        created_at: now,
    })))
}

/// DELETE /api/inventory/:id — GM deletes an inventory item
pub async fn delete_inventory(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(item_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    if !claims.user_role().is_gm_or_above() {
        return Err((StatusCode::FORBIDDEN, "Only GM or admin can delete inventory items".to_string()));
    }

    let conn = state.db.conn();
    let rows = conn.execute("DELETE FROM inventory_items WHERE id = ?1", [&item_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if rows == 0 {
        return Err((StatusCode::NOT_FOUND, "Item not found".to_string()));
    }

    Ok(StatusCode::NO_CONTENT)
}

// ═══════════════════════════════════════
// Price Fluctuation System
// ═══════════════════════════════════════

#[derive(Deserialize)]
pub struct PricedItemsQuery {
    pub table: Option<String>,
    pub shop_type: Option<String>,
    pub character_id: Option<String>,
    pub q: Option<String>,
    pub category: Option<String>,
    pub limit: Option<u32>,
    pub offset: Option<u32>,
}

#[derive(Deserialize)]
pub struct CpiQuery {
    pub game_month: Option<String>,
}

#[derive(Deserialize)]
pub struct CreatePriceOverrideRequest {
    pub game_month: String,
    pub cpi_min: f64,
    pub cpi_max: f64,
    pub label: Option<String>,
}

#[derive(Serialize)]
pub struct PriceOverride {
    pub id: String,
    pub room_id: String,
    pub game_month: String,
    pub cpi_min: f64,
    pub cpi_max: f64,
    pub label: String,
    pub created_by: String,
    pub created_at: String,
}

/// Helper: get the game_month from a character's current_date (stored in character data JSON).
/// Returns YYYY-MM format, falling back to "2077-02".
fn get_character_game_month(conn: &rusqlite::Connection, char_id: &str) -> String {
    let data_str: String = conn
        .query_row("SELECT data FROM characters WHERE id = ?1", [char_id], |row| row.get(0))
        .unwrap_or_else(|_| "{}".to_string());

    if let Ok(data) = serde_json::from_str::<serde_json::Value>(&data_str) {
        if let Some(cd) = data.get("current_date").and_then(|v| v.as_str()) {
            // current_date is YYYY-MM-DD, extract YYYY-MM
            if cd.len() >= 7 {
                return cd[..7].to_string();
            }
        }
    }
    "2077-02".to_string()
}

/// Helper: get the room's billing_start (YYYY-MM format)
fn get_billing_start(conn: &rusqlite::Connection, room_id: &str) -> String {
    conn.query_row(
        "SELECT billing_start FROM rooms WHERE id = ?1",
        [room_id],
        |row| row.get::<_, String>(0),
    )
    .unwrap_or_else(|_| "2077-02".to_string())
}

/// Helper: get price override for a room+month if one exists
fn get_price_override_range(
    conn: &rusqlite::Connection,
    room_id: &str,
    game_month: &str,
) -> (Option<(f64, f64)>, bool, String) {
    match conn.query_row(
        "SELECT cpi_min, cpi_max, label FROM price_overrides WHERE room_id = ?1 AND game_month = ?2",
        rusqlite::params![room_id, game_month],
        |row| {
            let min: f64 = row.get(0)?;
            let max: f64 = row.get(1)?;
            let label: String = row.get(2)?;
            Ok((min, max, label))
        },
    ) {
        Ok((min, max, label)) => (Some((min, max)), true, label),
        Err(_) => (None, false, String::new()),
    }
}

/// Allowed tables for priced items query (prevent SQL injection)
const PRICED_ITEM_TABLES: &[&str] = &[
    "weapons", "armor", "cyberware", "bioware", "gear", "vehicles",
];

/// GET /api/rooms/{id}/priced-items?table=weapons&shop_type=legal&character_id=xxx&q=&category=
pub async fn list_priced_items(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
    Query(query): Query<PricedItemsQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let table = query.table.as_deref().unwrap_or("weapons");
    let shop_type = query.shop_type.as_deref().unwrap_or("legal");
    let char_id = query.character_id.as_deref().unwrap_or("");

    // Validate table name
    if !PRICED_ITEM_TABLES.contains(&table) {
        return Err((StatusCode::BAD_REQUEST, format!("Invalid table: {}", table)));
    }

    let conn = state.db.conn();

    // Determine game month
    let game_month = if !char_id.is_empty() {
        get_character_game_month(&conn, char_id)
    } else {
        "2077-02".to_string()
    };

    let billing_start = get_billing_start(&conn, &room_id);

    // If game_month is before billing_start, CPI = 1.0
    let cpi = if game_month < billing_start {
        1.0
    } else {
        let (override_range, _, _) = get_price_override_range(&conn, &room_id, &game_month);
        pricing::compute_cpi(&room_id, &game_month, override_range)
    };

    // Get black market level if needed
    let market_level: i32 = if shop_type == "blackmarket" && !char_id.is_empty() {
        conn.query_row(
            "SELECT black_market_level FROM characters WHERE id = ?1",
            [char_id],
            |row| row.get(0),
        )
        .unwrap_or(0)
    } else {
        0
    };

    // Query game data
    let game_conn = Connection::open_with_flags(
        &state.game_db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, format!("Game DB error: {}", e)))?;

    let limit = query.limit.unwrap_or(500).min(5000);
    let offset = query.offset.unwrap_or(0);

    // Build WHERE clause
    let mut conditions = Vec::new();
    let mut params: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    let mut param_idx = 1;

    // Search filter
    if let Some(ref q) = query.q {
        if !q.is_empty() {
            conditions.push(format!("name LIKE ?{}", param_idx));
            params.push(Box::new(format!("%{}%", q)));
            param_idx += 1;
        }
    }

    // Category filter
    if let Some(ref cat) = query.category {
        if !cat.is_empty() {
            conditions.push(format!("category = ?{}", param_idx));
            params.push(Box::new(cat.clone()));
            param_idx += 1;
        }
    }

    // Exclude zero-cost and empty-name
    conditions.push("name IS NOT NULL AND name != ''".to_string());
    conditions.push("(CAST(REPLACE(REPLACE(cost, ',', ''), ' ', '') AS INTEGER) > 0 OR cost IS NULL)".to_string());

    // Shop type filtering
    match shop_type {
        "legal" => {
            // Legal: exclude R/F items and avail > 12
            conditions.push("avail NOT LIKE '%F%'".to_string());
            conditions.push("avail NOT LIKE '%R%'".to_string());
            conditions.push(
                "(CAST(REPLACE(REPLACE(REPLACE(avail, 'F', ''), 'R', ''), '+', '') AS INTEGER) <= 12 OR avail IS NULL OR avail = '' OR avail = '0')"
                    .to_string(),
            );
        }
        "blackmarket" => {
            // Black market: items that are R/F or avail > 4, but within market level
            // Tiered access: level 1=6, level 2=8, ... level 9=24, level 10=unlimited
            let max_avail = if market_level >= 10 { 999 } else { 4 + market_level * 2 };
            // Must be restricted/forbidden OR high avail
            conditions.push(format!(
                "(avail LIKE '%F%' OR avail LIKE '%R%' OR CAST(REPLACE(REPLACE(REPLACE(avail, 'F', ''), 'R', ''), '+', '') AS INTEGER) > 4)"
            ));
            // But avail number must be within market level range
            conditions.push(format!(
                "(CAST(REPLACE(REPLACE(REPLACE(avail, 'F', ''), 'R', ''), '+', '') AS INTEGER) <= ?{})",
                param_idx
            ));
            params.push(Box::new(max_avail));
            param_idx += 1;
        }
        _ => {}
    }
    let _ = param_idx; // suppress unused warning

    let where_clause = if conditions.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conditions.join(" AND "))
    };

    // Count
    let count_sql = format!("SELECT COUNT(*) FROM {} {}", table, where_clause);
    let total: u64 = game_conn
        .query_row(
            &count_sql,
            rusqlite::params_from_iter(params.iter().map(|p| p.as_ref())),
            |row| row.get(0),
        )
        .unwrap_or(0);

    // Query items
    let select_sql = format!(
        "SELECT * FROM {} {} ORDER BY name LIMIT {} OFFSET {}",
        table, where_clause, limit, offset
    );

    let mut stmt = game_conn.prepare(&select_sql).map_err(|e| {
        (StatusCode::INTERNAL_SERVER_ERROR, format!("Query error: {}", e))
    })?;

    let column_names: Vec<String> = stmt.column_names().iter().map(|s| s.to_string()).collect();

    let raw_items: Vec<serde_json::Value> = stmt
        .query_map(
            rusqlite::params_from_iter(params.iter().map(|p| p.as_ref())),
            |row| {
                let mut map = serde_json::Map::new();
                for (i, name) in column_names.iter().enumerate() {
                    let val = row.get_ref(i).ok();
                    let json_val = match val {
                        Some(rusqlite::types::ValueRef::Integer(n)) => {
                            serde_json::Value::String(n.to_string())
                        }
                        Some(rusqlite::types::ValueRef::Real(f)) => {
                            serde_json::Value::String(f.to_string())
                        }
                        Some(rusqlite::types::ValueRef::Text(t)) => {
                            serde_json::Value::String(String::from_utf8_lossy(t).to_string())
                        }
                        _ => serde_json::Value::String(String::new()),
                    };
                    map.insert(name.clone(), json_val);
                }
                Ok(serde_json::Value::Object(map))
            },
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    // Enrich items with pricing data
    let enriched_items: Vec<serde_json::Value> = raw_items
        .into_iter()
        .map(|item| {
            let mut obj = item.as_object().cloned().unwrap_or_default();
            let name = obj
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let cost_str = obj
                .get("cost")
                .and_then(|v| v.as_str())
                .unwrap_or("0")
                .replace(',', "")
                .replace(' ', "");
            let base_price: i64 = cost_str.parse().unwrap_or(0);

            let item_fluct =
                pricing::compute_item_fluctuation(&name, base_price, &game_month, &room_id, shop_type);
            let final_price = pricing::compute_final_price(base_price, cpi, item_fluct);
            let fluctuation_pct = ((cpi * (1.0 + item_fluct) - 1.0) * 100.0).round();

            obj.insert(
                "base_price".to_string(),
                serde_json::Value::Number(serde_json::Number::from(base_price)),
            );
            obj.insert(
                "final_price".to_string(),
                serde_json::Value::Number(serde_json::Number::from(final_price)),
            );
            obj.insert(
                "cpi".to_string(),
                serde_json::Value::String(format!("{:.4}", cpi)),
            );
            obj.insert(
                "fluctuation_pct".to_string(),
                serde_json::Value::String(format!("{:.1}", fluctuation_pct)),
            );

            serde_json::Value::Object(obj)
        })
        .collect();

    Ok(Json(serde_json::json!({
        "items": enriched_items,
        "total": total,
        "cpi": (cpi * 10000.0).round() / 10000.0,
        "game_month": game_month,
    })))
}

/// GET /api/rooms/{id}/cpi?game_month=2077-03
pub async fn get_room_cpi(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
    Query(query): Query<CpiQuery>,
) -> Result<Json<serde_json::Value>, (StatusCode, String)> {
    let conn = state.db.conn();

    let game_month = query.game_month.unwrap_or_else(|| "2077-02".to_string());
    let billing_start = get_billing_start(&conn, &room_id);

    if game_month < billing_start {
        return Ok(Json(serde_json::json!({
            "cpi": 1.0,
            "is_override": false,
            "label": "",
            "game_month": game_month,
        })));
    }

    let (override_range, is_override, label) =
        get_price_override_range(&conn, &room_id, &game_month);
    let cpi = pricing::compute_cpi(&room_id, &game_month, override_range);

    Ok(Json(serde_json::json!({
        "cpi": (cpi * 10000.0).round() / 10000.0,
        "is_override": is_override,
        "label": label,
        "game_month": game_month,
    })))
}

/// POST /api/rooms/{id}/price-overrides
pub async fn create_price_override(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(room_id): Path<String>,
    Json(req): Json<CreatePriceOverrideRequest>,
) -> Result<(StatusCode, Json<PriceOverride>), (StatusCode, String)> {
    // Only GM or admin
    let conn = state.db.conn();

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| {
            row.get(0)
        })
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((
            StatusCode::FORBIDDEN,
            "Only GM or admin can set price overrides".to_string(),
        ));
    }

    // Validate ranges
    if req.cpi_min < 0.0 || req.cpi_max > 5.0 || req.cpi_min > req.cpi_max {
        return Err((
            StatusCode::BAD_REQUEST,
            "Invalid CPI range".to_string(),
        ));
    }

    let id = uuid::Uuid::new_v4().to_string();
    let now = chrono::Utc::now().to_rfc3339();
    let label = req.label.unwrap_or_default();

    // Use INSERT OR REPLACE to handle UNIQUE constraint
    conn.execute(
        "INSERT OR REPLACE INTO price_overrides (id, room_id, game_month, cpi_min, cpi_max, label, created_by, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        rusqlite::params![id, room_id, req.game_month, req.cpi_min, req.cpi_max, label, claims.sub, now],
    )
    .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((
        StatusCode::CREATED,
        Json(PriceOverride {
            id,
            room_id,
            game_month: req.game_month,
            cpi_min: req.cpi_min,
            cpi_max: req.cpi_max,
            label,
            created_by: claims.sub,
            created_at: now,
        }),
    ))
}

/// GET /api/rooms/{id}/price-overrides
pub async fn list_price_overrides(
    State(state): State<Arc<AppState>>,
    AuthUser(_claims): AuthUser,
    Path(room_id): Path<String>,
) -> Result<Json<Vec<PriceOverride>>, (StatusCode, String)> {
    let conn = state.db.conn();

    let mut stmt = conn
        .prepare(
            "SELECT id, room_id, game_month, cpi_min, cpi_max, label, created_by, created_at
             FROM price_overrides WHERE room_id = ?1 ORDER BY game_month ASC",
        )
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    let overrides = stmt
        .query_map([&room_id], |row| {
            Ok(PriceOverride {
                id: row.get(0)?,
                room_id: row.get(1)?,
                game_month: row.get(2)?,
                cpi_min: row.get(3)?,
                cpi_max: row.get(4)?,
                label: row.get(5)?,
                created_by: row.get(6)?,
                created_at: row.get(7)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(Json(overrides))
}

/// DELETE /api/price-overrides/{id}
pub async fn delete_price_override(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(override_id): Path<String>,
) -> Result<StatusCode, (StatusCode, String)> {
    let conn = state.db.conn();

    let room_id: String = conn
        .query_row(
            "SELECT room_id FROM price_overrides WHERE id = ?1",
            [&override_id],
            |row| row.get(0),
        )
        .map_err(|_| (StatusCode::NOT_FOUND, "Price override not found".to_string()))?;

    let gm_id: String = conn
        .query_row("SELECT gm_id FROM rooms WHERE id = ?1", [&room_id], |row| {
            row.get(0)
        })
        .map_err(|_| (StatusCode::NOT_FOUND, "Room not found".to_string()))?;

    if gm_id != claims.sub && !claims.user_role().is_admin() {
        return Err((
            StatusCode::FORBIDDEN,
            "Only GM or admin can delete price overrides".to_string(),
        ));
    }

    conn.execute("DELETE FROM price_overrides WHERE id = ?1", [&override_id])
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok(StatusCode::NO_CONTENT)
}
