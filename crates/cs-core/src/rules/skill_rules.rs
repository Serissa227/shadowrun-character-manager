use crate::types::character::Character;

use super::error::ValidationError;

/// 角色创建时技能上限 / Skill cap during character creation
const SKILL_CREATION_CAP: u8 = 6;

/// 验证技能规则 / Validate skill rules
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();

    for skill in &character.skills {
        if skill.level > SKILL_CREATION_CAP {
            errors.push(
                ValidationError::error(
                    "SKILL_EXCEEDS_CREATION_CAP",
                    format!(
                        "技能「{}」等级 {} 超过创建时上限 {}",
                        skill.name, skill.level, SKILL_CREATION_CAP
                    ),
                    format!(
                        "Skill '{}' level {} exceeds creation cap of {}",
                        skill.name, skill.level, SKILL_CREATION_CAP
                    ),
                )
                .with_field(format!("skill:{}", skill.name)),
            );
        }
    }

    errors
}
