use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// 种族分类 / Metatype category
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum MetatypeCategory {
    /// 泛人类 / Standard metahuman (Human, Elf, Dwarf, Ork, Troll)
    Metahuman,
    /// 亚种 / Metavariant (Dryad, Nocturna, Gnome, etc.)
    Metavariant,
    /// 智慧种族 / Metasapient (Centaur, Naga, Pixie, etc.)
    Metasapient,
    /// 变形者 / Shapeshifter
    Shapeshifter,
}

/// 属性范围 / Attribute range for a metatype
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AttributeRange {
    /// 最低值 / Minimum (racial base, free)
    pub min: u8,
    /// 最高值 / Maximum (cannot exceed at creation)
    pub max: u8,
    /// 强化最高值 / Augmented maximum (with cyberware/bioware)
    pub aug: u8,
}

impl Default for AttributeRange {
    fn default() -> Self {
        Self {
            min: 1,
            max: 6,
            aug: 10,
        }
    }
}

/// 种族参考数据 / Metatype reference data (from XML database)
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MetatypeData {
    pub id: Uuid,
    pub name: String,
    pub karma: u16,
    pub category: MetatypeCategory,

    // 核心属性范围 / Core attribute ranges
    pub body: AttributeRange,
    pub agility: AttributeRange,
    pub reaction: AttributeRange,
    pub strength: AttributeRange,
    pub willpower: AttributeRange,
    pub logic: AttributeRange,
    pub intuition: AttributeRange,
    pub charisma: AttributeRange,

    // 特殊属性范围 / Special attribute ranges
    pub edge: AttributeRange,
    pub magic: AttributeRange,
    pub resonance: AttributeRange,

    // 种族特性 / Racial qualities
    pub racial_qualities: RacialQualities,

    // 亚种 / Metavariants
    pub metavariants: Vec<MetavariantData>,

    // 来源 / Source reference
    pub source: String,
    pub page: String,
}

/// 亚种数据 / Metavariant data (nested under parent metatype)
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MetavariantData {
    pub id: Uuid,
    pub name: String,
    pub karma: u16,

    pub body: AttributeRange,
    pub agility: AttributeRange,
    pub reaction: AttributeRange,
    pub strength: AttributeRange,
    pub willpower: AttributeRange,
    pub logic: AttributeRange,
    pub intuition: AttributeRange,
    pub charisma: AttributeRange,

    pub edge: AttributeRange,
    pub magic: AttributeRange,
    pub resonance: AttributeRange,

    pub racial_qualities: RacialQualities,
    pub source: String,
    pub page: String,
}

/// 种族特性列表 / Racial qualities
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct RacialQualities {
    pub positive: Vec<String>,
    pub negative: Vec<String>,
}

/// 角色的种族选择（存储在角色卡上）/ Metatype selection on a character
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CharacterMetatype {
    pub metatype_id: Uuid,
    pub metatype_name: String,
    pub variant_name: Option<String>,
    pub karma_cost: u16,

    // 已解析的属性范围 / Resolved attribute ranges
    pub body: AttributeRange,
    pub agility: AttributeRange,
    pub reaction: AttributeRange,
    pub strength: AttributeRange,
    pub willpower: AttributeRange,
    pub logic: AttributeRange,
    pub intuition: AttributeRange,
    pub charisma: AttributeRange,
    pub edge: AttributeRange,
    pub magic: AttributeRange,
    pub resonance: AttributeRange,
}

impl CharacterMetatype {
    /// Get the attribute range for a given attribute name
    pub fn get_range(&self, name: &str) -> Option<&AttributeRange> {
        match name.to_lowercase().as_str() {
            "body" | "bod" => Some(&self.body),
            "agility" | "agi" => Some(&self.agility),
            "reaction" | "rea" => Some(&self.reaction),
            "strength" | "str" => Some(&self.strength),
            "willpower" | "wil" => Some(&self.willpower),
            "logic" | "log" => Some(&self.logic),
            "intuition" | "int" => Some(&self.intuition),
            "charisma" | "cha" => Some(&self.charisma),
            "edge" | "edg" => Some(&self.edge),
            "magic" | "mag" => Some(&self.magic),
            "resonance" | "res" => Some(&self.resonance),
            _ => None,
        }
    }

