use cs_core::karma::calculator::KarmaCalculator;
use cs_core::rules;
use cs_core::types::attributes::{Attributes, Essence, SpecialAttributes};
use cs_core::types::character::{Character, CharacterStatus};
use cs_core::types::contact::Contact;
use cs_core::types::gear::CharacterCyberware;
use cs_core::types::magic::{
    AwakenedType, CharacterAdeptPower, ComplexForm, Spell, SpellCategory, SpellType, Tradition,
    TraditionSpirits,
};
use cs_core::types::metatype::CharacterMetatype;
use cs_core::types::quality::{CharacterQuality, QualityCategory};
use cs_core::types::skill::CharacterSkill;

/// 构建一个合法的人类街头武士 / Build a valid human street samurai
fn build_valid_human_samurai() -> Character {
    let mut c = Character::new_human("Shadow Runner");
    c.alias = "Ghost".to_string();

    // 属性: BOD=5, AGI=5, REA=4, STR=4, WIL=3, LOG=3, INT=4, CHA=2
    // From human min=1: BOD costs 70, AGI 70, REA 45, STR 45, WIL 25, LOG 25, INT 45, CHA 10
    // Total attrs: 335
    c.attributes = Attributes {
        body: 5,
        agility: 5,
        reaction: 4,
        strength: 4,
        willpower: 3,
        logic: 3,
        intuition: 4,
        charisma: 2,
    };

    // Edge: 2→3 = 15 (human min edge = 2)
    c.special_attributes = SpecialAttributes {
        edge: 3,
        magic: None,
        resonance: None,
    };

    // 技能: Pistols 6 (42), Sneaking 4 (20), Perception 4 (20), Dodge 3 (12), Etiquette 2 (6)
    // + 1 spec (7) = 107
    c.skills = vec![
        CharacterSkill {
            skill_id: uuid::Uuid::new_v4(),
            name: "Pistols".to_string(),
            level: 6,
            specialization: Some("Semi-Automatics".to_string()),
        },
        CharacterSkill {
            skill_id: uuid::Uuid::new_v4(),
            name: "Sneaking".to_string(),
            level: 4,
            specialization: None,
        },
        CharacterSkill {
            skill_id: uuid::Uuid::new_v4(),
            name: "Perception".to_string(),
            level: 4,
            specialization: None,
        },
        CharacterSkill {
            skill_id: uuid::Uuid::new_v4(),
            name: "Gymnastics".to_string(),
            level: 3,
            specialization: None,
        },
        CharacterSkill {
            skill_id: uuid::Uuid::new_v4(),
            name: "Etiquette".to_string(),
            level: 2,
            specialization: None,
        },
    ];

    // 优势: Ambidextrous (4), Toughness (9) = 13
    c.qualities = vec![
        CharacterQuality {
            quality_id: uuid::Uuid::new_v4(),
            name: "Ambidextrous".to_string(),
            karma_cost: 4,
            category: QualityCategory::Positive,
            notes: None,
        },
        CharacterQuality {
            quality_id: uuid::Uuid::new_v4(),
            name: "Toughness".to_string(),
            karma_cost: 9,
            category: QualityCategory::Positive,
            notes: None,
        },
        // 劣势: SINner (-5), Allergy Mild (-10) = -15
        CharacterQuality {
            quality_id: uuid::Uuid::new_v4(),
            name: "SINner (National)".to_string(),
            karma_cost: -5,
            category: QualityCategory::Negative,
            notes: None,
        },
        CharacterQuality {
            quality_id: uuid::Uuid::new_v4(),
            name: "Allergy (Mild, Sunlight)".to_string(),
            karma_cost: -10,
            category: QualityCategory::Negative,
            notes: None,
        },
    ];

    // 人脉: Fixer (L3+C3=6), Street Doc (L2+C2=4) = 10
    c.contacts = vec![
        Contact {
            name: "Ah Ming".to_string(),
            loyalty: 3,
            connection: 3,
            description: "Local fixer".to_string(),
        },
        Contact {
            name: "Dr. Wei".to_string(),
            loyalty: 2,
            connection: 2,
            description: "Street doc".to_string(),
        },
    ];

    // 义体: Wired Reflexes R1 (essence 2.0)
    c.cyberware = vec![CharacterCyberware {
        item_id: uuid::Uuid::new_v4(),
        name: "Wired Reflexes R1".to_string(),
        grade: "Standard".to_string(),
        essence_cost: 2.0,
        nuyen_cost: 39000,
    }];

    // 装备兑换: 计算剩余并填入
    // Total so far: metatype(0) + attrs(335) + edge(15) + awakened(0) + skills(107) + spells(0)
    //   + qualities(13-15=-2 -> net positive = 0 since total_spent does saturating_sub)
    // Let me recalculate:
    // positive_q = 13, negative_q = 15
    // gross = 0+335+15+0+107+0+0+0+13+10+nuyen_karma
    // total = 480+nuyen_karma - 15 = 465 + nuyen_karma
    // If nuyen_karma = 235: total = 700, remaining = 100
    // Let's set nuyen_from_karma to make a nice total around 780
    c.nuyen_from_karma = 220; // 220 karma -> 440,000 yen
    c.nuyen_total = 440000;
    c.nuyen_spent = 439000; // spent most, leaving 1000 yen

    c.recalculate_derived();
    c
}

