use crate::types::character::Character;

use super::error::ValidationError;

/// 装备兑换上限 / Maximum karma convertible to nuyen
const MAX_NUYEN_KARMA: u16 = 235;
/// 带入游戏现金上限 / Maximum carry-in cash
const MAX_CARRY_IN_NUYEN: u32 = 5000;

/// 验证装备规则 / Validate gear/nuyen rules
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();

    // 装备兑换不超过235业力 / Nuyen conversion cap
    if character.nuyen_from_karma > MAX_NUYEN_KARMA {
        errors.push(ValidationError::error(
            "NUYEN_CONVERSION_OVER_CAP",
            format!(
                "装备兑换业力 {} 超过上限 {} 业力",
                character.nuyen_from_karma, MAX_NUYEN_KARMA
            ),
            format!(
                "Nuyen conversion {} karma exceeds cap of {} karma",
                character.nuyen_from_karma, MAX_NUYEN_KARMA
            ),
        ));
    }

    // 带入游戏现金不超过5,000¥ / Carry-in cash cap
    let remaining_nuyen = character
        .nuyen_total
        .saturating_sub(character.nuyen_spent);
    if remaining_nuyen > MAX_CARRY_IN_NUYEN {
        errors.push(ValidationError::error(
            "CARRY_IN_CASH_OVER_CAP",
            format!(
                "带入游戏的现金 {}¥ 超过上限 {}¥",
                remaining_nuyen, MAX_CARRY_IN_NUYEN
            ),
            format!(
                "Carry-in cash {}¥ exceeds limit of {}¥",
                remaining_nuyen, MAX_CARRY_IN_NUYEN
            ),
        ));
    }

    errors
}
