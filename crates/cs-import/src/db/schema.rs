use rusqlite::Connection;

/// Create all tables for game reference data
pub fn create_tables(conn: &Connection) {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS metatypes (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            karma INTEGER NOT NULL,
            category TEXT NOT NULL,
            bod_min INTEGER, bod_max INTEGER, bod_aug INTEGER,
            agi_min INTEGER, agi_max INTEGER, agi_aug INTEGER,
            rea_min INTEGER, rea_max INTEGER, rea_aug INTEGER,
            str_min INTEGER, str_max INTEGER, str_aug INTEGER,
            wil_min INTEGER, wil_max INTEGER, wil_aug INTEGER,
            log_min INTEGER, log_max INTEGER, log_aug INTEGER,
            int_min INTEGER, int_max INTEGER, int_aug INTEGER,
            cha_min INTEGER, cha_max INTEGER, cha_aug INTEGER,
            edg_min INTEGER, edg_max INTEGER, edg_aug INTEGER,
            mag_min INTEGER, mag_max INTEGER, mag_aug INTEGER,
            res_min INTEGER, res_max INTEGER, res_aug INTEGER,
            parent_id TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS skills (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            attribute TEXT NOT NULL,
            category TEXT NOT NULL,
            can_default INTEGER NOT NULL DEFAULT 0,
            skill_group TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS skill_specializations (
            skill_id TEXT NOT NULL,
            name TEXT NOT NULL,
            FOREIGN KEY (skill_id) REFERENCES skills(id)
        );

        CREATE TABLE IF NOT EXISTS spells (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            spell_type TEXT,
            range TEXT,
            damage TEXT,
            descriptor TEXT,
            duration TEXT,
            drain TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS qualities (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            karma INTEGER NOT NULL,
            category TEXT NOT NULL,
            chargen_only INTEGER NOT NULL DEFAULT 0,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS weapons (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            weapon_type TEXT,
            accuracy TEXT,
            reach INTEGER DEFAULT 0,
            damage TEXT,
            ap TEXT,
            mode TEXT,
            rc TEXT,
            ammo TEXT,
            avail TEXT,
            cost TEXT,
            conceal TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS armor (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            armor_value INTEGER NOT NULL DEFAULT 0,
            capacity TEXT,
            avail TEXT,
            cost TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS cyberware (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            ess TEXT,
            capacity TEXT,
            avail TEXT,
            cost TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS bioware (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            ess TEXT,
            capacity TEXT,
            avail TEXT,
            cost TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS adept_powers (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            points REAL,
            has_levels INTEGER NOT NULL DEFAULT 0,
            level_limit INTEGER NOT NULL DEFAULT 1,
            action TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS complex_forms (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            target TEXT,
            duration TEXT,
            fade TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS traditions (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            drain TEXT,
            spirit_combat TEXT,
            spirit_detection TEXT,
            spirit_health TEXT,
            spirit_illusion TEXT,
            spirit_manipulation TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS vehicles (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            handling TEXT,
            speed TEXT,
            accel TEXT,
            body INTEGER,
            armor INTEGER,
            pilot INTEGER,
            sensor INTEGER,
            avail TEXT,
            cost TEXT,
            source TEXT,
            page TEXT
        );

        CREATE TABLE IF NOT EXISTS gear (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            avail TEXT,
            cost TEXT,
            source TEXT,
            page TEXT
        );
        ",
    )
    .expect("Failed to create tables");
}
