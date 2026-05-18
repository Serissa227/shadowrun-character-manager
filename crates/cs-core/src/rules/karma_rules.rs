use crate::karma::calculator::KarmaCalculator;
use crate::types::character::Character;

use super::error::ValidationError;

/// 验证总业力花费 / Validate total karma expenditure
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();

    let total = KarmaCalculator::total_spent(character);
    if total > 800 {
        errors.push(ValidationError::error(
            "KARMA_OVERSPENT",
            format!("总业力超支：已花费 {} / 800 业力", total),
            format!("Karma overspent: {} / 800 karma used", total),
        ));
    }

    errors
}
