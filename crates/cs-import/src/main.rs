mod db;
mod parsers;

use clap::Parser;
use rusqlite::Connection;
use std::path::{Path, PathBuf};

#[derive(Parser)]
#[command(name = "cs-import", about = "Import Chummer5a XML data into SQLite")]
struct Args {
    /// Path to the XML data directory
    #[arg(long, default_value = "./data")]
    data_dir: PathBuf,

    /// Output SQLite database path
    #[arg(long, default_value = "./game_data.db")]
    output: PathBuf,

    /// Print verbose output
    #[arg(long, short)]
    verbose: bool,
}

fn main() {
    let args = Args::parse();
    let data_dir = &args.data_dir;

    println!("=== cs-import: Chummer XML → SQLite ===");
    println!("Data dir: {}", data_dir.display());
    println!("Output:   {}", args.output.display());
    println!();

    // Remove existing DB
    if args.output.exists() {
        std::fs::remove_file(&args.output).expect("Failed to remove existing DB");
    }

    let conn = Connection::open(&args.output).expect("Failed to open SQLite DB");
    conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;")
        .ok();

    // Create schema
    db::schema::create_tables(&conn);
    println!("[OK] Database schema created");

    // === Parse and import each data file ===

    // 1. Metatypes
    import_metatypes(&conn, data_dir, args.verbose);

    // 2. Skills
    import_skills(&conn, data_dir, args.verbose);

    // 3. Spells
    import_flat(&conn, data_dir, "spells.xml", "spells", "spell", "spells",
        &["id", "name", "category", "spell_type", "range", "damage", "descriptor", "duration", "drain", "source", "page"],
        args.verbose);

    // 4. Qualities
    import_flat(&conn, data_dir, "qualities.xml", "qualities", "quality", "qualities",
        &["id", "name", "karma", "category", "source", "page"],
        args.verbose);

    // 5. Weapons
    import_flat(&conn, data_dir, "weapons.xml", "weapons", "weapon", "weapons",
        &["id", "name", "category", "weapon_type", "accuracy", "reach", "damage", "ap", "mode", "rc", "ammo", "avail", "cost", "conceal", "source", "page"],
        args.verbose);

    // 6. Armor
    import_flat(&conn, data_dir, "armor.xml", "armors", "armor", "armor",
        &["id", "name", "category", "armor_value", "capacity", "avail", "cost", "source", "page"],
        args.verbose);

    // 7. Cyberware
    import_flat(&conn, data_dir, "cyberware.xml", "cyberwares", "cyberware", "cyberware",
        &["id", "name", "category", "ess", "capacity", "avail", "cost", "source", "page"],
        args.verbose);

    // 8. Bioware
    import_flat(&conn, data_dir, "bioware.xml", "biowares", "bioware", "bioware",
        &["id", "name", "category", "ess", "capacity", "avail", "cost", "source", "page"],
        args.verbose);

    // 9. Adept Powers
    import_flat(&conn, data_dir, "powers.xml", "powers", "power", "adept_powers",
        &["id", "name", "points", "has_levels", "level_limit", "action", "source", "page"],
        args.verbose);

    // 10. Complex Forms
    import_flat(&conn, data_dir, "complexforms.xml", "complexforms", "complexform", "complex_forms",
        &["id", "name", "target", "duration", "fade", "source", "page"],
        args.verbose);

    // 11. Traditions
    import_flat(&conn, data_dir, "traditions.xml", "traditions", "tradition", "traditions",
        &["id", "name", "drain", "spirit_combat", "spirit_detection", "spirit_health", "spirit_illusion", "spirit_manipulation", "source", "page"],
        args.verbose);

    // 12. Vehicles
    import_flat(&conn, data_dir, "vehicles.xml", "vehicles", "vehicle", "vehicles",
        &["id", "name", "category", "handling", "speed", "accel", "body", "armor", "pilot", "sensor", "avail", "cost", "source", "page"],
        args.verbose);

    // 13. Gear
    import_flat(&conn, data_dir, "gear.xml", "gears", "gear", "gear",
        &["id", "name", "category", "avail", "cost", "source", "page"],
        args.verbose);

    println!();
    println!("=== Import complete! ===");
    print_stats(&conn);
}

fn import_metatypes(conn: &Connection, data_dir: &Path, verbose: bool) {
    let path = data_dir.join("metatypes.xml");
    if !path.exists() {
        eprintln!("[SKIP] metatypes.xml not found");
        return;
    }
    let metatypes = parsers::metatypes::parse(&path);
    let variant_count: usize = metatypes.iter().map(|m| m.metavariants.len()).sum();
    db::insert::insert_metatypes(conn, &metatypes);
    println!(
        "[OK] metatypes: {} base + {} variants",
        metatypes.len(),
        variant_count
    );
    if verbose {
        for mt in &metatypes {
            println!("     {} (karma={}, variants={})", mt.name, mt.karma, mt.metavariants.len());
        }
    }
}

fn import_skills(conn: &Connection, data_dir: &Path, verbose: bool) {
    let path = data_dir.join("skills.xml");
    if !path.exists() {
        eprintln!("[SKIP] skills.xml not found");
        return;
    }
    let skills = parsers::skills::parse(&path);
    let spec_count: usize = skills.iter().map(|s| s.specializations.len()).sum();
    db::insert::insert_skills(conn, &skills);
    println!(
        "[OK] skills: {} skills + {} specializations",
        skills.len(),
        spec_count
    );
    if verbose {
        for s in &skills {
            println!("     {} [{}] group={:?}", s.name, s.attribute, s.skill_group);
        }
    }
}

fn import_flat(
    conn: &Connection,
    data_dir: &Path,
    filename: &str,
    container_tag: &str,
    item_tag: &str,
    table_name: &str,
    columns: &[&str],
    verbose: bool,
) {
    let path = data_dir.join(filename);
    if !path.exists() {
        eprintln!("[SKIP] {} not found", filename);
        return;
    }
    let items = parsers::flat_parser::parse_flat_items(&path, container_tag, item_tag);
    db::insert::insert_flat_items(conn, table_name, columns, &items);
    println!("[OK] {}: {} items", table_name, items.len());
    if verbose && !items.is_empty() {
        // Show first 3 items
        for item in items.iter().take(3) {
            println!(
                "     {} ({})",
                item.get("name").unwrap_or(&"?".to_string()),
                item.get("category").unwrap_or(&"?".to_string())
            );
        }
        if items.len() > 3 {
            println!("     ... and {} more", items.len() - 3);
        }
    }
}

fn print_stats(conn: &Connection) {
    let tables = [
        "metatypes",
        "skills",
        "skill_specializations",
        "spells",
        "qualities",
        "weapons",
        "armor",
        "cyberware",
        "bioware",
        "adept_powers",
        "complex_forms",
        "traditions",
        "vehicles",
        "gear",
    ];

    println!("\n--- Database Statistics ---");
    for table in &tables {
        let count: i64 = conn
            .query_row(&format!("SELECT COUNT(*) FROM {}", table), [], |row| {
                row.get(0)
            })
            .unwrap_or(0);
        println!("  {:25} {:>6} rows", table, count);
    }
}
