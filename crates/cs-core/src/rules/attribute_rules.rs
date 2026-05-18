use crate::types::character::Character;

use super::error::ValidationError;

/// 验证属性规则 / Validate attribute rules
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();
    let mt = &character.metatype;
    let attrs = &character.attributes;

    // Check each core attribute against racial range
    let checks: [(&str, &str, u8, u8, u8); 8] = [
        ("body", "体质 Body", attrs.body, mt.body.min, mt.body.max),
        (
            "agility",
            "敏捷 Agility",
            attrs.agility,
            mt.agility.min,
            mt.agility.max,
        ),
        (
            "reaction",
            "反应 Reaction",
            attrs.reaction,
            mt.reaction.min,
            mt.reaction.max,
        ),
        (
            "strength",
            "力量 Strength",
            attrs.strength,
            mt.strength.min,
            mt.strength.max,
        ),
        (
            "willpower",
            "意志 Willpower",
            attrs.willpower,
            mt.willpower.min,
            mt.willpower.max,
        ),
        (
            "logic",
            "逻辑 Logic",
            attrs.logic,
            mt.logic.min,
            mt.logic.max,
        ),
        (
            "intuition",
            "直觉 Intuition",
            attrs.intuition,
            mt.intuition.min,
            mt.intuition.max,
        ),
        (
            "charisma",
            "魅力 Charisma",
            attrs.charisma,
            mt.charisma.min,
            mt.charisma.max,
        ),
    ];

    let mut at_max_count = 0u8;

    for (field, label, value, min, max) in &checks {
        if *value < *min {
            errors.push(
                ValidationError::error(
                    "ATTR_BELOW_RACIAL_MIN",
                    format!("{}低于种族最低值：当前 {}，最低 {}", label, value, min),
                    format!(
                        "{} below racial minimum: current {}, minimum {}",
                        label, value, min
                    ),
                )
                .with_field(field.to_string()),
            );
        }
        if *value > *max {
            errors.push(
                ValidationError::error(
                    "ATTR_ABOVE_RACIAL_MAX",
                    format!("{}超过种族最高值：当前 {}，最高 {}", label, value, max),
                    format!(
                        "{} exceeds racial maximum: current {}, maximum {}",
                        label, value, max
                    ),
                )
                .with_field(field.to_string()),
            );
        }
        if *value == *max {
            at_max_count += 1;
        }
    }

    // 最多1项核心属性在种族最高值 / At most 1 core attribute at racial maximum
    if at_max_count > 1 {
        errors.push(ValidationError::error(
            "ATTR_MAX_COUNT",
            format!(
                "最多1项核心属性可以在种族最高值，当前有 {} 项",
                at_max_count
            ),
            format!(
                "At most 1 core attribute may be at racial maximum, currently {} are",
                at_max_count
            ),
        ));
    }

    // Edge 最低值检查 / Edge minimum check
    let edge = character.special_attributes.edge;
    let is_human = character.metatype.metatype_name == "Human"
        || character.metatype.metatype_name == "人类";
    let edge_min = if is_human { 2 } else { 1 };

    if edge < edge_min {
        errors.push(
            ValidationError::error(
                "EDGE_BELOW_MINIMUM",
                format!(
                    "Edge 低于最低要求：当前 {}，{}最低 {}",
                    edge,
                    if is_human { "人类" } else { "" },
                    edge_min
                ),
                format!(
                    "Edge below minimum: current {}, {}minimum {}",
                    edge,
                    if is_human { "Human " } else { "" },
                    edge_min
                ),
            )
            .with_field("edge"),
        );
    }

    errors
}
