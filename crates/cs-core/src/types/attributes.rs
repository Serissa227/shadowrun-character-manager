use serde::{Deserialize, Serialize};

/// 八项核心属性 / Eight core attributes
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Attributes {
    /// 体质 Body
    pub body: u8,
    /// 敏捷 Agility
    pub agility: u8,
    /// 反应 Reaction
    pub reaction: u8,
    /// 力量 Strength
    pub strength: u8,
    /// 意志 Willpower
    pub willpower: u8,
    /// 逻辑 Logic
    pub logic: u8,
    /// 直觉 Intuition
    pub intuition: u8,
    /// 魅力 Charisma
    pub charisma: u8,
}

impl Default for Attributes {
    fn default() -> Self {
        Self {
            body: 1,
            agility: 1,
            reaction: 1,
            strength: 1,
            willpower: 1,
            logic: 1,
            intuition: 1,
            charisma: 1,
        }
    }
}

impl Attributes {
    /// Returns an array of (attribute_name, value) pairs for iteration
    pub fn as_pairs(&self) -> [(&'static str, u8); 8] {
        [
            ("body", self.body),
            ("agility", self.agility),
            ("reaction", self.reaction),
            ("strength", self.strength),
            ("willpower", self.willpower),
            ("logic", self.logic),
            ("intuition", self.intuition),
            ("charisma", self.charisma),
        ]
    }

    /// Get attribute value by name
    pub fn get(&self, name: &str) -> Option<u8> {
        match name.to_lowercase().as_str() {
            "body" | "bod" => Some(self.body),
            "agility" | "agi" => Some(self.agility),
            "reaction" | "rea" => Some(self.reaction),
            "strength" | "str" => Some(self.strength),
            "willpower" | "wil" => Some(self.willpower),
            "logic" | "log" => Some(self.logic),
            "intuition" | "int" => Some(self.intuition),
            "charisma" | "cha" => Some(self.charisma),
            _ => None,
        }
    }
}

/// 特殊属性 / Special attributes
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SpecialAttributes {
    /// 极限 Edge - 至少1（人类至少2）
    pub edge: u8,
    /// 魔力 Magic - 仅觉醒者
    pub magic: Option<u8>,
    /// 共鸣 Resonance - 仅超链者
    pub resonance: Option<u8>,
}

impl Default for SpecialAttributes {
    fn default() -> Self {
        Self {
            edge: 1,
            magic: None,
            resonance: None,
        }
    }
}

/// 精粹 Essence - 6.0 减去义体/生体消耗
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Essence(pub f32);

impl Essence {
    pub fn new() -> Self {
        Self(6.0)
    }

    pub fn value(&self) -> f32 {
        self.0
    }

    /// Reduce essence by an amount (cyberware/bioware installation)
    pub fn reduce(&mut self, amount: f32) {
        self.0 -= amount;
    }

    /// Floor value - used as cap for Magic/Resonance
    pub fn floor(&self) -> u8 {
        self.0.floor() as u8
    }

    /// Is essence still valid (>= 0)?
    pub fn is_valid(&self) -> bool {
        self.0 >= 0.0
    }
}

impl Default for Essence {
    fn default() -> Self {
        Self::new()
    }
}
