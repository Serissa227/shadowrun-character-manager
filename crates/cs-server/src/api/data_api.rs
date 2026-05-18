use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

use super::extractors::AuthUser;
use crate::state::AppState;

#[derive(Deserialize)]
pub struct SearchQuery {
    pub q: Option<String>,
    pub category: Option<String>,
    /// Comma-separated list of categories (OR logic, e.g. "Commlinks,Commlink Accessories")
    pub categories: Option<String>,
    pub limit: Option<u32>,
    pub offset: Option<u32>,
    /// Comma-separated list of categories to exclude
    pub exclude_categories: Option<String>,
    /// When true, applies character-creation restrictions
    pub creation_mode: Option<bool>,
}

#[derive(Serialize)]
pub struct DataListResponse {
    pub items: Vec<serde_json::Value>,
    pub total: u64,
}

#[derive(Serialize)]
pub struct CategoriesResponse {
    pub categories: Vec<CategoryInfo>,
}

#[derive(Serialize)]
pub struct CategoryInfo {
    pub name: String,
    pub count: u64,
}

/// Categories forbidden during character creation (weapons)
const CREATION_FORBIDDEN_WEAPON_CATEGORIES: &[&str] = &[
    "Quality",
    "Bio-Weapon",
    "Improvised Weapons",
    "Underbarrel Weapons",
    "Cyberweapon",
    "Assault Cannons",
    "Missile Launchers",
    "Grenade Launchers",
];

/// Gear categories forbidden during character creation
const CREATION_FORBIDDEN_GEAR_CATEGORIES: &[&str] = &[
    "Custom Cyberdeck Attributes",
    "Cyberdeck Modules",
    "Cyberterminals",
    "Drug Grades",
    "Custom",
];

/// Open the game data DB (read-only) and run a query
fn query_game_db(
    state: &Arc<AppState>,
    table: &str,
    query: &SearchQuery,
) -> Result<DataListResponse, (StatusCode, String)> {
    let conn = Connection::open_with_flags(
        &state.game_db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("游戏数据库无法打开: {}", e),
        )
    })?;

    let limit = query.limit.unwrap_or(2000).min(50000);
    let offset = query.offset.unwrap_or(0);
    let creation_mode = query.creation_mode.unwrap_or(false);

    // Build WHERE clause
    let mut conditions = Vec::new();
    let mut params: Vec<Box<dyn rusqlite::types::ToSql>> = Vec::new();
    let mut param_idx = 1;

    if let Some(ref q) = query.q {
        conditions.push(format!("name LIKE ?{}", param_idx));
        params.push(Box::new(format!("%{}%", q)));
        param_idx += 1;
    }

    if let Some(ref cat) = query.category {
        conditions.push(format!("category = ?{}", param_idx));
        params.push(Box::new(cat.clone()));
        param_idx += 1;
    }

    // Multiple categories (OR logic): categories=Commlinks,Commlink Accessories
    if let Some(ref cats_str) = query.categories {
        let cats: Vec<&str> = cats_str.split(',').map(|s| s.trim()).filter(|s| !s.is_empty()).collect();
        if !cats.is_empty() {
            let placeholders: Vec<String> = cats.iter().enumerate().map(|(i, _)| format!("?{}", param_idx + i)).collect();
            conditions.push(format!("category IN ({})", placeholders.join(",")));
            for cat in &cats {
                params.push(Box::new(cat.to_string()));
                param_idx += 1;
            }
        }
    }

    // Exclude specific categories
    if let Some(ref excl) = query.exclude_categories {
        let cats: Vec<&str> = excl.split(',').map(|s| s.trim()).filter(|s| !s.is_empty()).collect();
        for cat in &cats {
            conditions.push(format!("category != ?{}", param_idx));
            params.push(Box::new(cat.to_string()));
            param_idx += 1;
        }
    }

    // Creation mode restrictions
    if creation_mode {
        // Exclude zero-cost items
        conditions.push("(CAST(REPLACE(REPLACE(cost, ',', ''), '¥', '') AS INTEGER) > 0 OR cost IS NULL)".to_string());

        // Exclude 2050 legacy items
        conditions.push("name NOT LIKE '%(2050)%'".to_string());

        // Check if table has avail column — weapons, armor, cyberware, bioware, gear, vehicles do
        let has_avail = matches!(table, "weapons" | "armor" | "cyberware" | "bioware" | "gear" | "vehicles");
        if has_avail {
            // Exclude Forbidden (F) and Restricted (R) items
            conditions.push("avail NOT LIKE '%F%'".to_string());
            conditions.push("avail NOT LIKE '%R%'".to_string());
            // Exclude avail > 12
            conditions.push("(CAST(REPLACE(REPLACE(REPLACE(avail, 'F', ''), 'R', ''), '+', '') AS INTEGER) <= 12 OR avail IS NULL OR avail = '' OR avail = '0')".to_string());
        }

        // Table-specific forbidden categories
        if table == "weapons" {
            for cat in CREATION_FORBIDDEN_WEAPON_CATEGORIES {
                conditions.push(format!("category != ?{}", param_idx));
                params.push(Box::new(cat.to_string()));
                param_idx += 1;
            }
        }
        if table == "gear" {
            for cat in CREATION_FORBIDDEN_GEAR_CATEGORIES {
                conditions.push(format!("category != ?{}", param_idx));
                params.push(Box::new(cat.to_string()));
                param_idx += 1;
            }
        }

        // Exclude empty names
        conditions.push("name IS NOT NULL AND name != ''".to_string());
    }

    let where_clause = if conditions.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conditions.join(" AND "))
    };

    // Count total
    let count_sql = format!("SELECT COUNT(*) FROM {} {}", table, where_clause);
    let total: u64 = conn
        .query_row(
            &count_sql,
            rusqlite::params_from_iter(params.iter().map(|p| p.as_ref())),
            |row| row.get(0),
        )
        .unwrap_or(0);

    // Query with pagination
    let select_sql = format!(
        "SELECT * FROM {} {} ORDER BY name LIMIT {} OFFSET {}",
        table, where_clause, limit, offset
    );

    let mut stmt = conn.prepare(&select_sql).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("查询失败: {}", e),
        )
    })?;

    let column_names: Vec<String> = stmt.column_names().iter().map(|s| s.to_string()).collect();

    let items: Vec<serde_json::Value> = stmt
        .query_map(
            rusqlite::params_from_iter(params.iter().map(|p| p.as_ref())),
            |row| {
                let mut map = serde_json::Map::new();
                for (i, name) in column_names.iter().enumerate() {
                    let val = row.get_ref(i).ok();
                    let json_val = match val {
                        Some(rusqlite::types::ValueRef::Integer(n)) => serde_json::Value::String(n.to_string()),
                        Some(rusqlite::types::ValueRef::Real(f)) => serde_json::Value::String(f.to_string()),
                        Some(rusqlite::types::ValueRef::Text(t)) => serde_json::Value::String(String::from_utf8_lossy(t).to_string()),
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

    Ok(DataListResponse { items, total })
}

/// Get distinct categories for a given table
fn query_categories(
    state: &Arc<AppState>,
    table: &str,
) -> Result<CategoriesResponse, (StatusCode, String)> {
    let conn = Connection::open_with_flags(
        &state.game_db_path,
        rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
    )
    .map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("游戏数据库无法打开: {}", e),
        )
    })?;

    let sql = format!(
        "SELECT category, COUNT(*) as cnt FROM {} WHERE category IS NOT NULL AND category != '' GROUP BY category ORDER BY cnt DESC",
        table
    );

    let mut stmt = conn.prepare(&sql).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            format!("查询失败: {}", e),
        )
    })?;

    let categories: Vec<CategoryInfo> = stmt
        .query_map([], |row| {
            Ok(CategoryInfo {
                name: row.get(0)?,
                count: row.get(1)?,
            })
        })
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?
        .filter_map(|r| r.ok())
        .collect();

    Ok(CategoriesResponse { categories })
}

