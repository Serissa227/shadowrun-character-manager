use serde::{Deserialize, Serialize};

/// 验证错误严重度 / Validation error severity
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum ValidationSeverity {
    /// 错误 - 不能提交角色 / Cannot submit character
    Error,
    /// 警告 - 可以提交但GM应审查 / Can submit but GM should review
    Warning,
}

/// 验证错误 / Validation error
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ValidationError {
    /// 错误代码 / Error code (e.g., "KARMA_OVERSPENT")
    pub code: String,
    pub severity: ValidationSeverity,
    /// 中文消息 / Chinese message
    pub message_zh: String,
    /// 英文消息 / English message
    pub message_en: String,
    /// 受影响字段 / Affected field
    pub field: Option<String>,
}

impl ValidationError {
    pub fn error(
        code: impl Into<String>,
        zh: impl Into<String>,
        en: impl Into<String>,
    ) -> Self {
        Self {
            code: code.into(),
            severity: ValidationSeverity::Error,
            message_zh: zh.into(),
            message_en: en.into(),
            field: None,
        }
    }

    pub fn warning(
        code: impl Into<String>,
        zh: impl Into<String>,
        en: impl Into<String>,
    ) -> Self {
        Self {
            code: code.into(),
            severity: ValidationSeverity::Warning,
            message_zh: zh.into(),
            message_en: en.into(),
            field: None,
        }
    }

    pub fn with_field(mut self, field: impl Into<String>) -> Self {
        self.field = Some(field.into());
        self
    }
}
