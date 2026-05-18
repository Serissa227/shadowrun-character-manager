import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { useWizardStore } from '../../stores/wizardStore'
import { useAuthStore } from '../../stores/authStore'
import { t } from '../../i18n'
import { getZh, getDesc } from '../../i18n-game'
import { isWeaponAvailableAtCreation, isAugmentAvailableAtCreation, isGearAvailableAtCreation } from '../../data/item-filters'
import type { GearItem, CyberwareItem } from '../../types/character'

const GEAR_TABS = [
  { key: 'weapons', label: '武器' },
  { key: 'armor', label: '护甲' },
  { key: 'cyberware', label: '义体' },
  { key: 'bioware', label: '生体改造' },
  { key: 'vehicles', label: '载具' },
  { key: 'gear', label: '其他装备' },
] as const

/** Grouped gear subcategories for the wizard */
const GEAR_GROUPS: { label: string; categories: string[] }[] = [
  { label: '通讯 Comms', categories: ['Commlinks', 'Commlink Accessories', 'Commlink Apps', 'Communications and Countermeasures'] },
  { label: '电子 Electronics', categories: ['Electronics Accessories', 'Electronic Modification', 'Electronic Parts', 'Sensors', 'Sensor Functions', 'Sensor Housings'] },
  { label: '碟板 Decking', categories: ['Cyberdecks', 'Hacking Programs', 'Common Programs', 'Software', 'Software Tweaks'] },
  { label: '自动软件 Softs', categories: ['Autosofts', 'Skillsofts', 'Booster Chips'] },
  { label: 'RCC', categories: ['Rigger Command Consoles'] },
  { label: '弹药 Ammo', categories: ['Ammunition', 'Explosives'] },
  { label: '医疗 Medical', categories: ['Biotech'] },
  { label: '化学 Chemical', categories: ['Chemicals', 'Drugs', 'Toxins'] },
  { label: '魔法 Magic', categories: ['Foci', 'Formulae', 'Magical Compounds', 'Magical Supplies', 'Magical Plants', 'Alchemical Preperations', 'Alchemical Tools'] },
  { label: '安防 Security', categories: ['Security Devices', 'Breaking and Entering Gear', 'RFID Tags'] },
  { label: '工具 Tools', categories: ['Tools', 'Tools of the Trade'] },
  { label: '视觉 Vision', categories: ['Vision Devices', 'Vision Enhancements'] },
  { label: '音频 Audio', categories: ['Audio Devices', 'Audio Enhancements'] },
  { label: '生存 Survival', categories: ['Survival Gear', 'Grapple Gun'] },
  { label: '伪装 Disguise', categories: ['Disguises', 'Appearance Modification', 'Tailored Perfume/Cologne'] },
  { label: '身份 ID', categories: ['ID/Credsticks', 'Currency'] },
  { label: '纳米 Nano', categories: ['Nanogear'] },
  { label: '日常 Daily', categories: ['Food', 'Housewares', 'Entertainment', 'Musical Instruments', 'Printing'] },
  { label: '矩阵配件 Matrix', categories: ['Matrix Accessories', 'Commlink/Cyberdeck Form Factors', 'PI-Tac', 'PI-Tac Programs'] },
  { label: '其他 Other', categories: ['Miscellany', 'Contracts/Upkeep', 'Services', 'Reporter Gear', 'Critter Gear', 'Animals', 'Metatype-Specific', 'Paydata', 'BTLs', 'Extraction Devices', 'Armor Enhancements', 'Tir Tairngire Beverages'] },
]

