use serde::{Deserialize, Serialize};

use crate::types::character::Character;

use super::calculator::KarmaCalculator;

/// 业力明细表 / Itemized karma breakdown for UI display
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct KarmaBreakdown {
    /// 总预算 / Total budget (always 800)
    pub total_budget: u16,
    /// 种族 / Metatype
    pub metatype: u16,
    /// 核心属性 / Core attributes
    pub core_attributes: u16,
    /// 特殊属性 / Special attributes (Edge, Magic, Resonance)
    pub special_attributes: u16,
    /// 觉醒/超链类型 / Awakened/Technomancer type
    pub awakened_type: u16,
    /// 技能（含专精）/ Skills (including specializations)
    pub skills: u16,
    /// 法术 / Spells
    pub spells: u16,
    /// 复合程式 / Complex forms
    pub complex_forms: u16,
    /// 武道力量 / Adept powers (only for Mystic Adept)
    pub adept_powers: u16,
    /// 正面优势 / Positive qualities
    pub positive_qualities: u16,
    /// 负面劣势（返还）/ Negative qualities (refund)
    pub negative_qualities_refund: u16,
    /// 人脉 / Contacts
    pub contacts: u16,
    /// 装备兑换 / Nuyen conversion
    pub nuyen_conversion: u16,
    /// 总花费 / Total spent
    pub total_spent: u16,
    /// 剩余 / Remaining (can be negative)
    pub remaining: i16,
}

impl KarmaBreakdown {
    pub fn from_character(character: &Character) -> Self {
        let metatype = KarmaCalculator::metatype_cost(&character.metatype);
        let core_attributes = KarmaCalculator::total_attribute_cost(character);
        let special_attributes = KarmaCalculator::special_attribute_cost(character);
        let awakened_type = KarmaCalculator::awakened_type_cost(&character.awakened_type);
        let skills =
            KarmaCalculator::total_skills_cost(&character.skills, &character.skill_groups);
        let spells = KarmaCalculator::spells_cost(&character.spells);
        let complex_forms = KarmaCalculator::complex_forms_cost(&character.complex_forms);
        let adept_powers =
            KarmaCalculator::adept_powers_cost(&character.adept_powers, &character.awakened_type);
        let positive_qualities =
            KarmaCalculator::positive_qualities_cost(&character.qualities);
        let negative_qualities_refund =
            KarmaCalculator::negative_qualities_refund(&character.qualities);
        let contacts = KarmaCalculator::contacts_cost(&character.contacts);
        let nuyen_conversion =
            KarmaCalculator::nuyen_conversion_cost(character.nuyen_from_karma);

        let total_spent = KarmaCalculator::total_spent(character);
        let remaining = KarmaCalculator::remaining(character);

        Self {
            total_budget: 800,
            metatype,
            core_attributes,
            special_attributes,
            awakened_type,
            skills,
            spells,
            complex_forms,
            adept_powers,
            positive_qualities,
            negative_qualities_refund,
            contacts,
            nuyen_conversion,
            total_spent,
            remaining,
        }
    }
}
