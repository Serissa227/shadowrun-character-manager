use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// 觉醒/超链类型 / Awakened or Emerged type
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum AwakenedType {
    /// 完全法师 / Full Magician (30 karma)
    FullMagician,
    /// 专精法师 / Aspected Magician (15 karma)
    AspectedMagician,
    /// 武道家 / Adept (20 karma)
    Adept,
    /// 奥术修士 / Mystic Adept (35 karma)
    MysticAdept,
    /// 超链者 / Technomancer (15 karma)
    Technomancer,
}

impl AwakenedType {
    /// 业力花费 / Karma cost for this type
    pub fn karma_cost(&self) -> u16 {
        match self {
            Self::FullMagician => 30,
            Self::AspectedMagician => 15,
            Self::Adept => 20,
            Self::MysticAdept => 35,
            Self::Technomancer => 15,
        }
    }

    /// 是否使用魔力属性 / Uses Magic attribute
    pub fn uses_magic(&self) -> bool {
        matches!(
            self,
            Self::FullMagician | Self::AspectedMagician | Self::Adept | Self::MysticAdept
        )
    }

    /// 是否使用共鸣属性 / Uses Resonance attribute
    pub fn uses_resonance(&self) -> bool {
        matches!(self, Self::Technomancer)
    }

    /// 能否学习法术 / Can learn spells
    pub fn can_have_spells(&self) -> bool {
        matches!(
            self,
            Self::FullMagician | Self::AspectedMagician | Self::MysticAdept
        )
    }

    /// 能否拥有武道力量 / Can have adept powers
    pub fn can_have_adept_powers(&self) -> bool {
        matches!(self, Self::Adept | Self::MysticAdept)
    }

    /// 能否学习复合程式 / Can learn complex forms
    pub fn can_have_complex_forms(&self) -> bool {
        matches!(self, Self::Technomancer)
    }
}

/// 施法传统 / Spellcasting tradition
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Tradition {
    pub id: Uuid,
    pub name: String,
    /// 耗竭抵抗公式 / Drain resistance formula (e.g., "{WIL} + {LOG}")
    pub drain_formula: String,
    /// 传统精魂类型 / Spirit types for this tradition
    pub spirits: TraditionSpirits,
    pub source: String,
    pub page: String,
}

/// 传统精魂类型 / Spirit types assigned to spell categories
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct TraditionSpirits {
    pub combat: String,
    pub detection: String,
    pub health: String,
    pub illusion: String,
    pub manipulation: String,
}

/// 法术分类 / Spell category
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum SpellCategory {
    /// 战斗法术 / Combat
    Combat,
    /// 侦测法术 / Detection
    Detection,
    /// 治疗法术 / Health
    Health,
    /// 幻象法术 / Illusion
    Illusion,
    /// 操纵法术 / Manipulation
    Manipulation,
    /// 附魔 / Enchantments
    Enchantment,
    /// 仪式 / Rituals
    Ritual,
}

impl SpellCategory {
    pub fn from_str(s: &str) -> Option<Self> {
        match s {
            "Combat" => Some(Self::Combat),
            "Detection" => Some(Self::Detection),
            "Health" => Some(Self::Health),
            "Illusion" => Some(Self::Illusion),
            "Manipulation" => Some(Self::Manipulation),
            "Enchantments" => Some(Self::Enchantment),
            "Rituals" => Some(Self::Ritual),
            _ => None,
        }
    }
}

/// 法术类型 / Spell type
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum SpellType {
    /// 物理 / Physical
    Physical,
    /// 法力 / Mana
    Mana,
}

/// 法术参考数据 / Spell reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Spell {
    pub id: Uuid,
    pub name: String,
    pub category: SpellCategory,
    pub spell_type: SpellType,
    /// 距离 / Range (T=Touch, LOS=Line of Sight, etc.)
    pub range: String,
    /// 伤害 / Damage type (S=Stun, P=Physical, or empty)
    pub damage: Option<String>,
    /// 描述符 / Descriptors (Direct, Indirect, Elemental, Area)
    pub descriptor: String,
    /// 持续时间 / Duration (I=Instantaneous, S=Sustained, P=Permanent)
    pub duration: String,
    /// 耗竭值 / Drain Value formula (e.g., "F-3")
    pub drain: String,
    pub source: String,
    pub page: String,
}

/// 武道力量参考数据 / Adept power reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AdeptPowerDefinition {
    pub id: Uuid,
    pub name: String,
    /// 每级力量点花费 / Power point cost per level
    pub cost_per_level: f32,
    /// 是否可以多级 / Can be taken at multiple levels
    pub has_levels: bool,
    /// 等级上限 / Maximum level
    pub limit: u8,
    /// 动作类型 / Action type
    pub action: String,
    pub source: String,
    pub page: String,
}

/// 角色的武道力量 / Adept power on a character
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CharacterAdeptPower {
    pub power_id: Uuid,
    pub name: String,
    pub level: u8,
    /// 总力量点花费 / Total power point cost
    pub total_cost: f32,
}

/// 复合程式参考数据 / Complex form reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ComplexForm {
    pub id: Uuid,
    pub name: String,
    /// 目标 / Target (Persona, Device, File, Sprite, Self)
    pub target: String,
    /// 持续时间 / Duration
    pub duration: String,
    /// 衰褪值 / Fade Value formula (e.g., "L-2")
    pub fade: String,
    pub source: String,
    pub page: String,
}
