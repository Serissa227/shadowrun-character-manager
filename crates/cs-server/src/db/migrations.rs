use rusqlite::Connection;

/// Run all database migrations for the server
pub fn run(conn: &Connection) {
    conn.execute_batch(
        "
        -- 用户表 / Users
        -- role: 'admin' | 'gm' | 'player'
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            display_name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'player',
            is_approved INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        -- 房间表 / Rooms (a game session/campaign)
        CREATE TABLE IF NOT EXISTS rooms (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            gm_id TEXT NOT NULL,
            invite_code TEXT NOT NULL UNIQUE,
            karma_budget INTEGER NOT NULL DEFAULT 800,
            billing_start TEXT NOT NULL DEFAULT '2077-02',
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (gm_id) REFERENCES users(id)
        );

        -- 房间成员 / Room members
        CREATE TABLE IF NOT EXISTS room_members (
            room_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            joined_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (room_id, user_id),
            FOREIGN KEY (room_id) REFERENCES rooms(id),
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        -- 角色卡 / Characters
        CREATE TABLE IF NOT EXISTS characters (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            room_id TEXT,
            name TEXT NOT NULL,
            data TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Draft',
            gm_notes TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (room_id) REFERENCES rooms(id)
        );

        -- Session 快照 / Session snapshots
        CREATE TABLE IF NOT EXISTS snapshots (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            name TEXT NOT NULL,
            data TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (room_id) REFERENCES rooms(id)
        );

        -- 邀请码表 / Invite codes (admin-controlled)
        CREATE TABLE IF NOT EXISTS invite_codes (
            code TEXT PRIMARY KEY,
            created_by TEXT NOT NULL,
            room_id TEXT,
            max_uses INTEGER NOT NULL DEFAULT 1,
            used_count INTEGER NOT NULL DEFAULT 0,
            expires_at TEXT,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (created_by) REFERENCES users(id),
            FOREIGN KEY (room_id) REFERENCES rooms(id)
        );

        -- Karma 奖励记录 / Karma award log
        CREATE TABLE IF NOT EXISTS karma_awards (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            room_id TEXT NOT NULL,
            amount INTEGER NOT NULL,
            reason TEXT NOT NULL,
            awarded_by TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (character_id) REFERENCES characters(id),
            FOREIGN KEY (room_id) REFERENCES rooms(id),
            FOREIGN KEY (awarded_by) REFERENCES users(id)
        );

        -- 新円奖励记录 / Nuyen award log
        CREATE TABLE IF NOT EXISTS nuyen_awards (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            room_id TEXT NOT NULL,
            amount INTEGER NOT NULL,
            reason TEXT NOT NULL,
            awarded_by TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (character_id) REFERENCES characters(id),
            FOREIGN KEY (room_id) REFERENCES rooms(id),
            FOREIGN KEY (awarded_by) REFERENCES users(id)
        );

        -- SIN Cards
        CREATE TABLE IF NOT EXISTS sin_cards (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            name TEXT NOT NULL DEFAULT '',
            rating INTEGER NOT NULL DEFAULT 1,
            sin_type TEXT NOT NULL DEFAULT 'Fake',
            licenses TEXT NOT NULL DEFAULT '[]',
            status TEXT NOT NULL DEFAULT 'Active',
            issuer TEXT NOT NULL DEFAULT '',
            lifestyle TEXT NOT NULL DEFAULT '',
            credit_account_name TEXT NOT NULL DEFAULT '',
            credit_balance INTEGER NOT NULL DEFAULT 0,
            criminal_record TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (character_id) REFERENCES characters(id)
        );

        -- Lifestyle records (monthly deductions)
        CREATE TABLE IF NOT EXISTS lifestyle_records (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            game_month TEXT NOT NULL,
            lifestyle_level TEXT NOT NULL,
            cost INTEGER NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (character_id) REFERENCES characters(id)
        );

        -- Private character journals
        CREATE TABLE IF NOT EXISTS character_journals (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            game_date TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (character_id) REFERENCES characters(id)
        );

        -- Public room journals
        CREATE TABLE IF NOT EXISTS room_journals (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            author_id TEXT NOT NULL,
            author_name TEXT NOT NULL,
            game_date TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (room_id) REFERENCES rooms(id),
            FOREIGN KEY (author_id) REFERENCES users(id)
        );

        -- GM temporary shops
        CREATE TABLE IF NOT EXISTS shops (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            created_by TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (room_id) REFERENCES rooms(id),
            FOREIGN KEY (created_by) REFERENCES users(id)
        );

        -- Items in GM shops
        CREATE TABLE IF NOT EXISTS shop_items (
            id TEXT PRIMARY KEY,
            shop_id TEXT NOT NULL,
            item_name TEXT NOT NULL,
            item_category TEXT NOT NULL DEFAULT '',
            item_cost INTEGER NOT NULL DEFAULT 0,
            item_avail TEXT NOT NULL DEFAULT '',
            item_data TEXT NOT NULL DEFAULT '{}',
            is_custom INTEGER NOT NULL DEFAULT 0,
            quantity INTEGER,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (shop_id) REFERENCES shops(id)
        );

        -- Shop access control
        CREATE TABLE IF NOT EXISTS shop_access (
            shop_id TEXT NOT NULL,
            character_id TEXT NOT NULL,
            PRIMARY KEY (shop_id, character_id),
            FOREIGN KEY (shop_id) REFERENCES shops(id),
            FOREIGN KEY (character_id) REFERENCES characters(id)
        );

        -- Pending changes (approval queue)
        CREATE TABLE IF NOT EXISTS pending_changes (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            change_type TEXT NOT NULL,
            description TEXT NOT NULL,
            old_data TEXT,
            new_data TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Pending',
            submitted_by TEXT NOT NULL,
            reviewed_by TEXT,
            submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
            reviewed_at TEXT,
            FOREIGN KEY (character_id) REFERENCES characters(id),
            FOREIGN KEY (submitted_by) REFERENCES users(id)
        );

        -- Purchase records
        CREATE TABLE IF NOT EXISTS purchases (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            shop_type TEXT NOT NULL DEFAULT 'legal',
            item_name TEXT NOT NULL,
            item_data TEXT NOT NULL DEFAULT '{}',
            cost INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'Pending',
            approved_by TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (character_id) REFERENCES characters(id)
        );

        -- BBS Posts (in-game bulletin board)
        CREATE TABLE IF NOT EXISTS bbs_posts (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            author_id TEXT NOT NULL,
            author_name TEXT NOT NULL DEFAULT '',
            game_date TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL DEFAULT '',
            is_pinned INTEGER NOT NULL DEFAULT 0,
            is_deleted INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (room_id) REFERENCES rooms(id),
            FOREIGN KEY (author_id) REFERENCES users(id)
        );

        -- Character inventory
        CREATE TABLE IF NOT EXISTS inventory_items (
            id TEXT PRIMARY KEY,
            character_id TEXT NOT NULL,
            item_name TEXT NOT NULL,
            item_category TEXT NOT NULL DEFAULT '',
            item_data TEXT NOT NULL DEFAULT '{}',
            source TEXT NOT NULL DEFAULT 'creation',
            source_id TEXT,
            quantity INTEGER NOT NULL DEFAULT 1,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (character_id) REFERENCES characters(id)
        );
        ",
    )
    .expect("Failed to run migrations");

    // Add black_market_level column (may fail if already exists, that's OK)
    conn.execute("ALTER TABLE characters ADD COLUMN black_market_level INTEGER NOT NULL DEFAULT 0", []).ok();

    // Price override table for GM-controlled CPI ranges per month
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS price_overrides (
            id TEXT PRIMARY KEY,
            room_id TEXT NOT NULL,
            game_month TEXT NOT NULL,
            cpi_min REAL NOT NULL DEFAULT 0.95,
            cpi_max REAL NOT NULL DEFAULT 1.15,
            label TEXT NOT NULL DEFAULT '',
            created_by TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            UNIQUE(room_id, game_month),
            FOREIGN KEY (room_id) REFERENCES rooms(id)
        );
        ",
    )
    .expect("Failed to create price_overrides table");
}