macro_rules! data_endpoint {
    ($fn_name:ident, $table:expr) => {
        pub async fn $fn_name(
            State(state): State<Arc<AppState>>,
            Query(query): Query<SearchQuery>,
        ) -> Result<Json<DataListResponse>, (StatusCode, String)> {
            query_game_db(&state, $table, &query).map(Json)
        }
    };
}

data_endpoint!(list_weapons, "weapons");
data_endpoint!(list_armor, "armor");
data_endpoint!(list_cyberware, "cyberware");
data_endpoint!(list_bioware, "bioware");
data_endpoint!(list_spells, "spells");
data_endpoint!(list_adept_powers, "adept_powers");
data_endpoint!(list_complex_forms, "complex_forms");
data_endpoint!(list_qualities, "qualities");
data_endpoint!(list_traditions, "traditions");
data_endpoint!(list_vehicles, "vehicles");
data_endpoint!(list_gear, "gear");
data_endpoint!(list_skills, "skills");
data_endpoint!(list_metatypes, "metatypes");

/// GET /api/data/:table/categories — list distinct categories with counts
pub async fn list_categories(
    State(state): State<Arc<AppState>>,
    Path(table): Path<String>,
) -> Result<Json<CategoriesResponse>, (StatusCode, String)> {
    // Whitelist allowed tables to prevent SQL injection
    let allowed = [
        "weapons", "armor", "cyberware", "bioware", "gear", "vehicles",
        "spells", "qualities", "adept_powers", "complex_forms", "skills", "metatypes", "traditions",
    ];
    if !allowed.contains(&table.as_str()) {
        return Err((StatusCode::BAD_REQUEST, format!("Unknown table: {}", table)));
    }
    // Some tables don't have a 'category' column — return empty
    let no_category_tables = ["adept_powers", "complex_forms", "traditions", "metatypes"];
    if no_category_tables.contains(&table.as_str()) {
        return Ok(Json(CategoriesResponse { categories: vec![] }));
    }
    query_categories(&state, &table).map(Json)
}