function GearList({ items, tab, onAdd }: { items: any[]; tab: string; onAdd: (item: any) => void }) {
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const isGm = useAuthStore.getState().isGmOrAbove()

  return (
    <div className="max-h-64 overflow-y-auto space-y-0.5">
      {items.map(item => {
        const cost = parseInt(item.cost) || 0
        const ess = parseFloat(item.ess) || 0
        const zhName = getZh(tab, item.name)
        const desc = getDesc(tab, item.name)
        const isExp = expandedId === item.id
        return (
          <div key={item.id}>
            <div className="flex items-center gap-1 px-2 py-1.5 hover:bg-[var(--color-bg-tertiary)] rounded transition">
              <button onClick={() => onAdd(item)} className="flex-1 text-left text-xs">
                <span className="font-medium">{zhName !== item.name ? `${zhName} (${item.name})` : item.name}</span>
                <span className="text-[var(--color-text-muted)] ml-2">
                  {isGm && cost > 0 ? `${cost.toLocaleString()}¥` : ''}
                  {isGm && ess > 0 ? ` | ${ess}E` : ''}
                  {item.damage ? ` | ${item.damage}` : ''}
                  {item.armor_value && item.armor_value !== '0' ? ` | 护甲 ${item.armor_value}` : ''}
                </span>
              </button>
              {desc && (
                <button onClick={e => { e.stopPropagation(); setExpandedId(isExp ? null : item.id) }}
                  className="text-[var(--color-accent)] text-xs px-1.5 py-0.5 hover:bg-[var(--color-accent)]/10 rounded shrink-0">?</button>
              )}
            </div>
            {isExp && desc && (
              <p className="text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] px-3 py-2 rounded mx-2 mb-1 leading-relaxed">{desc}</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function StepGear() {
  const { draft, update } = useWizardStore()
  const [tab, setTab] = useState<string>('weapons')
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<any[]>([])

  // Gear subcategory state
  const [gearSubcategories, setGearSubcategories] = useState<{ name: string; count: number }[]>([])
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('')

  // Load subcategories when gear tab is selected
  useEffect(() => {
    if (tab === 'gear') {
      api.listCategories('gear').then(r => setGearSubcategories(r.categories)).catch(() => setGearSubcategories([]))
    } else {
      setGearSubcategories([])
      setSelectedSubcategory('')
    }
  }, [tab])

  useEffect(() => {
    // Gear tab requires subcategory selection (too many items)
    if (tab === 'gear' && !selectedSubcategory && !search) {
      setItems([])
      return
    }
    const category = (tab === 'gear' && selectedSubcategory) ? selectedSubcategory : undefined
    api.searchData(tab, search || '', category, undefined, { creation_mode: true }).then(r => {
      // Backend does most filtering via creation_mode, but apply client-side safety checks
      const filtered = r.items.filter(item => {
        if (tab === 'weapons') return isWeaponAvailableAtCreation(item)
        if (tab === 'cyberware' || tab === 'bioware') return isAugmentAvailableAtCreation(item)
        if (tab === 'armor' || tab === 'gear' || tab === 'vehicles') return isGearAvailableAtCreation(item)
        return true
      })
      setItems(filtered)
    })
  }, [tab, search, selectedSubcategory])

  const maxKarma = 200
  const nuyenBudget = draft.nuyen_from_karma * 2000
  const totalSpent = draft.nuyen_spent

  const setNuyenKarma = (val: number) => {
    update({ nuyen_from_karma: Math.max(0, Math.min(maxKarma, val)) })
  }

  const addGearItem = (item: any) => {
    const cost = parseInt(item.cost) || 0
    const gearItem: GearItem = {
      item_id: item.id, name: item.name, category: item.category || tab, nuyen_cost: cost, quantity: 1,
    }

    if (tab === 'cyberware') {
      const ess = parseFloat(item.ess) || 0
      const cyber: CyberwareItem = { item_id: item.id, name: item.name, grade: 'Standard', essence_cost: ess, nuyen_cost: cost }
      update({ cyberware: [...draft.cyberware, cyber], nuyen_spent: draft.nuyen_spent + cost })
    } else if (tab === 'bioware') {
      const ess = parseFloat(item.ess) || 0
      const bio: CyberwareItem = { item_id: item.id, name: item.name, grade: 'Standard', essence_cost: ess, nuyen_cost: cost }
      update({ bioware: [...draft.bioware, bio], nuyen_spent: draft.nuyen_spent + cost })
    } else {
      const key = tab as keyof typeof draft
      const list = (draft[key] as GearItem[]) || []
      update({ [key]: [...list, gearItem], nuyen_spent: draft.nuyen_spent + cost })
    }
  }

  // Check if a gear item is locked (from existing character / template)
  const lockedGear = useWizardStore.getState().lockedGear || new Set<string>()

  const removeGear = (listKey: string, index: number) => {
    const list = (draft[listKey as keyof typeof draft] as any[]) || []
    const removed = list[index]
    // Prevent removing locked items
    if (removed && lockedGear.has(removed.name)) return
    const cost = removed?.nuyen_cost || 0
    update({
      [listKey]: list.filter((_, i) => i !== index),
      nuyen_spent: Math.max(0, draft.nuyen_spent - cost),
    })
  }

  // All purchased items
  const allPurchased: { key: string; label: string; items: any[] }[] = [
    { key: 'weapons', label: 'Weapons', items: draft.weapons },
    { key: 'armor', label: 'Armor', items: draft.armor },
    { key: 'cyberware', label: 'Cyberware', items: draft.cyberware },
    { key: 'bioware', label: 'Bioware', items: draft.bioware },
    { key: 'vehicles', label: 'Vehicles', items: draft.vehicles },
    { key: 'gear', label: 'Other', items: draft.gear },
  ]

  const totalEssence = draft.cyberware.reduce((s, c) => s + c.essence_cost, 0)
    + draft.bioware.reduce((s, b) => s + b.essence_cost, 0)

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('gear.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-4">{t('gear.desc')}</p>

      {/* Karma → Nuyen converter */}
      <div className="p-4 bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)] mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium">{t('gear.karmaToNuyen')}</span>
          <span className="font-mono text-lg">
            <span className="text-[var(--color-accent)]">{draft.nuyen_from_karma}</span> K
            = <span className="text-[var(--color-warning)]">{nuyenBudget.toLocaleString()}</span>¥
          </span>
        </div>
        <input type="range" min={0} max={maxKarma} value={draft.nuyen_from_karma}
          onChange={e => setNuyenKarma(+e.target.value)}
          className="w-full accent-[var(--color-accent)]" />
        <div className="flex justify-between text-xs text-[var(--color-text-muted)] mt-1">
          <span>{t('gear.spent')}: {totalSpent.toLocaleString()}¥</span>
          <span>{t('gear.remaining')}: {(nuyenBudget - totalSpent).toLocaleString()}¥</span>
          <span className={totalEssence > 6.0 ? 'text-[var(--color-danger)] font-bold' : ''}>{t('gear.essenceUsed')}: {totalEssence.toFixed(1)} / 6.0{totalEssence > 6.0 ? ' !!!' : ''}</span>
        </div>
      </div>

      {/* Purchased items summary */}
      {allPurchased.some(g => g.items.length > 0) && (
        <div className="mb-4 space-y-1">
          {allPurchased.filter(g => g.items.length > 0).map(g => (
            <div key={g.key}>
              <div className="text-xs text-[var(--color-text-secondary)] font-bold">{g.label}</div>
              {g.items.map((item, i) => {
                const isLocked = lockedGear.has(item.name)
                return (
                  <div key={i} className="flex items-center justify-between pl-3 py-0.5 text-xs">
                    <span>{item.name} {isLocked && <span className="text-[var(--color-text-muted)]">[locked]</span>}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[var(--color-text-muted)]">{(item.nuyen_cost || 0).toLocaleString()}¥</span>
                      {'essence_cost' in item && item.essence_cost > 0 && (
                        <span className="font-mono text-[var(--color-danger)]">-{item.essence_cost}E</span>
                      )}
                      {!isLocked && (
                        <button onClick={() => removeGear(g.key, i)} className="text-[var(--color-danger)]">&times;</button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      )}

      {/* Shop tabs */}
      <div className="flex gap-1 mb-3 border-b border-[var(--color-border)] overflow-x-auto">
        {GEAR_TABS.map(t => (
          <button key={t.key} onClick={() => { setTab(t.key); setSearch(''); setSelectedSubcategory('') }}
            className={`px-3 py-1.5 text-xs whitespace-nowrap transition ${
              tab === t.key ? 'text-[var(--color-accent)] border-b-2 border-[var(--color-accent)]' : 'text-[var(--color-text-secondary)]'
            }`}>{t.label}</button>
        ))}
      </div>

      {/* Gear subcategory selector */}
      {tab === 'gear' && gearSubcategories.length > 0 && (
        <div className="mb-2">
          <div className="flex flex-wrap gap-1">
            {GEAR_GROUPS.map(group => {
              const count = gearSubcategories.filter(c => group.categories.includes(c.name)).reduce((s, c) => s + c.count, 0)
              if (count === 0) return null
              const isActive = group.categories.includes(selectedSubcategory)
              return (
                <div key={group.label} className="relative group">
                  <button className={`px-2 py-0.5 rounded text-xs transition ${
                    isActive
                      ? 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] border border-[var(--color-accent)]'
                      : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] border border-transparent hover:border-[var(--color-border)]'
                  }`}>
                    {group.label}
                  </button>
                  <div className="absolute z-20 left-0 top-full mt-0.5 hidden group-hover:block bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-lg shadow-lg min-w-[200px] py-1 max-h-60 overflow-y-auto">
                    {group.categories.map(cat => {
                      const catInfo = gearSubcategories.find(c => c.name === cat)
                      if (!catInfo) return null
                      return (
                        <button key={cat} onClick={() => setSelectedSubcategory(cat)}
                          className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[var(--color-bg-tertiary)] transition ${
                            selectedSubcategory === cat ? 'text-[var(--color-accent)] font-bold' : 'text-[var(--color-text-secondary)]'
                          }`}>
                          {cat} ({catInfo.count})
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
          {selectedSubcategory && (
            <div className="mt-1 flex items-center gap-1">
              <span className="text-xs text-[var(--color-accent)]">{selectedSubcategory}</span>
              <button onClick={() => setSelectedSubcategory('')} className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)]">&times; 清除</button>
            </div>
          )}
        </div>
      )}

      <input value={search} onChange={e => setSearch(e.target.value)}
        placeholder={t('gear.search')}
        className="w-full px-3 py-2 mb-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />

      {tab === 'gear' && !selectedSubcategory && !search ? (
        <div className="text-center py-6 text-[var(--color-text-muted)] text-sm">
          请先选择装备分类，或使用搜索
        </div>
      ) : (
        <GearList items={items} tab={tab} onAdd={addGearItem} />
      )}
    </div>
  )
}
