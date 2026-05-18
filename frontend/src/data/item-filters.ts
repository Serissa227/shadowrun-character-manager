/**
 * 物品过滤规则
 * - 车卡时不可获取违禁/军用/稀有物品
 * - 商店中排除不可购买的物品（天然武器、内置配件等）
 *
 * NOTE: Primary filtering now happens server-side via creation_mode parameter.
 * These client-side filters are kept as a safety net / for UI display logic.
 */

/** Categories that are NOT purchasable items (natural attacks, built-in weapons, etc.) */
export const NON_PURCHASABLE_CATEGORIES = new Set([
  'Quality',           // 种族天然攻击 (Bite, Fangs, Claws, Horns)
  'Bio-Weapon',        // 生体武器 (Bone Spike, natural claws)
  'Improvised Weapons', // 临时武器 (Bottle, Fork)
  'Underbarrel Weapons', // 内置配件 (grenade launchers built into rifles)
  'Cyberweapon',       // 义体武器 (purchased via cyberware, not weapon shop)
])

/** Specific weapon names to exclude from shop (zero-cost or non-purchasable) */
export const EXCLUDED_WEAPON_NAMES = new Set([
  'Bite (Infected)', 'Bite (Naga)', 'Bite (Vampire)',
  'Bone Spike I', 'Bone Spike II', 'Bone Spike III',
  'Claws (Bio-Weapon)', 'Claws (Sasquatch)', 'Claws (Shapeshifter)',
  'Digging Claws', 'Electrical Discharge', 'Elemental Body',
  'Fangs', 'Fangs (Bio-Weapon)', 'Functional Tail (Thagomizer)',
  'Goring Horns', 'Flametosser', 'Foot Anchor',
  'Bottle (broken, after first hit)', 'Bottle (unbroken)', 'Fork',
  'Cyberfangs', 'Foot Blade', 'Extreme Cyberimplant',
  'Defiance EX Shocker (Melee Contacts)',
])

/** Gear categories forbidden during character creation */
export const CREATION_FORBIDDEN_GEAR_CATEGORIES = new Set([
  'Custom Cyberdeck Attributes',  // 自制碟板属性模块（违禁品）
  'Cyberdeck Modules',            // 碟板模块（需要碟板才能用）
  'Cyberterminals',               // 赛博终端（古董技术）
  'Drug Grades',                  // 药物等级修饰符（不是实际物品）
  'Custom',                       // 杂项自定义条目
])

/** Check if weapon item should be shown in shop/gear lists */
export function isWeaponPurchasable(item: Record<string, string>): boolean {
  const name = item.name || ''
  const category = item.category || ''
  const cost = parseInt(item.cost) || 0

  // Exclude by category
  if (NON_PURCHASABLE_CATEGORIES.has(category)) return false
  // Exclude by name
  if (EXCLUDED_WEAPON_NAMES.has(name)) return false
  // Exclude zero-cost items (natural attacks, built-in components)
  if (cost <= 0) return false

  return true
}

/** Check if item availability allows it during character creation
 * Custom rules: no Forbidden (F), no Restricted (R)
 */
export function isAvailableAtCreation(avail: string): boolean {
  if (!avail) return true
  // Forbidden and Restricted: not available at creation
  if (avail.includes('F') || avail.includes('R')) return false
  // Check availability rating (number part)
  const num = parseInt(avail.replace(/[^0-9]/g, ''))
  // SR5: availability > 12 is not available at creation
  if (num > 12) return false
  return true
}

/** Categories forbidden during character creation (weapons) */
export const CREATION_FORBIDDEN_CATEGORIES = new Set([
  'Assault Cannons',     // 突击炮
  'Missile Launchers',   // 导弹发射器
  'Grenade Launchers',   // 榴弹发射器 (standalone)
])

/** Check if weapon is available during character creation */
export function isWeaponAvailableAtCreation(item: Record<string, string>): boolean {
  if (!isWeaponPurchasable(item)) return false
  if (!isAvailableAtCreation(item.avail || '')) return false
  if (CREATION_FORBIDDEN_CATEGORIES.has(item.category || '')) return false
  // Exclude 2050 legacy weapons
  if ((item.name || '').includes('(2050)')) return false
  return true
}

/** Check if cyberware/bioware is available during character creation */
export function isAugmentAvailableAtCreation(item: Record<string, string>): boolean {
  if (!isItemPurchasable(item)) return false
  return isAvailableAtCreation(item.avail || '')
}

/** Check if any gear item is available during creation */
export function isGearAvailableAtCreation(item: Record<string, string>): boolean {
  if (!isItemPurchasable(item)) return false
  // Exclude forbidden gear categories
  if (CREATION_FORBIDDEN_GEAR_CATEGORIES.has(item.category || '')) return false
  return isAvailableAtCreation(item.avail || '')
}

/** Universal check: is this item a real purchasable item? */
export function isItemPurchasable(item: Record<string, string>): boolean {
  const name = item.name || ''
  const cost = parseInt(item.cost) || 0
  // Exclude zero-cost items (2050 legacy, natural features, etc.)
  if (cost <= 0) return false
  // Exclude 2050 legacy items
  if (name.includes('(2050)')) return false
  // Exclude empty names
  if (!name.trim()) return false
  return true
}
