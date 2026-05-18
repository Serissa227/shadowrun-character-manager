use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// 武器类型 / Weapon type
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum WeaponType {
    Melee,
    Ranged,
}

/// 武器参考数据 / Weapon reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct WeaponDefinition {
    pub id: Uuid,
    pub name: String,
    pub category: String,
    pub weapon_type: WeaponType,
    /// 精准度 / Accuracy
    pub accuracy: String,
    /// 触及 / Reach (melee only)
    pub reach: u8,
    /// 伤害 / Damage (e.g., "15P", "(STR+3)P")
    pub damage: String,
    /// 穿甲 / Armor Penetration
    pub ap: String,
    /// 射击模式 / Firing mode (SS/SA/BF/FA)
    pub mode: String,
    /// 后坐力补偿 / Recoil compensation
    pub recoil_comp: String,
    /// 弹药容量 / Ammo capacity
    pub ammo: String,
    /// 可用性 / Availability
    pub avail: String,
    /// 价格 / Cost in nuyen
    pub cost: u32,
    pub source: String,
    pub page: String,
}

/// 护甲参考数据 / Armor reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ArmorDefinition {
    pub id: Uuid,
    pub name: String,
    pub category: String,
    /// 护甲值 / Armor rating
    pub armor_value: u8,
    /// 改造容量 / Modification capacity
    pub capacity: String,
    pub avail: String,
    /// 价格 / Cost (can be "Variable(x-y)")
    pub cost: String,
    pub source: String,
    pub page: String,
}

/// 义体改造等级 / Cyberware/Bioware grade
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CyberwareGrade {
    pub id: Uuid,
    pub name: String,
    /// 精粹乘数 / Essence cost multiplier
    pub essence_multiplier: f32,
    /// 价格乘数 / Cost multiplier
    pub cost_multiplier: f32,
    /// 可用性修正 / Availability modifier
    pub avail_modifier: i8,
    pub source: String,
}

/// 义体参考数据 / Cyberware reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CyberwareDefinition {
    pub id: Uuid,
    pub name: String,
    pub category: String,
    /// 基础精粹消耗 / Base essence cost
    pub essence: f32,
    /// 容量 / Capacity
    pub capacity: String,
    pub avail: String,
    pub cost: u32,
    pub source: String,
    pub page: String,
}

/// 生体改造参考数据 / Bioware reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BiowareDefinition {
    pub id: Uuid,
    pub name: String,
    pub category: String,
    pub essence: f32,
    pub capacity: String,
    pub avail: String,
    pub cost: u32,
    pub source: String,
    pub page: String,
}

/// 载具参考数据 / Vehicle reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct VehicleDefinition {
    pub id: Uuid,
    pub name: String,
    pub category: String,
    pub handling: String,
    pub speed: u16,
    pub accel: u8,
    pub body: u8,
    pub armor: u8,
    pub pilot: u8,
    pub sensor: u8,
    pub avail: String,
    pub cost: u32,
    pub source: String,
    pub page: String,
}

/// 通用装备参考数据 / General gear reference data
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GearDefinition {
    pub id: Uuid,
    pub name: String,
    pub category: String,
    pub avail: String,
    pub cost: String,
    pub source: String,
    pub page: String,
}

/// 角色的义体 / Cyberware on a character
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CharacterCyberware {
    pub item_id: Uuid,
    pub name: String,
    pub grade: String,
    /// 实际精粹消耗 / Actual essence cost (base × grade multiplier)
    pub essence_cost: f32,
    /// 实际价格 / Actual cost (base × grade cost multiplier)
    pub nuyen_cost: u32,
}

/// 角色的生体改造 / Bioware on a character
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CharacterBioware {
    pub item_id: Uuid,
    pub name: String,
    pub grade: String,
    pub essence_cost: f32,
    pub nuyen_cost: u32,
}

/// 角色的通用装备项 / Generic gear item on a character
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CharacterGearItem {
    pub item_id: Uuid,
    pub name: String,
    pub category: String,
    pub nuyen_cost: u32,
    pub quantity: u16,
}
