import type { CharacterDraft, Attributes, AttributeRange } from '../types/character'

/**
 * 业力计算器 / Karma Calculator
 * Mirrors cs-core/src/karma/calculator.rs exactly
 */

/** Attribute cost: sum of (level × 5) for each level from (from+1) to to */
export function attributeCost(from: number, to: number): number {
  if (to <= from) return 0
  let cost = 0
  for (let lv = from + 1; lv <= to; lv++) cost += lv * 5
  return cost
}

/** Skill cost: sum of (level × 2) for each level */
export function skillCost(from: number, to: number): number {
  if (to <= from) return 0
  let cost = 0
  for (let lv = from + 1; lv <= to; lv++) cost += lv * 2
  return cost
}

/** Skill group cost: sum of (level × 5) for each level */
export function skillGroupCost(from: number, to: number): number {
  if (to <= from) return 0
  let cost = 0
  for (let lv = from + 1; lv <= to; lv++) cost += lv * 5
  return cost
}

/** Awakened type karma cost */
export function awakenedTypeCost(type: string | null): number {
  switch (type) {
    case 'FullMagician': return 30
    case 'AspectedMagician': return 15
    case 'Adept': return 20
    case 'MysticAdept': return 35
    case 'Technomancer': return 15
    default: return 0
  }
}

/** Full karma breakdown */
export interface KarmaBreakdown {
  budget: number
  metatype: number
  coreAttributes: number
  edge: number
  magicOrResonance: number
  awakenedType: number
  skills: number
  skillGroups: number
  specializations: number
  spells: number
  complexForms: number
  adeptPowers: number
  positiveQualities: number
  negativeQualities: number
  contacts: number
  nuyenConversion: number
  totalSpent: number
  remaining: number
}

/**
 * @param postCreationQualityNames — names of qualities that existed at creation time.
 *   Any NEW qualities added after creation cost double karma.
 *   Removing negative qualities also costs double their refund.
 */
export function calcBreakdown(d: CharacterDraft, budget: number = 800, postCreationQualityNames?: Set<string>): KarmaBreakdown {
  const mt = d.metatype

  // Metatype
  const metatype = mt?.karma_cost ?? 0

  // Core attributes
  let coreAttributes = 0
  if (mt) {
    const attrKeys: (keyof Attributes)[] = ['body', 'agility', 'reaction', 'strength', 'willpower', 'logic', 'intuition', 'charisma']
    for (const key of attrKeys) {
      const range = mt[key] as AttributeRange
      coreAttributes += attributeCost(range.min, d.attributes[key])
    }
  }

  // Edge
  const edgeMin = mt?.edge.min ?? 1
  const edge = attributeCost(edgeMin, d.edge)

  // Magic / Resonance
  let magicOrResonance = 0
  if (d.magic != null && d.magic > 0) {
    magicOrResonance = attributeCost(1, d.magic)
  }
  if (d.resonance != null && d.resonance > 0) {
    magicOrResonance = attributeCost(1, d.resonance)
  }

  // Awakened type
  const awakenedType = awakenedTypeCost(d.awakened_type)

  // Skills
  let skills = 0
  for (const s of d.skills) {
    skills += skillCost(0, s.level)
  }

  // Skill groups
  let skillGroups = 0
  for (const g of d.skill_groups) {
    skillGroups += skillGroupCost(0, g.level)
  }

  // Specializations
  const specializations = d.skills.filter(s => s.specialization).length * 7

  // Spells: 5 each
  const spells = d.spells.length * 5

  // Complex forms: 4 each
  const complexForms = d.complex_forms.length * 4

  // Adept powers (only Mystic Adept pays karma; pure Adept free)
  let adeptPowers = 0
  if (d.awakened_type === 'MysticAdept') {
    const totalPoints = d.adept_powers.reduce((sum, p) => sum + (p.total_cost ?? 0), 0)
    adeptPowers = Math.ceil(totalPoints * 5)
  }

  // Qualities (new qualities added post-creation cost double)
  const positiveQualities = d.qualities
    .filter(q => q.karma_cost > 0)
    .reduce((sum, q) => {
      const isNew = postCreationQualityNames && !postCreationQualityNames.has(q.name)
      return sum + q.karma_cost * (isNew ? 2 : 1)
    }, 0)
  const negativeQualities = d.qualities
    .filter(q => q.karma_cost < 0)
    .reduce((sum, q) => sum + Math.abs(q.karma_cost), 0)

  // Contacts
  const contacts = d.contacts.reduce((sum, c) => sum + (c.loyalty ?? 0) + (c.connection ?? 0), 0)

  // Nuyen
  const nuyenConversion = d.nuyen_from_karma

  const gross = metatype + coreAttributes + edge + magicOrResonance + awakenedType
    + skills + skillGroups + specializations + spells + complexForms + adeptPowers
    + positiveQualities + contacts + nuyenConversion
  const totalSpent = Math.max(0, gross - negativeQualities)
  const remaining = budget - totalSpent

  return {
    budget,
    metatype, coreAttributes, edge, magicOrResonance, awakenedType,
    skills, skillGroups, specializations,
    spells, complexForms, adeptPowers,
    positiveQualities, negativeQualities,
    contacts, nuyenConversion,
    totalSpent, remaining,
  }
}
