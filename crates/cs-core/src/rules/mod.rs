pub mod attribute_rules;
pub mod error;
pub mod essence_rules;
pub mod gear_rules;
pub mod karma_rules;
pub mod magic_rules;
pub mod quality_rules;
pub mod skill_rules;

use error::{ValidationError, ValidationSeverity};

use crate::types::character::Character;

/// 执行所有验证规则 / Run all validation rules on a character
pub fn validate(character: &Character) -> Vec<ValidationError> {
    let mut errors = Vec::new();
    errors.extend(karma_rules::validate(character));
    errors.extend(attribute_rules::validate(character));
    errors.extend(skill_rules::validate(character));
    errors.extend(magic_rules::validate(character));
    errors.extend(quality_rules::validate(character));
    errors.extend(essence_rules::validate(character));
    errors.extend(gear_rules::validate(character));
    errors
}

/// 角色是否有效（无Error级别错误）/ Is the character valid (no Error-level issues)?
pub fn is_valid(character: &Character) -> bool {
    validate(character)
        .iter()
        .all(|e| !matches!(e.severity, ValidationSeverity::Error))
}