#[test]
fn test_valid_human_samurai_passes_validation() {
    let c = build_valid_human_samurai();
    let errors = rules::validate(&c);

    // Filter only actual errors (not warnings)
    let real_errors: Vec<_> = errors
        .iter()
        .filter(|e| {
            matches!(
                e.severity,
                cs_core::rules::error::ValidationSeverity::Error
            )
        })
        .collect();

    if !real_errors.is_empty() {
        for e in &real_errors {
            eprintln!("[{}] {} / {}", e.code, e.message_zh, e.message_en);
        }
    }

    assert!(real_errors.is_empty(), "Valid character should have no errors");
}

#[test]
fn test_valid_human_samurai_karma_breakdown() {
    let c = build_valid_human_samurai();
    let breakdown = KarmaCalculator::breakdown(&c);

    assert_eq!(breakdown.total_budget, 800);
    assert_eq!(breakdown.metatype, 0, "Human = 0");
    assert_eq!(breakdown.core_attributes, 335);
    assert_eq!(breakdown.special_attributes, 15, "Edge 2→3");
    assert_eq!(breakdown.awakened_type, 0);
    assert_eq!(breakdown.positive_qualities, 13);
    assert_eq!(breakdown.negative_qualities_refund, 15);
    assert_eq!(breakdown.contacts, 10);
    assert_eq!(breakdown.nuyen_conversion, 220);

    let total = breakdown.total_spent;
    let remaining = breakdown.remaining;
    eprintln!("Total spent: {}, Remaining: {}", total, remaining);
    assert!(remaining >= 0, "Should not be overspent");
    assert!(total <= 800, "Should not exceed budget");
}

#[test]
fn test_overspent_character() {
    let mut c = Character::new_human("Overspent");
    // Set all attributes very high
    c.attributes = Attributes {
        body: 6,
        agility: 6,
        reaction: 6,
        strength: 6,
        willpower: 6,
        logic: 6,
        intuition: 6,
        charisma: 6,
    };
    c.nuyen_from_karma = 235;
    c.nuyen_total = 470000;
    c.nuyen_spent = 470000;
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_karma_error = errors.iter().any(|e| e.code == "KARMA_OVERSPENT");
    assert!(has_karma_error, "Should detect karma overspent");

    // Also should detect too many attributes at max (all 8 at max=6)
    let has_attr_max = errors.iter().any(|e| e.code == "ATTR_MAX_COUNT");
    assert!(has_attr_max, "Should detect multiple attributes at max");
}

#[test]
fn test_skill_over_creation_cap() {
    let mut c = Character::new_human("Skilled");
    c.skills = vec![CharacterSkill {
        skill_id: uuid::Uuid::new_v4(),
        name: "Pistols".to_string(),
        level: 7,
        specialization: None,
    }];
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_skill_error = errors
        .iter()
        .any(|e| e.code == "SKILL_EXCEEDS_CREATION_CAP");
    assert!(has_skill_error, "Should detect skill over cap");
}

#[test]
fn test_mundane_with_spells() {
    let mut c = Character::new_human("Fake Mage");
    c.spells = vec![Spell {
        id: uuid::Uuid::new_v4(),
        name: "Fireball".to_string(),
        category: SpellCategory::Combat,
        spell_type: SpellType::Physical,
        range: "LOS(A)".to_string(),
        damage: Some("P".to_string()),
        descriptor: "Indirect, Elemental, Area".to_string(),
        duration: "I".to_string(),
        drain: "F-1".to_string(),
        source: "SR5".to_string(),
        page: "283".to_string(),
    }];
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_error = errors.iter().any(|e| e.code == "MUNDANE_HAS_SPELLS");
    assert!(has_error, "Mundane should not have spells");
}

#[test]
fn test_adept_with_spells() {
    let mut c = Character::new_human("Bad Adept");
    c.awakened_type = Some(AwakenedType::Adept);
    c.special_attributes.magic = Some(3);
    c.spells = vec![Spell {
        id: uuid::Uuid::new_v4(),
        name: "Heal".to_string(),
        category: SpellCategory::Health,
        spell_type: SpellType::Mana,
        range: "T".to_string(),
        damage: None,
        descriptor: "".to_string(),
        duration: "P".to_string(),
        drain: "F-4".to_string(),
        source: "SR5".to_string(),
        page: "288".to_string(),
    }];
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_error = errors.iter().any(|e| e.code == "TYPE_CANNOT_HAVE_SPELLS");
    assert!(has_error, "Adept should not have spells");
}

