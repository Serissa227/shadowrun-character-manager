use crate::types::character::Character;

use super::error::ValidationError;

/// 验证魔法/超链规则 / Validate magic and resonance rules
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();

    let has_spells = !character.spells.is_empty();
    let has_powers = !character.adept_powers.is_empty();
    let has_forms = !character.complex_forms.is_empty();

    match &character.awakened_type {
        None => {
            // 凡俗角色不能有法术、力量或程式
            if has_spells {
                errors.push(ValidationError::error(
                    "MUNDANE_HAS_SPELLS",
                    "凡俗角色不能拥有法术",
                    "Mundane characters cannot have spells",
                ));
            }
            if has_powers {
                errors.push(ValidationError::error(
                    "MUNDANE_HAS_POWERS",
                    "凡俗角色不能拥有武道力量",
                    "Mundane characters cannot have adept powers",
                ));
            }
            if has_forms {
                errors.push(ValidationError::error(
                    "MUNDANE_HAS_COMPLEX_FORMS",
                    "凡俗角色不能拥有复合程式",
                    "Mundane characters cannot have complex forms",
                ));
            }
        }
        Some(at) => {
            // 检查法术/力量/程式与觉醒类型的一致性
            if has_spells && !at.can_have_spells() {
                let type_name = match at {
                    crate::types::magic::AwakenedType::Adept => "武道家 Adept",
                    crate::types::magic::AwakenedType::Technomancer => "超链者 Technomancer",
                    _ => "该类型",
                };
                errors.push(ValidationError::error(
                    "TYPE_CANNOT_HAVE_SPELLS",
                    format!("{}不能拥有法术", type_name),
                    format!("{} cannot have spells", type_name),
                ));
            }

            if has_powers && !at.can_have_adept_powers() {
                errors.push(ValidationError::error(
                    "TYPE_CANNOT_HAVE_POWERS",
                    "该觉醒类型不能拥有武道力量",
                    "This awakened type cannot have adept powers",
                ));
            }

            if has_forms && !at.can_have_complex_forms() {
                errors.push(ValidationError::error(
                    "TYPE_CANNOT_HAVE_COMPLEX_FORMS",
                    "该类型不能拥有复合程式（仅超链者可用）",
                    "This type cannot have complex forms (Technomancer only)",
                ));
            }
        }
    }

    // 魔力/共鸣不能超过精粹整数部分
    let essence_floor = character.essence.floor();

    if let Some(magic) = character.special_attributes.magic {
        if magic > essence_floor {
            errors.push(
                ValidationError::error(
                    "MAGIC_EXCEEDS_ESSENCE",
                    format!(
                        "魔力 ({}) 不能超过精粹整数部分 ({})",
                        magic, essence_floor
                    ),
                    format!(
                        "Magic ({}) cannot exceed Essence floor ({})",
                        magic, essence_floor
                    ),
                )
                .with_field("magic"),
            );
        }
    }

    if let Some(resonance) = character.special_attributes.resonance {
        if resonance > essence_floor {
            errors.push(
                ValidationError::error(
                    "RESONANCE_EXCEEDS_ESSENCE",
                    format!(
                        "共鸣 ({}) 不能超过精粹整数部分 ({})",
                        resonance, essence_floor
                    ),
                    format!(
                        "Resonance ({}) cannot exceed Essence floor ({})",
                        resonance, essence_floor
                    ),
                )
                .with_field("resonance"),
            );
        }
    }

    errors
}
