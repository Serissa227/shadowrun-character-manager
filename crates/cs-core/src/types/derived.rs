use serde::{Deserialize, Serialize};

use super::attributes::Attributes;
use super::attributes::Essence;

/// 三项极限 / Three limits
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Limits {
    /// 肉体极限 / Physical Limit
    pub physical: u8,
    /// 精神极限 / Mental Limit
    pub mental: u8,
    /// 社交极限 / Social Limit
    pub social: u8,
}

/// 状态监控器 / Condition monitors
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ConditionMonitors {
    /// 物理监控器 / Physical condition monitor
    pub physical: u8,
    /// 精神监控器 / Stun condition monitor
    pub stun: u8,
}

// ──── 计算函数 / Computation functions ────

/// 肉体极限 = ⌈(STR×2 + BOD + REA) / 3⌉
pub fn compute_physical_limit(strength: u8, body: u8, reaction: u8) -> u8 {
    let total = strength as f32 * 2.0 + body as f32 + reaction as f32;
    (total / 3.0).ceil() as u8
}

/// 精神极限 = ⌈(LOG×2 + INT + WIL) / 3⌉
pub fn compute_mental_limit(logic: u8, intuition: u8, willpower: u8) -> u8 {
    let total = logic as f32 * 2.0 + intuition as f32 + willpower as f32;
    (total / 3.0).ceil() as u8
}

/// 社交极限 = ⌈(CHA×2 + WIL + ESS) / 3⌉
pub fn compute_social_limit(charisma: u8, willpower: u8, essence: f32) -> u8 {
    let total = charisma as f32 * 2.0 + willpower as f32 + essence;
    (total / 3.0).ceil() as u8
}

/// 先攻值 = REA + INT
pub fn compute_initiative(reaction: u8, intuition: u8) -> u8 {
    reaction + intuition
}

/// 物理监控器 = ⌈BOD / 2⌉ + 8
pub fn compute_physical_monitor(body: u8) -> u8 {
    ((body as f32 / 2.0).ceil() as u8) + 8
}

/// 精神监控器 = ⌈WIL / 2⌉ + 8
pub fn compute_stun_monitor(willpower: u8) -> u8 {
    ((willpower as f32 / 2.0).ceil() as u8) + 8
}

/// 知识技能点 = (LOG + INT) × 2
pub fn compute_knowledge_points(logic: u8, intuition: u8) -> u16 {
    (logic as u16 + intuition as u16) * 2
}

/// Compute all limits from attributes and essence
pub fn compute_limits(attrs: &Attributes, essence: &Essence) -> Limits {
    Limits {
        physical: compute_physical_limit(attrs.strength, attrs.body, attrs.reaction),
        mental: compute_mental_limit(attrs.logic, attrs.intuition, attrs.willpower),
        social: compute_social_limit(attrs.charisma, attrs.willpower, essence.value()),
    }
}

/// Compute condition monitors from attributes
pub fn compute_condition_monitors(attrs: &Attributes) -> ConditionMonitors {
    ConditionMonitors {
        physical: compute_physical_monitor(attrs.body),
        stun: compute_stun_monitor(attrs.willpower),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_physical_limit() {
        // STR=5, BOD=3, REA=4 -> ceil((10+3+4)/3) = ceil(5.67) = 6
        assert_eq!(compute_physical_limit(5, 3, 4), 6);
    }

    #[test]
    fn test_physical_limit_exact() {
        // STR=3, BOD=3, REA=3 -> ceil((6+3+3)/3) = ceil(4.0) = 4
        assert_eq!(compute_physical_limit(3, 3, 3), 4);
    }

    #[test]
    fn test_mental_limit() {
        // LOG=4, INT=5, WIL=3 -> ceil((8+5+3)/3) = ceil(5.33) = 6
        assert_eq!(compute_mental_limit(4, 5, 3), 6);
    }

    #[test]
    fn test_social_limit_with_full_essence() {
        // CHA=6, WIL=3, ESS=6.0 -> ceil((12+3+6)/3) = ceil(7.0) = 7
        assert_eq!(compute_social_limit(6, 3, 6.0), 7);
    }

    #[test]
    fn test_social_limit_with_reduced_essence() {
        // CHA=6, WIL=3, ESS=5.2 -> ceil((12+3+5.2)/3) = ceil(6.73) = 7
        assert_eq!(compute_social_limit(6, 3, 5.2), 7);
    }

    #[test]
    fn test_initiative() {
        assert_eq!(compute_initiative(4, 5), 9);
        assert_eq!(compute_initiative(1, 1), 2);
    }

    #[test]
    fn test_physical_monitor() {
        // BOD=5 -> ceil(2.5)+8 = 3+8 = 11
        assert_eq!(compute_physical_monitor(5), 11);
        // BOD=4 -> ceil(2.0)+8 = 2+8 = 10
        assert_eq!(compute_physical_monitor(4), 10);
        // BOD=1 -> ceil(0.5)+8 = 1+8 = 9
        assert_eq!(compute_physical_monitor(1), 9);
    }

    #[test]
    fn test_stun_monitor() {
        // WIL=3 -> ceil(1.5)+8 = 2+8 = 10
        assert_eq!(compute_stun_monitor(3), 10);
        // WIL=6 -> ceil(3.0)+8 = 3+8 = 11
        assert_eq!(compute_stun_monitor(6), 11);
    }

    #[test]
    fn test_knowledge_points() {
        // LOG=4, INT=5 -> (4+5)*2 = 18
        assert_eq!(compute_knowledge_points(4, 5), 18);
        // LOG=1, INT=1 -> (1+1)*2 = 4
        assert_eq!(compute_knowledge_points(1, 1), 4);
    }
}
