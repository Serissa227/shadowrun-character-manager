import { useWizardStore } from '../../stores/wizardStore'
import type { MetatypeSelection, Attributes } from '../../types/character'
import { t } from '../../i18n'

// Helper to create metatype entry
const M = (id: string, name: string, karma: number, b: number[], a: number[], r: number[], s: number[], w: number[], l: number[], i: number[], c: number[], e: number[]): MetatypeSelection => ({
  id, name, karma_cost: karma,
  body: {min:b[0],max:b[1],aug:b[1]+4}, agility: {min:a[0],max:a[1],aug:a[1]+4},
  reaction: {min:r[0],max:r[1],aug:r[1]+4}, strength: {min:s[0],max:s[1],aug:s[1]+4},
  willpower: {min:w[0],max:w[1],aug:w[1]+4}, logic: {min:l[0],max:l[1],aug:l[1]+4},
  intuition: {min:i[0],max:i[1],aug:i[1]+4}, charisma: {min:c[0],max:c[1],aug:c[1]+4},
  edge: {min:e[0],max:e[1],aug:e[1]}, magic: {min:0,max:6,aug:6}, resonance: {min:0,max:6,aug:6},
})

// ── 基础五大种族 ──
const BASE_METATYPES: MetatypeSelection[] = [
  M('mt-human',    'Human 人类',     0, [1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7]),
  M('mt-elf',      'Elf 精灵',      40, [1,6],[2,7],[1,6],[1,6],[1,6],[1,6],[1,6],[3,8],[1,6]),
  M('mt-dwarf',    'Dwarf 矮人',    50, [3,8],[1,6],[1,5],[3,8],[2,7],[1,6],[1,6],[1,5],[1,6]),
  M('mt-ork',      'Ork 兽人',      50, [4,9],[1,6],[1,6],[3,8],[1,6],[1,5],[1,6],[1,5],[1,6]),
  M('mt-troll',    'Troll 巨魔',    90, [5,10],[1,5],[1,6],[5,10],[1,6],[1,5],[1,5],[1,4],[1,6]),
]

// ── 精灵亚种 ──
const ELF_VARIANTS: MetatypeSelection[] = [
  M('mt-dryad',    '森林精灵 Dryad',       90, [1,6],[2,7],[1,6],[1,5],[1,6],[1,6],[1,6],[3,8],[1,6]),
  M('mt-nocturna', '暗夜精灵 Nocturna',    60, [1,5],[3,8],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7],[1,6]),
  M('mt-wakyambi', '天民 Wakyambi',        70, [1,6],[2,7],[1,6],[1,6],[1,6],[1,5],[2,7],[1,6],[1,6]),
  M('mt-xapiri',   '魂民 Xapiri Thëpë',   80, [1,6],[2,7],[1,6],[1,6],[1,6],[1,5],[1,6],[2,7],[1,6]),
]

// ── 矮人亚种 ──
const DWARF_VARIANTS: MetatypeSelection[] = [
  M('mt-gnome',      '侏儒 Gnome',          50, [1,4],[2,7],[1,6],[1,4],[2,7],[2,7],[1,6],[1,6],[1,6]),
  M('mt-koborokuru', '蜂斗矮人 Koborokuru', 70, [2,7],[1,6],[1,6],[2,7],[2,7],[1,6],[1,6],[1,6],[1,6]),
  M('mt-menehune',   '海岛矮人 Menehune',   50, [2,7],[2,7],[1,5],[2,7],[1,6],[1,6],[1,6],[1,6],[1,6]),
]

// ── 兽人亚种 ──
const ORK_VARIANTS: MetatypeSelection[] = [
  M('mt-hobgoblin', '大地精 Hobgoblin',  40, [3,8],[1,6],[1,6],[2,7],[1,6],[1,5],[1,6],[1,5],[1,6]),
  M('mt-ogre',      '食人魔 Ogre',       40, [4,9],[1,6],[1,5],[3,8],[2,7],[1,5],[1,6],[1,4],[1,6]),
  M('mt-oni',       '大鬼 Oni',          50, [3,8],[2,7],[1,6],[2,7],[1,6],[1,5],[1,6],[2,7],[1,6]),
  M('mt-satyr',     '半羊人 Satyr',      50, [2,7],[1,6],[2,7],[2,7],[1,6],[1,6],[1,6],[1,5],[1,6]),
]

// ── 巨魔亚种 ──
const TROLL_VARIANTS: MetatypeSelection[] = [
  M('mt-cyclops',   '独眼巨人 Cyclops',   100, [5,10],[1,5],[1,6],[6,11],[1,6],[1,4],[1,5],[1,4],[1,6]),
  M('mt-fomorian',  '矮巨人 Fomorian',    100, [4,9],[1,5],[1,6],[5,10],[1,5],[1,4],[1,4],[1,5],[1,6]),
  M('mt-giant',     '巨人 Giant',          90, [5,10],[1,5],[1,5],[5,10],[1,6],[1,5],[1,5],[1,5],[1,6]),
  M('mt-minotaur',  '牛头人 Minotaur',    100, [6,11],[1,5],[1,6],[5,10],[1,6],[1,5],[1,6],[1,4],[1,6]),
]

