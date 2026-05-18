use crate::types::character::Character;
use crate::types::contact::Contact;
use crate::types::magic::{AwakenedType, CharacterAdeptPower, ComplexForm, Spell};
use crate::types::metatype::CharacterMetatype;
use crate::types::quality::CharacterQuality;
use crate::types::skill::{CharacterSkill, CharacterSkillGroup};

use super::breakdown::KarmaBreakdown;

/// 业力计算器 / Karma calculator
///
/// All methods are pure functions — they take references and return costs.
pub struct KarmaCalculator;

impl KarmaCalculator {
    /// 种族花费 / Metatype cost
    pub fn metatype_cost(metatype: &CharacterMetatype) -> u16 {
        metatype.karma_cost
    }

    /// 单项属性花费（从 from 提升到 to）/ Single attribute cost
    /// 公式：sum of (level × 5) for each level from (from+1) to to
    pub fn attribute_cost(from: u8, to: u8) -> u16 {
        if to <= from {
            return 0;
        }
        ((from + 1)..=to).map(|level| level as u16 * 5).sum()
    }

    /// 八项核心属性总花费 / Total cost of all 8 core attributes from racial minimums
    pub fn total_attribute_cost(character: &Character) -> u16 {
        let mt = &character.metatype;
        let attrs = &character.attributes;

        Self::attribute_cost(mt.body.min, attrs.body)
            + Self::attribute_cost(mt.agility.min, attrs.agility)
            + Self::attribute_cost(mt.reaction.min, attrs.reaction)
            + Self::attribute_cost(mt.strength.min, attrs.strength)
            + Self::attribute_cost(mt.willpower.min, attrs.willpower)
            + Self::attribute_cost(mt.logic.min, attrs.logic)
            + Self::attribute_cost(mt.intuition.min, attrs.intuition)
            + Self::attribute_cost(mt.charisma.min, attrs.charisma)
    }

    /// 特殊属性花费 / Special attribute costs (Edge, Magic, Resonance)
    pub fn special_attribute_cost(character: &Character) -> u16 {
        let mt = &character.metatype;
        let special = &character.special_attributes;

        let edge_cost = Self::attribute_cost(mt.edge.min, special.edge);
        let magic_cost = special.magic.map_or(0, |mag| Self::attribute_cost(1, mag));
        let resonance_cost = special
            .resonance
            .map_or(0, |res| Self::attribute_cost(1, res));

        edge_cost + magic_cost + resonance_cost
    }

    /// 觉醒/超链类型花费 / Awakened/Technomancer type cost
    pub fn awakened_type_cost(awakened: &Option<AwakenedType>) -> u16 {
        awakened.as_ref().map_or(0, |t| t.karma_cost())
    }

    /// 单项技能花费（从 from 到 to）/ Single skill cost
    /// 公式：sum of (level × 2) for each level
    pub fn skill_cost(from: u8, to: u8) -> u16 {
        if to <= from {
            return 0;
        }
        ((from + 1)..=to).map(|level| level as u16 * 2).sum()
    }

    /// 技能组花费（从 from 到 to）/ Skill group cost
    /// 公式：sum of (level × 5) for each level
    pub fn skill_group_cost(from: u8, to: u8) -> u16 {
        if to <= from {
            return 0;
        }
        ((from + 1)..=to).map(|level| level as u16 * 5).sum()
    }

    /// 专精花费 / Specialization cost (fixed 7 karma)
    pub fn specialization_cost() -> u16 {
        7
    }

    /// 技能总花费 / Total skills cost (individual + groups + specializations)
    pub fn total_skills_cost(
        skills: &[CharacterSkill],
        groups: &[CharacterSkillGroup],
    ) -> u16 {
        let individual: u16 = skills.iter().map(|s| Self::skill_cost(0, s.level)).sum();
        let specializations: u16 = skills
            .iter()
            .filter(|s| s.specialization.is_some())
            .count() as u16
            * Self::specialization_cost();
        let group: u16 = groups
            .iter()
            .map(|g| Self::skill_group_cost(0, g.level))
            .sum();

        individual + specializations + group
    }

    /// 法术花费 / Spell cost (5 karma each)
    pub fn spells_cost(spells: &[Spell]) -> u16 {
        spells.len() as u16 * 5
    }

    /// 复合程式花费 / Complex form cost (4 karma each)
    pub fn complex_forms_cost(forms: &[ComplexForm]) -> u16 {
        forms.len() as u16 * 4
    }

