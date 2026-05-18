mod api;
mod auth;
mod db;
mod messages;
mod state;
mod ws;

use axum::{
    body::Body,
    extract::Request,
    http::StatusCode,
    middleware::{self, Next},
    response::Response,
    routing::{delete, get, post, put},
    Router,
};
use std::path::PathBuf;
use tower_http::cors::{Any, CorsLayer};

const MIN_CLIENT_VERSION: &str = "0.2.0";

fn parse_version(s: &str) -> (u32, u32, u32) {
    let parts: Vec<u32> = s.split('.').filter_map(|n| n.parse().ok()).collect();
    (*parts.get(0).unwrap_or(&0), *parts.get(1).unwrap_or(&0), *parts.get(2).unwrap_or(&0))
}

/// Middleware that rejects requests from outdated clients on sensitive endpoints.
/// /api/version and /api/auth/* are excluded so old clients can still discover/login.
async fn version_check(req: Request<Body>, next: Next) -> Result<Response, (StatusCode, String)> {
    let path = req.uri().path();
    if path == "/api/version" || path.starts_with("/api/auth/") || path == "/ws" {
        return Ok(next.run(req).await);
    }

    let client_ver = req.headers()
        .get("x-client-version")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("0.0.0")
        .to_string();

    if parse_version(&client_ver) < parse_version(MIN_CLIENT_VERSION) {
        return Err((
            StatusCode::UPGRADE_REQUIRED,
            format!("客户端版本过低 Client outdated: {} < {}. 请更新客户端 Please update.", client_ver, MIN_CLIENT_VERSION),
        ));
    }
    Ok(next.run(req).await)
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt::init();

    let bind_addr = "0.0.0.0:3000";
    let server_db_path = PathBuf::from("server.db");
    let game_db_path = PathBuf::from("game_data.db");

    if !game_db_path.exists() {
        eprintln!("Warning: game_data.db not found. Run cs-import first.");
    }

    // NOTE: Never delete server.db in production — it contains all player data.
    // Use ALTER TABLE migrations in db/migrations.rs for schema changes.

    let database = db::Database::open(&server_db_path);
    let app_state = state::AppState::new(database, game_db_path);

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    let app = Router::new()
        // Version check (no auth required) — clients below min_version are blocked
        .route("/api/version", get(|| async {
            axum::Json(serde_json::json!({
                "server_version": env!("CARGO_PKG_VERSION"),
                "min_client_version": "0.2.0",
                "latest_client_version": "0.2.0"
            }))
        }))
        // Auth
        .route("/api/auth/register", post(api::auth_api::register))
        .route("/api/auth/login", post(api::auth_api::login))
        // Admin (admin only)
        .route("/api/admin/users", get(api::admin_api::list_users))
        .route("/api/admin/users/{id}/role", put(api::admin_api::set_user_role))
        .route("/api/admin/users/{id}/approve", put(api::admin_api::approve_user))
        .route("/api/admin/invites", get(api::admin_api::list_invites))
        .route("/api/admin/invites", post(api::admin_api::create_invite))
        .route("/api/admin/invites/{code}", delete(api::admin_api::deactivate_invite))
        // Rooms (admin creates, players join)
        .route("/api/rooms", get(api::rooms_api::list_rooms))
        .route("/api/rooms", post(api::rooms_api::create_room))
        .route("/api/rooms/{id}", get(api::rooms_api::get_room))
        .route("/api/rooms/{id}", delete(api::rooms_api::delete_room))
        .route("/api/rooms/join", post(api::rooms_api::join_room))
        // Characters
        .route("/api/characters", post(api::characters_api::create_character))
        .route("/api/characters/{id}", get(api::characters_api::get_character))
        .route("/api/characters/{id}", put(api::characters_api::update_character))
        .route("/api/characters/{id}", delete(api::characters_api::delete_character))
        .route("/api/characters/{id}/status", put(api::characters_api::update_status))
        .route("/api/rooms/{id}/characters", get(api::characters_api::list_room_characters))
        // Karma awards (GM gives karma to characters)
        .route("/api/rooms/{id}/karma", post(api::karma_api::award_karma))
        .route("/api/rooms/{id}/karma", get(api::karma_api::list_karma_awards))
        .route("/api/characters/{id}/karma", get(api::karma_api::character_karma_summary))
        // Nuyen awards (GM gives nuyen to characters)
        .route("/api/rooms/{id}/nuyen", post(api::karma_api::award_nuyen))
        .route("/api/rooms/{id}/nuyen", get(api::karma_api::list_nuyen_awards))
        .route("/api/characters/{id}/nuyen", get(api::karma_api::character_nuyen_summary))
        // SIN cards
        .route("/api/characters/{id}/sins", post(api::sin_api::create_sin))
        .route("/api/characters/{id}/sins", get(api::sin_api::list_sins))
        .route("/api/sins/{id}", put(api::sin_api::update_sin))
        .route("/api/sins/{id}", delete(api::sin_api::delete_sin))
        // Lifestyle & balance
        .route("/api/characters/{id}/date", put(api::lifestyle_api::advance_date))
        .route("/api/characters/{id}/lifestyle", post(api::lifestyle_api::record_lifestyle))
        .route("/api/characters/{id}/lifestyle", get(api::lifestyle_api::list_lifestyle))
        .route("/api/characters/{id}/balance", get(api::lifestyle_api::get_balance))
        // Journals (private)
        .route("/api/characters/{id}/journal", post(api::journal_api::create_journal))
        .route("/api/characters/{id}/journal", get(api::journal_api::list_journal))
        .route("/api/journal/{id}", put(api::journal_api::update_journal))
        .route("/api/journal/{id}", delete(api::journal_api::delete_journal))
        // Journals (room/public)
        .route("/api/rooms/{id}/journal", post(api::journal_api::create_room_journal))
        .route("/api/rooms/{id}/journal", get(api::journal_api::list_room_journal))
        .route("/api/room-journal/{id}", put(api::journal_api::update_room_journal))
        .route("/api/room-journal/{id}", delete(api::journal_api::delete_room_journal))
        // Shops
        .route("/api/rooms/{id}/shops", post(api::shop_api::create_shop))
        .route("/api/rooms/{id}/shops", get(api::shop_api::list_shops))
        .route("/api/shops/{id}", put(api::shop_api::update_shop))
        .route("/api/shops/{id}", delete(api::shop_api::delete_shop))
        .route("/api/shops/{id}/items", get(api::shop_api::list_shop_items).post(api::shop_api::add_shop_item))
        .route("/api/shop-items/{id}", delete(api::shop_api::delete_shop_item))
        .route("/api/shops/{id}/access", post(api::shop_api::grant_access))
        .route("/api/shops/{id}/access/{char_id}", delete(api::shop_api::revoke_access))
        // Black market
        .route("/api/characters/{id}/market-level", put(api::shop_api::set_market_level))
        .route("/api/characters/{id}/market-level", get(api::shop_api::get_market_level))
        // Purchases
        .route("/api/characters/{id}/purchases", post(api::shop_api::create_purchase))
        .route("/api/characters/{id}/purchases", get(api::shop_api::list_purchases))
        .route("/api/purchases/{id}/approve", put(api::shop_api::approve_purchase))
        .route("/api/purchases/{id}/reject", put(api::shop_api::reject_purchase))
        // Inventory
        .route("/api/characters/{id}/inventory", get(api::shop_api::list_inventory))
        .route("/api/characters/{id}/inventory", post(api::shop_api::add_inventory))
        .route("/api/inventory/{id}", delete(api::shop_api::delete_inventory))
        // Price fluctuation
        .route("/api/rooms/{id}/priced-items", get(api::shop_api::list_priced_items))
        .route("/api/rooms/{id}/cpi", get(api::shop_api::get_room_cpi))
        .route("/api/rooms/{id}/price-overrides", post(api::shop_api::create_price_override).get(api::shop_api::list_price_overrides))
        .route("/api/price-overrides/{id}", delete(api::shop_api::delete_price_override))
        // Approval queue
        .route("/api/characters/{id}/submit-change", post(api::approval_api::submit_change))
        .route("/api/characters/{id}/pending", get(api::approval_api::list_character_pending))
        .route("/api/rooms/{id}/pending", get(api::approval_api::list_room_pending))
        .route("/api/pending/{id}/approve", put(api::approval_api::approve_change))
        .route("/api/pending/{id}/reject", put(api::approval_api::reject_change))
        .route("/api/pending/{id}", delete(api::approval_api::withdraw_change))
        // Snapshots
        .route("/api/rooms/{id}/snapshots", post(api::snapshots_api::create_snapshot))
        .route("/api/rooms/{id}/snapshots", get(api::snapshots_api::list_snapshots))
        .route("/api/snapshots/{id}", get(api::snapshots_api::get_snapshot))
        // Game data
        .route("/api/data/weapons", get(api::data_api::list_weapons))
        .route("/api/data/armor", get(api::data_api::list_armor))
        .route("/api/data/cyberware", get(api::data_api::list_cyberware))
        .route("/api/data/bioware", get(api::data_api::list_bioware))
        .route("/api/data/spells", get(api::data_api::list_spells))
        .route("/api/data/powers", get(api::data_api::list_adept_powers))
        .route("/api/data/adept_powers", get(api::data_api::list_adept_powers))
        .route("/api/data/complexforms", get(api::data_api::list_complex_forms))
        .route("/api/data/complex_forms", get(api::data_api::list_complex_forms))
        .route("/api/data/qualities", get(api::data_api::list_qualities))
        .route("/api/data/traditions", get(api::data_api::list_traditions))
        .route("/api/data/vehicles", get(api::data_api::list_vehicles))
        .route("/api/data/gear", get(api::data_api::list_gear))
        .route("/api/data/skills", get(api::data_api::list_skills))
        .route("/api/data/metatypes", get(api::data_api::list_metatypes))
        .route("/api/data/{table}/categories", get(api::data_api::list_categories))
        .route("/api/admin/data/{table}/{id}", put(api::data_api::update_game_item).delete(api::data_api::delete_game_item))
        .route("/api/admin/data/{table}", post(api::data_api::create_game_item))
        // WebSocket
        .route("/ws", get(ws::ws_handler))
        .layer(middleware::from_fn(version_check))
        .layer(cors)
        .with_state(app_state);

    println!("=== Shadowrun Toolkit Server ===");
    println!("http://{}", bind_addr);
    println!("First registered user becomes admin.");

    let listener = tokio::net::TcpListener::bind(bind_addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
