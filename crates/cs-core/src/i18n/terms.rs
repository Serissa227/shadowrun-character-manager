/// 双语术语 / Bilingual term
#[derive(Debug, Clone, Copy)]
pub struct BilingualTerm {
    pub zh: &'static str,
    pub en: &'static str,
}

impl BilingualTerm {
    /// 中英合并显示 / Display as "中文 English"
    pub fn display(&self) -> String {
        format!("{} {}", self.zh, self.en)
    }
}

// ── 核心属性 / Core Attributes ──

pub const BODY: BilingualTerm = BilingualTerm {
    zh: "体质",
    en: "Body",
};
pub const AGILITY: BilingualTerm = BilingualTerm {
    zh: "敏捷",
    en: "Agility",
};
pub const REACTION: BilingualTerm = BilingualTerm {
    zh: "反应",
    en: "Reaction",
};
pub const STRENGTH: BilingualTerm = BilingualTerm {
    zh: "力量",
    en: "Strength",
};
pub const WILLPOWER: BilingualTerm = BilingualTerm {
    zh: "意志",
    en: "Willpower",
};
pub const LOGIC: BilingualTerm = BilingualTerm {
    zh: "逻辑",
    en: "Logic",
};
pub const INTUITION: BilingualTerm = BilingualTerm {
    zh: "直觉",
    en: "Intuition",
};
pub const CHARISMA: BilingualTerm = BilingualTerm {
    zh: "魅力",
    en: "Charisma",
};

// ── 特殊属性 / Special Attributes ──

pub const EDGE: BilingualTerm = BilingualTerm {
    zh: "极限",
    en: "Edge",
};
pub const MAGIC: BilingualTerm = BilingualTerm {
    zh: "魔力",
    en: "Magic",
};
pub const RESONANCE: BilingualTerm = BilingualTerm {
    zh: "共鸣",
    en: "Resonance",
};
pub const ESSENCE: BilingualTerm = BilingualTerm {
    zh: "精粹",
    en: "Essence",
};

// ── 种族 / Metatypes ──

pub const HUMAN: BilingualTerm = BilingualTerm {
    zh: "人类",
    en: "Human",
};
pub const ELF: BilingualTerm = BilingualTerm {
    zh: "精灵",
    en: "Elf",
};
pub const DWARF: BilingualTerm = BilingualTerm {
    zh: "矮人",
    en: "Dwarf",
};
pub const ORK: BilingualTerm = BilingualTerm {
    zh: "兽人",
    en: "Ork",
};
pub const TROLL: BilingualTerm = BilingualTerm {
    zh: "巨魔",
    en: "Troll",
};

// ── 觉醒类型 / Awakened Types ──

pub const FULL_MAGICIAN: BilingualTerm = BilingualTerm {
    zh: "完全法师",
    en: "Full Magician",
};
pub const ASPECTED_MAGICIAN: BilingualTerm = BilingualTerm {
    zh: "专精法师",
    en: "Aspected Magician",
};
pub const ADEPT: BilingualTerm = BilingualTerm {
    zh: "武道家",
    en: "Adept",
};
pub const MYSTIC_ADEPT: BilingualTerm = BilingualTerm {
    zh: "奥术修士",
    en: "Mystic Adept",
};
pub const TECHNOMANCER: BilingualTerm = BilingualTerm {
    zh: "超链者",
    en: "Technomancer",
};

// ── 派生值 / Derived Values ──

pub const PHYSICAL_LIMIT: BilingualTerm = BilingualTerm {
    zh: "肉体极限",
    en: "Physical Limit",
};
pub const MENTAL_LIMIT: BilingualTerm = BilingualTerm {
    zh: "精神极限",
    en: "Mental Limit",
};
pub const SOCIAL_LIMIT: BilingualTerm = BilingualTerm {
    zh: "社交极限",
    en: "Social Limit",
};
pub const INITIATIVE: BilingualTerm = BilingualTerm {
    zh: "先攻值",
    en: "Initiative",
};
pub const PHYSICAL_MONITOR: BilingualTerm = BilingualTerm {
    zh: "物理监控器",
    en: "Physical Monitor",
};
pub const STUN_MONITOR: BilingualTerm = BilingualTerm {
    zh: "精神监控器",
    en: "Stun Monitor",
};

// ── 角色状态 / Character Status ──

pub const STATUS_DRAFT: BilingualTerm = BilingualTerm {
    zh: "草稿",
    en: "Draft",
};
pub const STATUS_SUBMITTED: BilingualTerm = BilingualTerm {
    zh: "已提交",
    en: "Submitted",
};
pub const STATUS_APPROVED: BilingualTerm = BilingualTerm {
    zh: "已批准",
    en: "Approved",
};
pub const STATUS_IN_PLAY: BilingualTerm = BilingualTerm {
    zh: "游戏中",
    en: "In Play",
};
pub const STATUS_ARCHIVED: BilingualTerm = BilingualTerm {
    zh: "已归档",
    en: "Archived",
};

// ── 技能分类 / Skill Categories ──

pub const COMBAT_SKILLS: BilingualTerm = BilingualTerm {
    zh: "战斗技能",
    en: "Combat Skills",
};
pub const PHYSICAL_SKILLS: BilingualTerm = BilingualTerm {
    zh: "体能技能",
    en: "Physical Skills",
};
pub const SOCIAL_SKILLS: BilingualTerm = BilingualTerm {
    zh: "社交技能",
    en: "Social Skills",
};
pub const MAGICAL_SKILLS: BilingualTerm = BilingualTerm {
    zh: "魔法技能",
    en: "Magical Skills",
};
pub const TECHNICAL_SKILLS: BilingualTerm = BilingualTerm {
    zh: "技术技能",
    en: "Technical Skills",
};
pub const VEHICLE_SKILLS: BilingualTerm = BilingualTerm {
    zh: "载具技能",
    en: "Vehicle Skills",
};
