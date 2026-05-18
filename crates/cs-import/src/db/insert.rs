use rusqlite::Connection;
use std::collections::HashMap;

use cs_core::types::metatype::MetatypeData;

use crate::parsers::skills::SkillRow;

/// Insert metatypes into DB (including metavariants as separate rows with parent_id)
pub fn insert_metatypes(conn: &Connection, metatypes: &[MetatypeData]) {
    let mut stmt = conn
        .prepare(
            "INSERT OR REPLACE INTO metatypes (
                id, name, karma, category,
                bod_min, bod_max, bod_aug, agi_min, agi_max, agi_aug,
                rea_min, rea_max, rea_aug, str_min, str_max, str_aug,
                wil_min, wil_max, wil_aug, log_min, log_max, log_aug,
                int_min, int_max, int_aug, cha_min, cha_max, cha_aug,
                edg_min, edg_max, edg_aug, mag_min, mag_max, mag_aug,
                res_min, res_max, res_aug,
                parent_id, source, page
            ) VALUES (
                ?1, ?2, ?3, ?4,
                ?5, ?6, ?7, ?8, ?9, ?10,
                ?11, ?12, ?13, ?14, ?15, ?16,
                ?17, ?18, ?19, ?20, ?21, ?22,
                ?23, ?24, ?25, ?26, ?27, ?28,
                ?29, ?30, ?31, ?32, ?33, ?34,
                ?35, ?36, ?37,
                ?38, ?39, ?40
            )",
        )
        .expect("Failed to prepare metatypes insert");

    for mt in metatypes {
        let cat = format!("{:?}", mt.category);
        stmt.execute(rusqlite::params![
            mt.id.to_string(),
            mt.name,
            mt.karma,
            cat,
            mt.body.min, mt.body.max, mt.body.aug,
            mt.agility.min, mt.agility.max, mt.agility.aug,
            mt.reaction.min, mt.reaction.max, mt.reaction.aug,
            mt.strength.min, mt.strength.max, mt.strength.aug,
            mt.willpower.min, mt.willpower.max, mt.willpower.aug,
            mt.logic.min, mt.logic.max, mt.logic.aug,
            mt.intuition.min, mt.intuition.max, mt.intuition.aug,
            mt.charisma.min, mt.charisma.max, mt.charisma.aug,
            mt.edge.min, mt.edge.max, mt.edge.aug,
            mt.magic.min, mt.magic.max, mt.magic.aug,
            mt.resonance.min, mt.resonance.max, mt.resonance.aug,
            rusqlite::types::Null, // parent_id = NULL for base types
            mt.source,
            mt.page,
        ])
        .unwrap_or_else(|e| panic!("Failed to insert metatype {}: {}", mt.name, e));

        // Insert metavariants
        for mv in &mt.metavariants {
            let mv_cat = "Metavariant";
            stmt.execute(rusqlite::params![
                mv.id.to_string(),
                mv.name,
                mv.karma,
                mv_cat,
                mv.body.min, mv.body.max, mv.body.aug,
                mv.agility.min, mv.agility.max, mv.agility.aug,
                mv.reaction.min, mv.reaction.max, mv.reaction.aug,
                mv.strength.min, mv.strength.max, mv.strength.aug,
                mv.willpower.min, mv.willpower.max, mv.willpower.aug,
                mv.logic.min, mv.logic.max, mv.logic.aug,
                mv.intuition.min, mv.intuition.max, mv.intuition.aug,
                mv.charisma.min, mv.charisma.max, mv.charisma.aug,
                mv.edge.min, mv.edge.max, mv.edge.aug,
                mv.magic.min, mv.magic.max, mv.magic.aug,
                mv.resonance.min, mv.resonance.max, mv.resonance.aug,
                mt.id.to_string(), // parent_id
                mv.source,
                mv.page,
            ])
            .unwrap_or_else(|e| panic!("Failed to insert metavariant {}: {}", mv.name, e));
        }
    }
}

/// Insert skills into DB
pub fn insert_skills(conn: &Connection, skills: &[SkillRow]) {
    let mut stmt = conn
        .prepare(
            "INSERT OR REPLACE INTO skills (id, name, attribute, category, can_default, skill_group, source, page)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        )
        .expect("Failed to prepare skills insert");

    let mut spec_stmt = conn
        .prepare("INSERT INTO skill_specializations (skill_id, name) VALUES (?1, ?2)")
        .expect("Failed to prepare spec insert");

    for skill in skills {
        stmt.execute(rusqlite::params![
            skill.id,
            skill.name,
            skill.attribute,
            skill.category,
            skill.can_default as i32,
            skill.skill_group,
            skill.source,
            skill.page,
        ])
        .unwrap_or_else(|e| panic!("Failed to insert skill {}: {}", skill.name, e));

        for spec in &skill.specializations {
            spec_stmt
                .execute(rusqlite::params![skill.id, spec])
                .unwrap_or_else(|e| {
                    panic!(
                        "Failed to insert spec {} for skill {}: {}",
                        spec, skill.name, e
                    )
                });
        }
    }
}

/// Insert flat items from HashMap into a table with known columns
pub fn insert_flat_items(
    conn: &Connection,
    table: &str,
    columns: &[&str],
    items: &[HashMap<String, String>],
) {
    if items.is_empty() {
        return;
    }

    let placeholders: Vec<String> = (1..=columns.len()).map(|i| format!("?{}", i)).collect();
    let sql = format!(
        "INSERT OR REPLACE INTO {} ({}) VALUES ({})",
        table,
        columns.join(", "),
        placeholders.join(", ")
    );

    let mut stmt = conn.prepare(&sql).expect("Failed to prepare flat insert");

    for item in items {
        let values: Vec<String> = columns
            .iter()
            .map(|col| {
                // Map XML field names to DB column names
                let xml_key = match *col {
                    "spell_type" => "type",
                    "weapon_type" => "type",
                    "armor_value" => "armor",
                    "ess" => "ess",
                    "has_levels" => "levels",
                    "level_limit" => "limit",
                    "points" => "points",
                    "fade" => "fv",
                    "spirit_combat" => "spiritcombat",
                    "spirit_detection" => "spiritdetection",
                    "spirit_health" => "spirithealth",
                    "spirit_illusion" => "spiritillusion",
                    "spirit_manipulation" => "spiritmanipulation",
                    other => other,
                };
                item.get(xml_key).cloned().unwrap_or_default()
            })
            .collect();

        let params: Vec<&dyn rusqlite::types::ToSql> = values
            .iter()
            .map(|v| v as &dyn rusqlite::types::ToSql)
            .collect();

        stmt.execute(params.as_slice()).unwrap_or_else(|e| {
            panic!(
                "Failed to insert into {}: {} (item: {:?})",
                table,
                e,
                item.get("name").unwrap_or(&"?".to_string())
            );
        });
    }
}
