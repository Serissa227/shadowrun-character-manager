// ── Character data model (mirrors cs-core Rust types) ──

export interface Attributes {
  body: number
  agility: number
  reaction: number
  strength: number
  willpower: number
  logic: number
  intuition: number
  charisma: number
}

export interface AttributeRange {
  min: number
  max: number
  aug: number
}

export interface MetatypeSelection {
  id: string
  name: string
  karma_cost: number
  body: AttributeRange
  agility: AttributeRange
  reaction: AttributeRange
  strength: AttributeRange
  willpower: AttributeRange
  logic: AttributeRange
  intuition: AttributeRange
  charisma: AttributeRange
  edge: AttributeRange
  magic: AttributeRange
  resonance: AttributeRange
}

export type AwakenedType = 'FullMagician' | 'AspectedMagician' | 'Adept' | 'MysticAdept' | 'Technomancer' | null

export interface CharacterSkill {
  skill_id: string
  name: string
  level: number
  specialization: string | null
}

export interface CharacterSkillGroup {
  name: string
  level: number
}

export interface CharacterQuality {
  quality_id: string
  name: string
  karma_cost: number // positive = costs karma, negative = grants karma
  category: 'Positive' | 'Negative'
  notes: string | null
}

export interface Contact {
  name: string
  loyalty: number
  connection: number
  description: string
}

export interface CyberwareItem {
  item_id: string
  name: string
  grade: string
  essence_cost: number
  nuyen_cost: number
}

export interface GearItem {
  item_id: string
  name: string
  category: string
  nuyen_cost: number
  quantity: number
}

export interface SpellItem {
  id: string
  name: string
  category: string
  spell_type: string
  range: string
  damage: string
  duration: string
  drain: string
}

export interface AdeptPowerItem {
  power_id: string
  name: string
  level: number
  total_cost: number // power points
}

export interface ComplexFormItem {
  id: string
  name: string
  target: string
  duration: string
  fade: string
}

export interface KnowledgeSkill {
  name: string
  category: 'Academic' | 'Interest' | 'Language' | 'Professional' | 'Street'
  level: number
}

// ── Draft character (used during creation wizard) ──

export interface CharacterDraft {
  name: string
  alias: string
  /** 性别（自由文本）/ Gender (free text) */
  gender: string
  /** 出生日期（游戏内）/ Birth date in game world */
  birth_date: string
  /** 当前游戏日期 / Current in-game date */
  current_date: string
  metatype: MetatypeSelection | null
  attributes: Attributes
  edge: number
  magic: number | null
  resonance: number | null
  awakened_type: AwakenedType
  tradition_name: string | null
  skills: CharacterSkill[]
  skill_groups: CharacterSkillGroup[]
  spells: SpellItem[]
  adept_powers: AdeptPowerItem[]
  complex_forms: ComplexFormItem[]
  qualities: CharacterQuality[]
  contacts: Contact[]
  cyberware: CyberwareItem[]
  bioware: CyberwareItem[]
  weapons: GearItem[]
  armor: GearItem[]
  gear: GearItem[]
  vehicles: GearItem[]
  knowledge_skills: KnowledgeSkill[]
  nuyen_from_karma: number
  nuyen_spent: number
  background: string
  description: string
  /** 角色立绘 base64 data URL */
  portrait: string | null
}

export function createBlankDraft(): CharacterDraft {
  return {
    name: '',
    alias: '',
    gender: '',
    birth_date: '2051-06-15',  // Default ~25 years old
    current_date: '2076-12-25T12:00:00',
    metatype: null,
    attributes: { body: 1, agility: 1, reaction: 1, strength: 1, willpower: 1, logic: 1, intuition: 1, charisma: 1 },
    edge: 1,
    magic: null,
    resonance: null,
    awakened_type: null,
    tradition_name: null,
    skills: [],
    skill_groups: [],
    spells: [],
    adept_powers: [],
    complex_forms: [],
    qualities: [],
    contacts: [],
    cyberware: [],
    bioware: [],
    weapons: [],
    armor: [],
    gear: [],
    vehicles: [],
    knowledge_skills: [],
    nuyen_from_karma: 0,
    nuyen_spent: 0,
    background: '',
    description: '',
    portrait: null,
  }
}

// ── Attribute names (bilingual) ──
export const ATTR_LABELS: Record<keyof Attributes, { zh: string; en: string }> = {
  body:      { zh: '体质', en: 'BOD' },
  agility:   { zh: '敏捷', en: 'AGI' },
  reaction:  { zh: '反应', en: 'REA' },
  strength:  { zh: '力量', en: 'STR' },
  willpower: { zh: '意志', en: 'WIL' },
  logic:     { zh: '逻辑', en: 'LOG' },
  intuition: { zh: '直觉', en: 'INT' },
  charisma:  { zh: '魅力', en: 'CHA' },
}

export const AWAKENED_TYPES = [
  { value: null, label: '凡俗 Mundane', karma: 0 },
  { value: 'Adept' as const, label: '武道家 Adept', karma: 20 },
  { value: 'AspectedMagician' as const, label: '专精法师 Aspected Magician', karma: 15 },
  { value: 'FullMagician' as const, label: '完全法师 Full Magician', karma: 30 },
  { value: 'MysticAdept' as const, label: '奥术修士 Mystic Adept', karma: 35 },
  { value: 'Technomancer' as const, label: '超链者 Technomancer', karma: 15 },
]