    /// Get all 8 core attribute ranges as (name, range) pairs
    pub fn core_ranges(&self) -> [(&'static str, &AttributeRange); 8] {
        [
            ("body", &self.body),
            ("agility", &self.agility),
            ("reaction", &self.reaction),
            ("strength", &self.strength),
            ("willpower", &self.willpower),
            ("logic", &self.logic),
            ("intuition", &self.intuition),
            ("charisma", &self.charisma),
        ]
    }

    /// Create a default Human metatype
    pub fn human() -> Self {
        Self {
            metatype_id: Uuid::nil(),
            metatype_name: "Human".to_string(),
            variant_name: None,
            karma_cost: 0,
            body: AttributeRange { min: 1, max: 6, aug: 10 },
            agility: AttributeRange { min: 1, max: 6, aug: 10 },
            reaction: AttributeRange { min: 1, max: 6, aug: 10 },
            strength: AttributeRange { min: 1, max: 6, aug: 10 },
            willpower: AttributeRange { min: 1, max: 6, aug: 10 },
            logic: AttributeRange { min: 1, max: 6, aug: 10 },
            intuition: AttributeRange { min: 1, max: 6, aug: 10 },
            charisma: AttributeRange { min: 1, max: 6, aug: 10 },
            edge: AttributeRange { min: 2, max: 7, aug: 11 },
            magic: AttributeRange { min: 0, max: 6, aug: 10 },
            resonance: AttributeRange { min: 0, max: 6, aug: 10 },
        }
    }

    /// Create a default Troll metatype
    pub fn troll() -> Self {
        Self {
            metatype_id: Uuid::nil(),
            metatype_name: "Troll".to_string(),
            variant_name: None,
            karma_cost: 90,
            body: AttributeRange { min: 5, max: 10, aug: 15 },
            agility: AttributeRange { min: 1, max: 5, aug: 8 },
            reaction: AttributeRange { min: 1, max: 6, aug: 10 },
            strength: AttributeRange { min: 5, max: 10, aug: 15 },
            willpower: AttributeRange { min: 1, max: 6, aug: 10 },
            logic: AttributeRange { min: 1, max: 5, aug: 8 },
            intuition: AttributeRange { min: 1, max: 5, aug: 8 },
            charisma: AttributeRange { min: 1, max: 4, aug: 7 },
            edge: AttributeRange { min: 1, max: 6, aug: 10 },
            magic: AttributeRange { min: 0, max: 6, aug: 10 },
            resonance: AttributeRange { min: 0, max: 6, aug: 10 },
        }
    }

    /// Create a default Elf metatype
    pub fn elf() -> Self {
        Self {
            metatype_id: Uuid::nil(),
            metatype_name: "Elf".to_string(),
            variant_name: None,
            karma_cost: 40,
            body: AttributeRange { min: 1, max: 6, aug: 10 },
            agility: AttributeRange { min: 2, max: 7, aug: 11 },
            reaction: AttributeRange { min: 1, max: 6, aug: 10 },
            strength: AttributeRange { min: 1, max: 6, aug: 10 },
            willpower: AttributeRange { min: 1, max: 6, aug: 10 },
            logic: AttributeRange { min: 1, max: 6, aug: 10 },
            intuition: AttributeRange { min: 1, max: 6, aug: 10 },
            charisma: AttributeRange { min: 3, max: 8, aug: 12 },
            edge: AttributeRange { min: 1, max: 6, aug: 10 },
            magic: AttributeRange { min: 0, max: 6, aug: 10 },
            resonance: AttributeRange { min: 0, max: 6, aug: 10 },
        }
    }
}
