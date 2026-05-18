use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// 优劣势分类 / Quality category
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum QualityCategory {
    /// 正面优势 / Positive quality (costs karma)
    Positive,
    /// 负面劣势 / Negative quality (grants karma)
    Negative,
}

/// 优劣势参考数据 / Quality reference data (from XML database)
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct QualityDefinition {
    pub id: Uuid,
    pub name: String,
    /// 业力花费 / Karma cost (always stored as positive; category determines direction)
    pub karma: u16,
    pub category: QualityCategory,
    /// 仅角色创建可用 / Only available during character creation
    pub chargen_only: bool,
    /// 前置条件 / Prerequisites
    pub prerequisites: Option<Prerequisites>,
    /// 禁止条件 / Forbidden combinations
    pub forbidden: Option<Prerequisites>,
    pub source: String,
    pub page: String,
}

/// 前置/禁止条件 / Prerequisites or forbidden combinations
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Prerequisites {
    pub one_of: Vec<PrerequisiteItem>,
}

/// 单个条件项 / A single prerequisite requirement
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum PrerequisiteItem {
    Metatype(String),
    Quality(String),
    MagicEnabled,
}

/// 角色的优劣势 / Quality on a character
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CharacterQuality {
    pub quality_id: Uuid,
    pub name: String,
    /// 业力花费 / Karma cost (positive for positive qualities, negative for negative)
    pub karma_cost: i16,
    pub category: QualityCategory,
    /// 可选的注释 / Optional notes (e.g., specific allergy type)
    pub notes: Option<String>,
}
