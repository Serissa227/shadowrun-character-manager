use crate::types::character::Character;

use super::error::ValidationError;

/// 验证精粹规则 / Validate essence rules
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();

    let total_cyber: f32 = character.cyberware.iter().map(|c| c.essence_cost).sum();
    let total_bio: f32 = character.bioware.iter().map(|b| b.essence_cost).sum();
    let total_consumed = total_cyber + total_bio;

    if total_consumed > 6.0 {
        errors.push(ValidationError::error(
            "ESSENCE_BELOW_ZERO",
            format!(
                "精粹不能低于0：义体消耗 {:.2} + 生体消耗 {:.2} = {:.2}，超过上限 6.0",
                total_cyber, total_bio, total_consumed
            ),
            format!(
                "Essence cannot be below 0: cyberware {:.2} + bioware {:.2} = {:.2} exceeds 6.0",
                total_cyber, total_bio, total_consumed
            ),
        ));
    }

    // Also check that the character's essence field is consistent
    if !character.essence.is_valid() {
        errors.push(ValidationError::error(
            "ESSENCE_INVALID",
            format!("精粹值无效：{:.2}", character.essence.value()),
            format!("Invalid essence value: {:.2}", character.essence.value()),
        ));
    }

    errors
}