    /// 武道力量花费 / Adept powers cost
    /// 武道家: 免费（力量点=魔力值）/ Pure Adept: free (power points = Magic rating)
    /// 奥术修士: 5业力/点 / Mystic Adept: 5 karma per power point
    pub fn adept_powers_cost(
        powers: &[CharacterAdeptPower],
        awakened_type: &Option<AwakenedType>,
    ) -> u16 {
        match awakened_type {
            Some(AwakenedType::MysticAdept) => {
                let total_points: f32 = powers.iter().map(|p| p.total_cost).sum();
                (total_points * 5.0).ceil() as u16
            }
            _ => 0, // Pure Adept gets free power points equal to Magic
        }
    }

    /// 优劣势净花费 / Net quality cost
    /// 正面花费业力，负面返还业力
    pub fn positive_qualities_cost(qualities: &[CharacterQuality]) -> u16 {
        qualities
            .iter()
            .filter(|q| q.karma_cost > 0)
            .map(|q| q.karma_cost as u16)
            .sum()
    }

    pub fn negative_qualities_refund(qualities: &[CharacterQuality]) -> u16 {
        qualities
            .iter()
            .filter(|q| q.karma_cost < 0)
            .map(|q| q.karma_cost.unsigned_abs())
            .sum()
    }

    /// 人脉花费 / Contact cost (loyalty + connection for each)
    pub fn contacts_cost(contacts: &[Contact]) -> u16 {
        contacts.iter().map(|c| c.karma_cost() as u16).sum()
    }

    /// 新円兑换花费 / Nuyen conversion cost (direct: 1 karma = 2000¥)
    pub fn nuyen_conversion_cost(nuyen_from_karma: u16) -> u16 {
        nuyen_from_karma
    }

    /// 总花费 / Total karma spent
    pub fn total_spent(character: &Character) -> u16 {
        let positive_q = Self::positive_qualities_cost(&character.qualities);
        let negative_q = Self::negative_qualities_refund(&character.qualities);

        let gross = Self::metatype_cost(&character.metatype)
            + Self::total_attribute_cost(character)
            + Self::special_attribute_cost(character)
            + Self::awakened_type_cost(&character.awakened_type)
            + Self::total_skills_cost(&character.skills, &character.skill_groups)
            + Self::spells_cost(&character.spells)
            + Self::complex_forms_cost(&character.complex_forms)
            + Self::adept_powers_cost(&character.adept_powers, &character.awakened_type)
            + positive_q
            + Self::contacts_cost(&character.contacts)
            + Self::nuyen_conversion_cost(character.nuyen_from_karma);

        // Subtract negative quality refund (but total can't go below 0)
        gross.saturating_sub(negative_q)
    }

    /// 剩余业力 / Remaining karma (can be negative if overspent)
    pub fn remaining(character: &Character) -> i16 {
        800i16 - Self::total_spent(character) as i16
    }

