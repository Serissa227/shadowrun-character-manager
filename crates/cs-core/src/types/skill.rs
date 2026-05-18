use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// 技能分类 / Skill category
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum SkillCategory {
    // 主动技能 Active skills
    CombatActive,
    PhysicalActive,
    SocialActive,
    MagicalActive,
    PseudoMagicalActive,
    ResonanceActive,
    TechnicalActive,
    VehicleActive,
    // 知识技能 Knowledge skills
    Academic,
    Interest,
    Language,
    Professional,
    Street,
}

impl SkillCategory {
    pub fn from_str(s: &str) -> Option<Self> {
        match s {
            "Combat Active" => Some(Self::CombatActive),
            "Physical Active" => Some(Self::PhysicalActive),
            "Social Active" => Some(Self::SocialActive),
            "Magical Active" => Some(Self::MagicalActive),
            "Pseudo-Magical Active" => Some(Self::PseudoMagicalActive),
            "Resonance Active" => Some(Self::ResonanceActive),
            "Technical Active" => Some(Self::TechnicalActive),
            "Vehicle Active" => Some(Self::VehicleActive),
            "Academic" => Some(Self::Academic),
            "Interest" => Some(Self::Interest),
            "Language" => Some(Self::Language),
            "Professional" => Some(Self::Professional),
            "Street" => Some(Self::Street),
            _ => None,
        }
    }

    pub fn is_active(&self) -> bool {
        matches!(
            self,
            Self::CombatActive
                | Self::PhysicalActive
                | Self::SocialActive
                | Self::MagicalActive
                | Self::PseudoMagicalActive
                | Self::ResonanceActive
                | Self::TechnicalActive
                | Self::VehicleActive
        )
    }

    pub fn is_knowledge(&self) -> bool {
        !self.is_active()
    }
}

/// 技能参考数据 / Skill reference data (from XML database)
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SkillDefinition {
    pub id: Uuid,
    pub name: String,
    /// 关联属性 / Linked attribute (e.g., "AGI", "LOG")
    pub attribute: String,
    pub category: SkillCategory,
    /// 能否默认使用 / Can default without training
    pub can_default: bool,
    /// 所属技能组 / Parent skill group (if any)
    pub skill_group: Option<String>,
    /// 可选专精 / Available specializations
    pub specializations: Vec<String>,
    pub source: String,
    pub page: String,
}

/// 角色的技能 / Skill on a character
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CharacterSkill {
    pub skill_id: Uuid,
    pub name: String,
    pub level: u8,
    /// 专精 / Specialization (+2 when applicable)
    pub specialization: Option<String>,
}

/// 角色的技能组 / Skill group on a character
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CharacterSkillGroup {
    pub name: String,
    pub level: u8,
}

/// 角色的知识技能 / Knowledge skill on a character
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct KnowledgeSkill {
    pub name: String,
    pub level: u8,
    pub category: SkillCategory,
}