#[test]
fn test_positive_qualities_over_cap() {
    let mut c = Character::new_human("Quality Hog");
    c.qualities = vec![
        CharacterQuality {
            quality_id: uuid::Uuid::new_v4(),
            name: "Q1".to_string(),
            karma_cost: 15,
            category: QualityCategory::Positive,
            notes: None,
        },
        CharacterQuality {
            quality_id: uuid::Uuid::new_v4(),
            name: "Q2".to_string(),
            karma_cost: 15,
            category: QualityCategory::Positive,
            notes: None,
        },
    ];
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_error = errors
        .iter()
        .any(|e| e.code == "POSITIVE_QUALITIES_OVER_CAP");
    assert!(
        has_error,
        "30 karma of positive qualities exceeds 25 cap"
    );
}

#[test]
fn test_essence_below_zero() {
    let mut c = Character::new_human("Chrome Junkie");
    c.cyberware = vec![
        CharacterCyberware {
            item_id: uuid::Uuid::new_v4(),
            name: "Wired Reflexes R3".to_string(),
            grade: "Standard".to_string(),
            essence_cost: 5.0,
            nuyen_cost: 200000,
        },
        CharacterCyberware {
            item_id: uuid::Uuid::new_v4(),
            name: "Cybereyes R4".to_string(),
            grade: "Standard".to_string(),
            essence_cost: 1.5,
            nuyen_cost: 20000,
        },
    ];
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_error = errors.iter().any(|e| e.code == "ESSENCE_BELOW_ZERO");
    assert!(has_error, "6.5 essence consumed should trigger error");
}

#[test]
fn test_edge_below_minimum_human() {
    let mut c = Character::new_human("Low Edge");
    c.special_attributes.edge = 1; // Human minimum is 2
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_error = errors.iter().any(|e| e.code == "EDGE_BELOW_MINIMUM");
    assert!(has_error, "Human with Edge 1 should fail (minimum 2)");
}

#[test]
fn test_nuyen_conversion_over_cap() {
    let mut c = Character::new_human("Rich");
    c.nuyen_from_karma = 240;
    c.nuyen_total = 480000;
    c.nuyen_spent = 480000;
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_error = errors
        .iter()
        .any(|e| e.code == "NUYEN_CONVERSION_OVER_CAP");
    assert!(has_error, "240 karma conversion exceeds 235 cap");
}

#[test]
fn test_carry_in_cash_over_cap() {
    let mut c = Character::new_human("Cash Hoarder");
    c.nuyen_from_karma = 100;
    c.nuyen_total = 200000;
    c.nuyen_spent = 190000; // Leaving 10,000 yen (over 5,000 cap)
    c.recalculate_derived();

    let errors = rules::validate(&c);
    let has_error = errors.iter().any(|e| e.code == "CARRY_IN_CASH_OVER_CAP");
    assert!(has_error, "10,000¥ remaining exceeds 5,000¥ cap");
}

#[test]
fn test_magic_exceeds_essence_floor() {
    let mut c = Character::new_human("Chromed Mage");
    c.awakened_type = Some(AwakenedType::FullMagician);
    c.special_attributes.magic = Some(4);
    c.cyberware = vec![CharacterCyberware {
        item_id: uuid::Uuid::new_v4(),
        name: "Datajack".to_string(),
        grade: "Standard".to_string(),
        essence_cost: 3.5,
        nuyen_cost: 1000,
    }];
    c.recalculate_derived();
    // Essence = 6.0 - 3.5 = 2.5, floor = 2
    // Magic = 4 > 2

    let errors = rules::validate(&c);
    let has_error = errors.iter().any(|e| e.code == "MAGIC_EXCEEDS_ESSENCE");
    assert!(has_error, "Magic 4 exceeds Essence floor 2");
}

#[test]
fn test_sr_file_export_import_roundtrip() {
    let c = build_valid_human_samurai();
    let exported = cs_core::export::sr_file::export(&c).expect("export should work");
    let imported = cs_core::export::sr_file::import(&exported).expect("import should work");

    assert_eq!(c.name, imported.name);
    assert_eq!(c.alias, imported.alias);
    assert_eq!(c.metatype, imported.metatype);
    assert_eq!(c.attributes, imported.attributes);
    assert_eq!(c.skills.len(), imported.skills.len());
    assert_eq!(c.qualities.len(), imported.qualities.len());
    assert_eq!(c.contacts.len(), imported.contacts.len());
    assert_eq!(c.cyberware.len(), imported.cyberware.len());
}