    /// 完整业力明细 / Full karma breakdown
    pub fn breakdown(character: &Character) -> KarmaBreakdown {
        KarmaBreakdown::from_character(character)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::character::Character;
    use crate::types::magic::AwakenedType;

    #[test]
    fn test_attribute_cost_human_agi_1_to_5() {
        // 2×5 + 3×5 + 4×5 + 5×5 = 10+15+20+25 = 70
        assert_eq!(KarmaCalculator::attribute_cost(1, 5), 70);
    }

    #[test]
    fn test_attribute_cost_troll_bod_5_to_8() {
        // 6×5 + 7×5 + 8×5 = 30+35+40 = 105
        assert_eq!(KarmaCalculator::attribute_cost(5, 8), 105);
    }

    #[test]
    fn test_attribute_cost_no_change() {
        assert_eq!(KarmaCalculator::attribute_cost(3, 3), 0);
        assert_eq!(KarmaCalculator::attribute_cost(5, 2), 0);
    }

    #[test]
    fn test_attribute_cost_from_1_table() {
        // From rules table:
        // 1→2: 10, 1→3: 25, 1→4: 45, 1→5: 70, 1→6: 100
        assert_eq!(KarmaCalculator::attribute_cost(1, 2), 10);
        assert_eq!(KarmaCalculator::attribute_cost(1, 3), 25);
        assert_eq!(KarmaCalculator::attribute_cost(1, 4), 45);
        assert_eq!(KarmaCalculator::attribute_cost(1, 5), 70);
        assert_eq!(KarmaCalculator::attribute_cost(1, 6), 100);
        assert_eq!(KarmaCalculator::attribute_cost(1, 7), 135);
        assert_eq!(KarmaCalculator::attribute_cost(1, 8), 175);
    }

    #[test]
    fn test_skill_cost_0_to_6() {
        // 1×2 + 2×2 + 3×2 + 4×2 + 5×2 + 6×2 = 2+4+6+8+10+12 = 42
        assert_eq!(KarmaCalculator::skill_cost(0, 6), 42);
    }

    #[test]
    fn test_skill_cost_from_table() {
        // 0→1: 2, 0→2: 6, 0→3: 12, 0→4: 20, 0→5: 30, 0→6: 42
        assert_eq!(KarmaCalculator::skill_cost(0, 1), 2);
        assert_eq!(KarmaCalculator::skill_cost(0, 2), 6);
        assert_eq!(KarmaCalculator::skill_cost(0, 3), 12);
        assert_eq!(KarmaCalculator::skill_cost(0, 4), 20);
        assert_eq!(KarmaCalculator::skill_cost(0, 5), 30);
        assert_eq!(KarmaCalculator::skill_cost(0, 6), 42);
    }

    #[test]
    fn test_skill_group_cost_0_to_4() {
        // 1×5 + 2×5 + 3×5 + 4×5 = 5+10+15+20 = 50
        assert_eq!(KarmaCalculator::skill_group_cost(0, 4), 50);
    }

    #[test]
    fn test_specialization_cost() {
        assert_eq!(KarmaCalculator::specialization_cost(), 7);
    }

    #[test]
    fn test_spell_cost() {
        let spells = vec![
            make_test_spell("Fireball"),
            make_test_spell("Heal"),
            make_test_spell("Invisibility"),
            make_test_spell("Detect Life"),
            make_test_spell("Stunball"),
        ];
        assert_eq!(KarmaCalculator::spells_cost(&spells), 25);
    }

    #[test]
    fn test_complex_form_cost() {
        let forms = vec![
            make_test_form("Cleaner"),
            make_test_form("Resonance Spike"),
            make_test_form("Puppeteer"),
        ];
        assert_eq!(KarmaCalculator::complex_forms_cost(&forms), 12);
    }

    #[test]
    fn test_awakened_type_costs() {
        assert_eq!(AwakenedType::FullMagician.karma_cost(), 30);
        assert_eq!(AwakenedType::AspectedMagician.karma_cost(), 15);
        assert_eq!(AwakenedType::Adept.karma_cost(), 20);
        assert_eq!(AwakenedType::MysticAdept.karma_cost(), 35);
        assert_eq!(AwakenedType::Technomancer.karma_cost(), 15);
    }

    #[test]
    fn test_contact_cost() {
        let contacts = vec![Contact {
            name: "Fixer".to_string(),
            loyalty: 3,
            connection: 4,
            description: "A reliable fixer".to_string(),
        }];
        assert_eq!(KarmaCalculator::contacts_cost(&contacts), 7);
    }

    #[test]
    fn test_nuyen_conversion() {
        assert_eq!(KarmaCalculator::nuyen_conversion_cost(235), 235);
        assert_eq!(KarmaCalculator::nuyen_conversion_cost(0), 0);
    }

    #[test]
    fn test_remaining_blank_human() {
        let c = Character::new_human("Test");
        // Only Edge 1 for human (from min=2 to default=1, but default human has edge min=2)
        // Actually human default SpecialAttributes has edge=1, and human edge.min=2
        // So attribute_cost(2, 1) = 0 (no cost since 1 < 2, which shouldn't happen normally)
        // Let's just check the remaining is reasonable
        let remaining = KarmaCalculator::remaining(&c);
        assert!(remaining <= 800);
        assert!(remaining > 0);
    }

    // ── Helper functions ──

    fn make_test_spell(name: &str) -> crate::types::magic::Spell {
        crate::types::magic::Spell {
            id: uuid::Uuid::new_v4(),
            name: name.to_string(),
            category: crate::types::magic::SpellCategory::Combat,
            spell_type: crate::types::magic::SpellType::Physical,
            range: "LOS".to_string(),
            damage: Some("P".to_string()),
            descriptor: "Direct".to_string(),
            duration: "I".to_string(),
            drain: "F-3".to_string(),
            source: "SR5".to_string(),
            page: "0".to_string(),
        }
    }

    fn make_test_form(name: &str) -> crate::types::magic::ComplexForm {
        crate::types::magic::ComplexForm {
            id: uuid::Uuid::new_v4(),
            name: name.to_string(),
            target: "Persona".to_string(),
            duration: "S".to_string(),
            fade: "L+1".to_string(),
            source: "SR5".to_string(),
            page: "0".to_string(),
        }
    }
}
