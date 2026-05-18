use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::attributes::{Attributes, Essence, SpecialAttributes};
use super::contact::Contact;
use super::derived::{self, ConditionMonitors, Limits};
use super::gear::{CharacterBioware, CharacterCyberware, CharacterGearItem};
use super::magic::{AwakenedType, CharacterAdeptPower, ComplexForm, Spell, Tradition};
use super::metatype::CharacterMetatype;
use super::quality::CharacterQuality;
use super::skill::{CharacterSkill, CharacterSkillGroup, KnowledgeSkill};

/// 角色状态 / Character status
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum CharacterStatus {
    /// 草稿 / Draft - being created
    Draft,
    /// 已提交 / Submitted - awaiting GM review
    Submitted,
    /// 已批准 / Approved - GM approved
    Approved,
    /// 游戏中 / In Play
    InPlay,
    /// 已归档 / Archived
    Archived,
}

impl Default for CharacterStatus {
    fn default() -> Self {
        Self::Draft
    }
}

/// 角色卡 / Character sheet - the top-level aggregate
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Character {
    pub id: Uuid,
    /// 角色名 / Character name
    pub name: String,
    /// 街头名 / Street alias
    pub alias: String,

    // ── 种族 / Metatype ──
    pub metatype: CharacterMetatype,

    // ── 属性 / Attributes ──
    pub attributes: Attributes,
    pub special_attributes: SpecialAttributes,
    pub essence: Essence,

    // ── 觉醒/超链 / Awakened/Emerged ──
    pub awakened_type: Option<AwakenedType>,
    pub tradition: Option<Tradition>,

    // ── 技能 / Skills ──
    pub skills: Vec<CharacterSkill>,
    pub skill_groups: Vec<CharacterSkillGroup>,
    pub knowledge_skills: Vec<KnowledgeSkill>,

    // ── 法术/力量/程式 / Spells/Powers/Forms ──
    pub spells: Vec<Spell>,
    pub adept_powers: Vec<CharacterAdeptPower>,
    pub complex_forms: Vec<ComplexForm>,

    // ── 优劣势 / Qualities ──
    pub qualities: Vec<CharacterQuality>,

    // ── 装备 / Equipment ──
    pub cyberware: Vec<CharacterCyberware>,
    pub bioware: Vec<CharacterBioware>,
    pub weapons: Vec<CharacterGearItem>,
    pub armor: Vec<CharacterGearItem>,
    pub gear: Vec<CharacterGearItem>,
    pub vehicles: Vec<CharacterGearItem>,

    // ── 人脉 / Contacts ──
    pub contacts: Vec<Contact>,

    // ── 经济 / Finances ──
    /// 从业力兑换的新円 / Karma converted to nuyen (1 karma = 2000¥)
    pub nuyen_from_karma: u16,
    /// 总新円 / Total nuyen available
    pub nuyen_total: u32,
    /// 已花费新円 / Nuyen spent
    pub nuyen_spent: u32,

    // ── 派生值 / Derived values ──
    pub limits: Limits,
    pub condition_monitors: ConditionMonitors,
    pub initiative: u8,
    pub knowledge_points: u16,

    // ── 背景信息 / Background ──
    pub lifestyle: Option<String>,
    pub background: String,
    pub description: String,
    pub notes: String,

    // ── 状态 / Status ──
    pub status: CharacterStatus,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl Character {
    /// 创建一个空白人类角色 / Create a blank human character
    pub fn new_human(name: impl Into<String>) -> Self {
        let metatype = CharacterMetatype::human();
        let attributes = Attributes::default();
        let essence = Essence::new();
        let limits = derived::compute_limits(&attributes, &essence);
        let monitors = derived::compute_condition_monitors(&attributes);
        let initiative = derived::compute_initiative(attributes.reaction, attributes.intuition);
        let knowledge_points =
            derived::compute_knowledge_points(attributes.logic, attributes.intuition);

        Self {
            id: Uuid::new_v4(),
            name: name.into(),
            alias: String::new(),
            metatype,
            attributes,
            special_attributes: SpecialAttributes::default(),
            essence,
            awakened_type: None,
            tradition: None,
            skills: Vec::new(),
            skill_groups: Vec::new(),
            knowledge_skills: Vec::new(),
            spells: Vec::new(),
            adept_powers: Vec::new(),
            complex_forms: Vec::new(),
            qualities: Vec::new(),
            cyberware: Vec::new(),
            bioware: Vec::new(),
            weapons: Vec::new(),
            armor: Vec::new(),
            gear: Vec::new(),
            vehicles: Vec::new(),
            contacts: Vec::new(),
            nuyen_from_karma: 0,
            nuyen_total: 0,
            nuyen_spent: 0,
            limits,
            condition_monitors: monitors,
            initiative,
            knowledge_points,
            lifestyle: None,
            background: String::new(),
            description: String::new(),
            notes: String::new(),
            status: CharacterStatus::Draft,
            created_at: Utc::now(),
            updated_at: Utc::now(),
        }
    }

    /// 重新计算所有派生值 / Recalculate all derived values
    pub fn recalculate_derived(&mut self) {
        // 计算精粹 / Calculate essence
        let total_cyber_essence: f32 = self.cyberware.iter().map(|c| c.essence_cost).sum();
        let total_bio_essence: f32 = self.bioware.iter().map(|b| b.essence_cost).sum();
        self.essence = Essence(6.0 - total_cyber_essence - total_bio_essence);

        // 计算极限 / Calculate limits
        self.limits = derived::compute_limits(&self.attributes, &self.essence);

        // 计算监控器 / Calculate condition monitors
        self.condition_monitors = derived::compute_condition_monitors(&self.attributes);

        // 先攻值 / Initiative
        self.initiative =
            derived::compute_initiative(self.attributes.reaction, self.attributes.intuition);

        // 知识技能点 / Knowledge points
        self.knowledge_points =
            derived::compute_knowledge_points(self.attributes.logic, self.attributes.intuition);

        // 新円总额 / Total nuyen
        self.nuyen_total = self.nuyen_from_karma as u32 * 2000;

        // 更新时间 / Update timestamp
        self.updated_at = Utc::now();
    }
}
