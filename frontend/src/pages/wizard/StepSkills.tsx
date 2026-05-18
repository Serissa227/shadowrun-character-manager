import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { useWizardStore } from '../../stores/wizardStore'
import { skillCost } from '../../stores/karmaCalc'
import { getSkillZh, getSkillDesc, SKILL_CATEGORY_ZH } from '../../i18n-game'
import { t } from '../../i18n'

interface SkillData { id: string; name: string; attribute: string; category: string; skill_group: string }

export default function StepSkills() {
  const { draft, update } = useWizardStore()
  const [allSkills, setAllSkills] = useState<SkillData[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [showDesc, setShowDesc] = useState<string | null>(null)

  useEffect(() => {
    api.searchData('skills').then(res => {
      setAllSkills(res.items
        .filter(s => ['Combat Active', 'Physical Active', 'Social Active', 'Magical Active', 'Technical Active', 'Vehicle Active', 'Resonance Active'].includes(s.category))
        .map(s => ({ id: s.id, name: s.name, attribute: s.attribute, category: s.category, skill_group: s.skill_group || '' }))
        .sort((a, b) => a.name.localeCompare(b.name)))
    })
  }, [])

  const categories = [...new Set(allSkills.map(s => s.category))].sort()
  const filtered = allSkills.filter(s =>
    (filter === 'all' || s.category === filter) &&
    (search === '' || s.name.toLowerCase().includes(search.toLowerCase()) || getSkillZh(s.name).includes(search)))
  const selectedMap = new Map(draft.skills.map(s => [s.name, s]))

  const lockedSkills = useWizardStore(s => s.lockedSkills)

  const toggleSkill = (skill: SkillData) => {
    if (selectedMap.has(skill.name)) {
      // Cannot remove locked skills (from template)
      if (lockedSkills.has(skill.name)) return
      update({ skills: draft.skills.filter(s => s.name !== skill.name) })
    } else {
      update({ skills: [...draft.skills, { skill_id: skill.id, name: skill.name, level: 1, specialization: null }] })
    }
  }

  const lockedLevels = useWizardStore(s => s.lockedSkillLevels)

  const setLevel = (name: string, level: number) => {
    const floor = lockedLevels.get(name) ?? 1
    update({ skills: draft.skills.map(s => s.name === name ? { ...s, level: Math.max(floor, Math.min(6, level)) } : s) })
  }

  const totalSkillKarma = draft.skills.reduce((sum, s) => sum + skillCost(0, s.level), 0)
  const specCount = draft.skills.filter(s => s.specialization).length

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('skills.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-2">{t('skills.desc')}</p>
      <p className="text-[var(--color-accent)] text-sm font-mono mb-4">
        {t('skills.cost')}: {totalSkillKarma} + {t('skills.specs')}: {specCount * 7} = {totalSkillKarma + specCount * 7} Karma
      </p>

      {/* Selected */}
      {draft.skills.length > 0 && (
        <div className="mb-6 space-y-1.5">
          <h3 className="text-sm font-bold text-[var(--color-text-secondary)]">{t('skills.selected')} ({draft.skills.length})</h3>
          {draft.skills.map(s => {
            const zhName = getSkillZh(s.name)
            const desc = getSkillDesc(s.name)
            const isLocked = useWizardStore.getState().lockedSkills.has(s.name)
            return (
              <div key={s.name} className="bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-accent)]/30 p-2">
                <div className="flex items-center gap-2">
                  {isLocked ? (
                    <span className="w-6 h-6 rounded text-center text-xs text-[var(--color-text-muted)] flex items-center justify-center">🔒</span>
                  ) : (
                    <button onClick={() => toggleSkill({ id: s.skill_id, name: s.name, attribute: '', category: '', skill_group: '' })}
                      className="text-[var(--color-danger)] hover:bg-[var(--color-danger)]/20 w-6 h-6 rounded text-center text-xs">✕</button>
                  )}
                  <button onClick={() => setShowDesc(showDesc === s.name ? null : s.name)} className="flex-1 text-left text-sm">
                    <span className="font-medium">{zhName !== s.name ? `${zhName} (${s.name})` : s.name}</span>
                    {desc && <span className="text-[var(--color-accent)] text-xs ml-1">?</span>}
                  </button>
                  <div className="flex items-center gap-0.5">
                    {[1,2,3,4,5,6].map(lv => (
                      <button key={lv} onClick={() => setLevel(s.name, lv)}
                        className={`w-7 h-7 rounded text-xs font-mono font-bold transition ${
                          lv <= s.level ? 'bg-[var(--color-accent)] text-black' : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-muted)] hover:bg-[var(--color-accent)]/30'
                        }`}>{lv}</button>
                    ))}
                  </div>
                  <span className="font-mono text-xs text-[var(--color-text-secondary)] w-12 text-right">{skillCost(0, s.level)}K</span>
                </div>
                {showDesc === s.name && desc && (
                  <p className="mt-1.5 text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] p-2 rounded ml-8">{desc}</p>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Search */}
      <div className="flex gap-2 mb-3">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('skills.search')}
          className="flex-1 px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
        <select value={filter} onChange={e => setFilter(e.target.value)}
          className="px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)]">
          <option value="all">{t('skills.all')}</option>
          {categories.map(c => <option key={c} value={c}>{SKILL_CATEGORY_ZH[c] || c}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-0.5 max-h-72 overflow-y-auto pr-1">
        {filtered.map(s => {
          const isSelected = selectedMap.has(s.name)
          const zhName = getSkillZh(s.name)
          return (
            <button key={s.id} onClick={() => toggleSkill(s)}
              className={`text-left px-3 py-1.5 rounded text-sm transition ${
                isSelected ? 'bg-[var(--color-accent)]/20 text-[var(--color-accent)]' : 'hover:bg-[var(--color-bg-tertiary)] text-[var(--color-text-primary)]'
              }`}>
              <span>{zhName !== s.name ? `${zhName} (${s.name})` : s.name}</span>
              <span className="text-[var(--color-text-muted)] text-xs ml-1">[{s.attribute}]</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