// ═══════════════════════════════════════
// Admin CRUD for game_data.db
// ═══════════════════════════════════════

const EDITABLE_TABLES: &[&str] = &[
    "weapons", "armor", "cyberware", "bioware", "gear", "vehicles",
    "spells", "qualities", "adept_powers", "complex_forms", "skills", "metatypes", "traditions",
];

/// PUT /api/data/:table/:id — update a game data item (admin only)
pub async fn update_game_item(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path((table, item_id)): Path<(String, String)>,
    Json(fields): Json<std::collections::HashMap<String, serde_json::Value>>,
) -> Result<StatusCode, (StatusCode, String)> {
    if !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "仅管理员可修改游戏数据".into()));
    }
    if !EDITABLE_TABLES.contains(&table.as_str()) {
        return Err((StatusCode::BAD_REQUEST, format!("不可编辑的表: {}", table)));
    }
    if fields.is_empty() {
        return Err((StatusCode::BAD_REQUEST, "没有要更新的字段".into()));
    }

    let conn = Connection::open(&state.game_db_path)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    let mut set_parts = Vec::new();
    let mut values: Vec<String> = Vec::new();
    for (key, val) in &fields {
        // Whitelist safe column name chars
        if !key.chars().all(|c| c.is_alphanumeric() || c == '_') {
            return Err((StatusCode::BAD_REQUEST, format!("非法列名: {}", key)));
        }
        set_parts.push(format!("{} = ?{}", key, values.len() + 1));
        values.push(match val {
            serde_json::Value::String(s) => s.clone(),
            serde_json::Value::Number(n) => n.to_string(),
            serde_json::Value::Null => String::new(),
            other => other.to_string(),
        });
    }
    values.push(item_id);
    let sql = format!("UPDATE {} SET {} WHERE id = ?{}", table, set_parts.join(", "), values.len());

    let mut stmt = conn.prepare(&sql).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    let params: Vec<&dyn rusqlite::types::ToSql> = values.iter().map(|v| v as &dyn rusqlite::types::ToSql).collect();
    let rows = stmt.execute(params.as_slice()).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if rows == 0 {
        return Err((StatusCode::NOT_FOUND, "未找到该条目".into()));
    }
    Ok(StatusCode::NO_CONTENT)
}

/// DELETE /api/data/:table/:id — delete a game data item (admin only)
pub async fn delete_game_item(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path((table, item_id)): Path<(String, String)>,
) -> Result<StatusCode, (StatusCode, String)> {
    if !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "仅管理员可删除游戏数据".into()));
    }
    if !EDITABLE_TABLES.contains(&table.as_str()) {
        return Err((StatusCode::BAD_REQUEST, format!("不可删除的表: {}", table)));
    }

    let conn = Connection::open(&state.game_db_path)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    let sql = format!("DELETE FROM {} WHERE id = ?1", table);
    let rows = conn.execute(&sql, [&item_id]).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    if rows == 0 {
        return Err((StatusCode::NOT_FOUND, "未找到该条目".into()));
    }
    Ok(StatusCode::NO_CONTENT)
}

/// POST /api/data/:table — create a new game data item (admin only)
pub async fn create_game_item(
    State(state): State<Arc<AppState>>,
    AuthUser(claims): AuthUser,
    Path(table): Path<String>,
    Json(fields): Json<std::collections::HashMap<String, serde_json::Value>>,
) -> Result<(StatusCode, Json<serde_json::Value>), (StatusCode, String)> {
    if !claims.user_role().is_admin() {
        return Err((StatusCode::FORBIDDEN, "仅管理员可添加游戏数据".into()));
    }
    if !EDITABLE_TABLES.contains(&table.as_str()) {
        return Err((StatusCode::BAD_REQUEST, format!("不可添加的表: {}", table)));
    }

    let conn = Connection::open(&state.game_db_path)
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    let id = uuid::Uuid::new_v4().to_string();

    let mut cols = vec!["id".to_string()];
    let mut placeholders = vec!["?1".to_string()];
    let mut values: Vec<String> = vec![id.clone()];

    for (key, val) in &fields {
        if !key.chars().all(|c| c.is_alphanumeric() || c == '_') {
            return Err((StatusCode::BAD_REQUEST, format!("非法列名: {}", key)));
        }
        cols.push(key.clone());
        placeholders.push(format!("?{}", values.len() + 1));
        values.push(match val {
            serde_json::Value::String(s) => s.clone(),
            serde_json::Value::Number(n) => n.to_string(),
            serde_json::Value::Null => String::new(),
            other => other.to_string(),
        });
    }

    let sql = format!("INSERT INTO {} ({}) VALUES ({})", table, cols.join(", "), placeholders.join(", "));
    let mut stmt = conn.prepare(&sql).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    let params: Vec<&dyn rusqlite::types::ToSql> = values.iter().map(|v| v as &dyn rusqlite::types::ToSql).collect();
    stmt.execute(params.as_slice()).map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;

    Ok((StatusCode::CREATED, Json(serde_json::json!({ "id": id }))))
}
