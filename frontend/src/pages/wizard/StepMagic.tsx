import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { useWizardStore } from '../../stores/wizardStore'
import { getZh, getDesc } from '../../i18n-game'
import { t } from '../../i18n'
import type { SpellItem } from '../../types/character'

export default function StepMagic() {
  const { draft, update } = useWizardStore()
  const at = draft.awakened_type
  const [dbSpells, setDbSpells] = useState<any[]>([])
  const [dbForms, setDbForms] = useState<any[]>([])
  const [dbPowers, setDbPowers] = useState<any[]>([])
  const [searchSpells, setSearchSpells] = useState('')
  const [searchForms, setSearchForms] = useState('')
  const [searchPowers, setSearchPowers] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => {
    if (at === 'FullMagician' || at === 'AspectedMagician' || at === 'MysticAdept')
      api.searchData('spells').then(r => setDbSpells(r.items))
    if (at === 'Technomancer')
      api.searchData('complexforms').then(r => setDbForms(r.items))
    if (at === 'Adept' || at === 'MysticAdept')
      api.searchData('adept_powers').then(r => setDbPowers(r.items))
  }, [at])

  if (!at) {
    return (
      <div>
        <h2 className="text-xl font-bold mb-1">{t('magic.title')}</h2>
        <p className="text-[var(--color-text-muted)] py-12 text-center">{t('magic.mundaneSkip')}</p>
      </div>
    )
  }

  const canHaveSpells = at === 'FullMagician' || at === 'AspectedMagician' || at === 'MysticAdept'
  const canHavePowers = at === 'Adept' || at === 'MysticAdept'
  const canHaveForms = at === 'Technomancer'
  const spellNames = new Set(draft.spells.map(s => s.name))
  const formNames = new Set(draft.complex_forms.map(f => f.name))
  const powerNames = new Set(draft.adept_powers.map(p => p.name))
  const maxPP = draft.magic ?? 0
  const totalPP = draft.adept_powers.reduce((s, p) => s + p.total_cost, 0)

  const fmt = (table: string, name: string) => {
    const zh = getZh(table, name)
    return zh !== name ? `${zh} (${name})` : name
  }

  const addSpell = (item: any) => {
    if (spellNames.has(item.name)) return
    const spell: SpellItem = {
      id: item.id, name: item.name, category: item.category,
      spell_type: item.spell_type === 'P' ? 'Physical' : item.spell_type === 'M' ? 'Mana' : (item.spell_type || 'Physical'),
      range: item.range || '',
      damage: item.damage || '', duration: item.duration || '', drain: item.drain || '',
    }
    update({ spells: [...draft.spells, spell] })
  }

  const addForm = (item: any) => {
    if (formNames.has(item.name)) return
    update({ complex_forms: [...draft.complex_forms, {
      id: item.id, name: item.name, target: item.target || '',
      duration: item.duration || '', fade: item.fade || '',
    }] })
  }

  const addPower = (item: any) => {
    if (powerNames.has(item.name)) return
    const pts = parseFloat(item.points) || 0.5
    update({ adept_powers: [...draft.adept_powers, { power_id: item.id, name: item.name, level: 1, total_cost: pts }] })
  }

  const lockedSpells = useWizardStore(s => s.lockedSpells)
  const lockedPowers = useWizardStore(s => s.lockedPowers)
  const lockedComplexForms = useWizardStore(s => s.lockedComplexForms)

  /** Render a section: selected list + search + available list */
  const renderSection = (
    title: string, costLabel: string,
    selected: any[], table: string, dbItems: any[],
    search: string, setSearch: (s: string) => void,
    selectedNames: Set<string>,
    addFn: (item: any) => void,
    removeFn: (name: string) => void,
    lockedNames?: Set<string>,
  ) => {
    const filtered = dbItems
      .filter(item => item.category !== 'Enchantments' && item.category !== 'Rituals')
      .filter(item => {
        if (!search) return true
        const zh = getZh(table, item.name)
        return item.name.toLowerCase().includes(search.toLowerCase()) || zh.includes(search)
      })

    return (
      <div className="mb-6">
        <h3 className="font-bold mb-2">{title} ({selected.length}) — {costLabel}</h3>

        {/* Selected items */}
        {selected.length > 0 && (
          <div className="mb-3 space-y-1">
            {selected.map((item: any) => {
              const name = item.name
              const desc = getDesc(table, name)
              const isExp = expandedId === `sel-${table}-${name}`
              const isLocked = lockedNames?.has(name) ?? false
              return (
                <div key={name} className="rounded-lg border border-[var(--color-accent)]/30 bg-[var(--color-accent)]/5 p-2">
                  <div className="flex items-center gap-2">
                    {isLocked ? (
                      <span className="w-6 h-6 rounded text-center text-xs text-[var(--color-text-muted)] flex items-center justify-center shrink-0">&#128274;</span>
                    ) : (
                      <button onClick={() => removeFn(name)}
                        className="text-[var(--color-danger)] hover:bg-[var(--color-danger)]/20 w-6 h-6 rounded text-center text-xs shrink-0">&#10005;</button>
                    )}
                    <span className="flex-1 text-sm font-medium">{fmt(table, name)}</span>
                    {desc && (
                      <button onClick={() => setExpandedId(isExp ? null : `sel-${table}-${name}`)}
                        className="text-[var(--color-accent)] text-xs px-1.5 hover:bg-[var(--color-accent)]/10 rounded shrink-0">?</button>
                    )}
                  </div>
                  {isExp && desc && (
                    <p className="mt-2 text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] p-2.5 rounded leading-relaxed ml-8">{desc}</p>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Search */}
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="搜索..."
          className="w-full px-3 py-2 mb-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />

        {/* Available list */}
        <div className="max-h-48 overflow-y-auto space-y-0.5 pr-1">
          {filtered.map(item => {
            const isSelected = selectedNames.has(item.name)
            const desc = getDesc(table, item.name)
            const isExp = expandedId === item.id
            return (
              <div key={item.id} className={isSelected ? 'opacity-30' : ''}>
                <div className="flex items-center gap-1 px-2 py-1.5 hover:bg-[var(--color-bg-tertiary)] rounded transition">
                  <button onClick={() => addFn(item)} disabled={isSelected} className="flex-1 text-left text-sm">
                    <span className="font-medium">{fmt(table, item.name)}</span>
                    {item.category && <span className="text-[var(--color-text-muted)] text-xs ml-2">{item.category}</span>}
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
      </div>
    )
  }

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('magic.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-6">
        {canHaveSpells && `法术: 每个 5 Karma。`}
        {canHavePowers && `武道力量: ${at === 'Adept' ? '免费' : '5 Karma/点'}。上限 ${maxPP} PP。`}
        {canHaveForms && `复合程式: 每个 4 Karma。`}
      </p>

      {canHaveSpells && renderSection(
        '法术 Spells', `${draft.spells.length} × 5 = ${draft.spells.length * 5} Karma`,
        draft.spells, 'spells', dbSpells,
        searchSpells, setSearchSpells, spellNames, addSpell,
        name => { if (!lockedSpells.has(name)) update({ spells: draft.spells.filter(x => x.name !== name) }) },
        lockedSpells,
      )}

      {canHavePowers && renderSection(
        `武道力量 Adept Powers`, `${totalPP.toFixed(1)} / ${maxPP} PP`,
        draft.adept_powers, 'adept_powers', dbPowers,
        searchPowers, setSearchPowers, powerNames, addPower,
        name => { if (!lockedPowers.has(name)) update({ adept_powers: draft.adept_powers.filter(x => x.name !== name) }) },
        lockedPowers,
      )}

      {canHaveForms && renderSection(
        '复合程式 Complex Forms', `${draft.complex_forms.length} × 4 = ${draft.complex_forms.length * 4} Karma`,
        draft.complex_forms, 'complexforms', dbForms,
        searchForms, setSearchForms, formNames, addForm,
        name => { if (!lockedComplexForms.has(name)) update({ complex_forms: draft.complex_forms.filter(x => x.name !== name) }) },
        lockedComplexForms,
      )}
    </div>
  )
}