// ── 独特种族 ──
const UNIQUE_RACES: MetatypeSelection[] = [
  M('mt-centaur',   '半人马 Centaur',      60, [3,8],[1,6],[1,6],[3,8],[1,6],[1,6],[1,5],[1,5],[1,5]),
  M('mt-hanuman',   '哈奴曼 Hanuman',     100, [1,6],[2,7],[1,6],[2,7],[1,6],[1,5],[2,7],[1,5],[1,6]),
  M('mt-naga',      '娜迦 Naga',           95, [3,8],[1,4],[2,7],[4,9],[2,7],[1,6],[1,6],[2,7],[1,5]),
  M('mt-nartaki',   '拿塔奇舞人 Nartaki',  40, [1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7]),
  M('mt-pixie',     '皮克精 Pixie',        70, [1,2],[3,8],[3,8],[1,2],[3,8],[2,7],[2,7],[3,8],[2,7]),
  M('mt-sasquatch', '萨斯科奇人 Sasquatch', 90, [6,11],[1,6],[1,6],[5,10],[1,6],[1,6],[1,6],[1,6],[1,6]),
]

// ── 变形者 ──
const SHAPESHIFTERS: MetatypeSelection[] = [
  M('mt-shift-bov', '变形者·牛/狐 Bovine/Vulpine',       100, [1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7]),
  M('mt-shift-can', '变形者·犬/鹰 Canine/Falconine',     110, [1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7]),
  M('mt-shift-lup', '变形者·狼/马 Lupine/Equine',        120, [1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7]),
  M('mt-shift-pan', '变形者·豹/虎 Pantherine/Tigrine',   150, [1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7]),
  M('mt-shift-urs', '变形者·熊/狮 Ursine/Leonine',       160, [1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[1,6],[2,7]),
]

const ALL_GROUPS = [
  { label: '基础种族', races: BASE_METATYPES },
  { label: '精灵亚种', races: ELF_VARIANTS },
  { label: '矮人亚种', races: DWARF_VARIANTS },
  { label: '兽人亚种', races: ORK_VARIANTS },
  { label: '巨魔亚种', races: TROLL_VARIANTS },
  { label: '独特种族', races: UNIQUE_RACES },
  { label: '变形者', races: SHAPESHIFTERS },
]

export default function StepMetatype() {
  const { draft, update } = useWizardStore()
  const baselineAttrs = useWizardStore(s => s.baselineAttrs)
  const selected = draft.metatype

  const handleSelect = (mt: MetatypeSelection) => {
    // When changing metatype, respect baseline attrs if set (from template)
    const newAttrs: Attributes = {
      body: Math.max(mt.body.min, baselineAttrs?.body ?? mt.body.min),
      agility: Math.max(mt.agility.min, baselineAttrs?.agility ?? mt.agility.min),
      reaction: Math.max(mt.reaction.min, baselineAttrs?.reaction ?? mt.reaction.min),
      strength: Math.max(mt.strength.min, baselineAttrs?.strength ?? mt.strength.min),
      willpower: Math.max(mt.willpower.min, baselineAttrs?.willpower ?? mt.willpower.min),
      logic: Math.max(mt.logic.min, baselineAttrs?.logic ?? mt.logic.min),
      intuition: Math.max(mt.intuition.min, baselineAttrs?.intuition ?? mt.intuition.min),
      charisma: Math.max(mt.charisma.min, baselineAttrs?.charisma ?? mt.charisma.min),
    }
    update({ metatype: mt, attributes: newAttrs, edge: mt.edge.min })
  }

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('meta.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-2">{t('meta.desc')}</p>
      {baselineAttrs && (
        <p className="text-[var(--color-warning)] text-xs mb-4 px-3 py-1.5 bg-[var(--color-warning)]/10 rounded">
          🔒 属性已由模板/角色卡锁定底线，只能增加不能减少
        </p>
      )}

      <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-1">
        {ALL_GROUPS.map(group => (
          <div key={group.label}>
            <h3 className="text-sm font-bold text-[var(--color-text-secondary)] uppercase tracking-wider mb-2 sticky top-0 bg-[var(--color-bg-primary)] py-1 z-10">
              {group.label}
            </h3>
            <div className="grid gap-2">
              {group.races.map(mt => {
                const isSelected = selected?.id === mt.id
                return (
                  <button key={mt.id} onClick={() => handleSelect(mt)}
                    className={`text-left p-3 rounded-lg border transition ${
                      isSelected
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10'
                        : 'border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-[var(--color-accent-dim)]'
                    }`}>
                    <div className="flex items-center justify-between mb-1">
                      <h3 className="font-bold">{mt.name}</h3>
                      <span className={`font-mono text-xs px-2 py-0.5 rounded ${
                        mt.karma_cost === 0 ? 'bg-[var(--color-success)]/20 text-[var(--color-success)]' : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)]'
                      }`}>
                        {mt.karma_cost === 0 ? '免费' : `${mt.karma_cost}K`}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-x-3 gap-y-0.5 text-xs font-mono text-[var(--color-text-muted)]">
                      <span>BOD {mt.body.min}-{mt.body.max}</span>
                      <span>AGI {mt.agility.min}-{mt.agility.max}</span>
                      <span>REA {mt.reaction.min}-{mt.reaction.max}</span>
                      <span>STR {mt.strength.min}-{mt.strength.max}</span>
                      <span>WIL {mt.willpower.min}-{mt.willpower.max}</span>
                      <span>LOG {mt.logic.min}-{mt.logic.max}</span>
                      <span>INT {mt.intuition.min}-{mt.intuition.max}</span>
                      <span>CHA {mt.charisma.min}-{mt.charisma.max}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
