use crate::karma::calculator::KarmaCalculator;
use crate::types::character::Character;

use super::error::ValidationError;

/// 正面/负面优劣势花费上限 / Quality karma cap
const QUALITY_KARMA_CAP: u16 = 25;

/// 验证优劣势规则 / Validate quality rules
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();

    let positive_total = KarmaCalculator::positive_qualities_cost(&character.qualities);
    let negative_total = KarmaCalculator::negative_qualities_refund(&character.qualities);

    if positive_total > QUALITY_KARMA_CAP {
        errors.push(ValidationError::error(
            "POSITIVE_QUALITIES_OVER_CAP",
            format!(
                "正面优势总花费 {} 超过上限 {} 业力",
                positive_total, QUALITY_KARMA_CAP
            ),
            format!(
                "Positive qualities total {} exceeds cap of {} karma",
                positive_total, QUALITY_KARMA_CAP
            ),
        ));
    }

    if negative_total > QUALITY_KARMA_CAP {
        errors.push(ValidationError::error(
            "NEGATIVE_QUALITIES_OVER_CAP",
            format!(
                "负面劣势总获得 {} 超过上限 {} 业力",
                negative_total, QUALITY_KARMA_CAP
            ),
            format!(
                "Negative qualities refund {} exceeds cap of {} karma",
                negative_total, QUALITY_KARMA_CAP
            ),
        ));
    }

    errors
}
