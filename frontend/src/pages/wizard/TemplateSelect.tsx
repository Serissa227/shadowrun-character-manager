import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { CHARACTER_TEMPLATES, randomizeContactNames, type CharacterTemplate } from '../../data/templates'
import { useWizardStore } from '../../stores/wizardStore'
import { createBlankDraft } from '../../types/character'
import { showToast } from '../../components/CyberToast'

interface Props {
  onSelect: () => void
}

export default function TemplateSelect({ onSelect }: Props) {
  const store = useWizardStore()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)

  const handleSelect = (tmpl: CharacterTemplate) => {
    const savedBudget = store.karmaBudget
    const savedRoomId = store.roomId // preserve room before reset
    store.reset()
    store.setKarmaBudget(savedBudget)
    if (savedRoomId) store.setRoomId(savedRoomId) // restore room
    // Randomize contact names (except fixed NPCs like 茶馆陈生)
    const randomizedContacts = tmpl.draft.contacts ? randomizeContactNames([...tmpl.draft.contacts]) : []
    store.update({
      ...tmpl.draft,
      metatype: tmpl.draft.metatype || null,
      contacts: randomizedContacts,
    })
    // Lock all template-provided values so player can't remove them
    const gearNames = new Set<string>()
    for (const w of tmpl.draft.weapons || []) gearNames.add(w.name)
    for (const a of tmpl.draft.armor || []) gearNames.add(a.name)
    for (const g of tmpl.draft.gear || []) gearNames.add(g.name)
    for (const c of tmpl.draft.cyberware || []) gearNames.add(c.name)
    for (const b of tmpl.draft.bioware || []) gearNames.add(b.name)

    useWizardStore.setState({
      baselineAttrs: tmpl.draft.attributes ? { ...tmpl.draft.attributes } : null,
      lockedMetatype: !!tmpl.draft.metatype,
      lockedSkills: new Set((tmpl.draft.skills || []).map(s => s.name)),
      lockedSkillLevels: new Map((tmpl.draft.skills || []).map(s => [s.name, s.level])),
      lockedSpells: new Set((tmpl.draft.spells || []).map(s => s.name)),
      lockedQualities: new Set((tmpl.draft.qualities || []).map(q => q.name)),
      lockedPowers: new Set((tmpl.draft.adept_powers || []).map(p => p.name)),
      lockedComplexForms: new Set((tmpl.draft.complex_forms || []).map((f: any) => f.name)),
      lockedContacts: new Set(randomizedContacts.map(c => c.name)),
      lockedGear: gearNames,
      lockedKnowledgeSkills: new Set((tmpl.draft.knowledge_skills || []).map((k: any) => k.name)),
      lockedNuyenFromKarma: tmpl.draft.nuyen_from_karma || 0,
    })
    onSelect()
  }

  const handleBlank = () => {
    const savedBudget = store.karmaBudget
    const savedRoomId = store.roomId
    store.reset()
    store.setKarmaBudget(savedBudget)
    if (savedRoomId) store.setRoomId(savedRoomId)
    onSelect()
  }

  return (
    <div className="max-h-[85vh] overflow-y-auto pr-1">
      {store.roomId && (
        <button onClick={() => navigate(`/rooms/${store.roomId}`)}
          className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] mb-3 block">
          &larr; 返回房间
        </button>
      )}
      <h2 className="text-xl font-bold mb-1">选择模板</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-6">
        选择预设模板快速开始，或从空白创建。模板基于500 Karma，含免费奖励池。
      </p>

      {/* Blank + Import */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <button onClick={handleBlank}
          className="text-left p-4 rounded-lg border-2 border-dashed border-[var(--color-border)] hover:border-[var(--color-accent)] bg-[var(--color-bg-card)] transition">
          <h3 className="font-bold">空白角色</h3>
          <p className="text-xs text-[var(--color-text-secondary)]">从零开始，完全自定义</p>
        </button>
        <button onClick={() => fileRef.current?.click()}
          className="text-left p-4 rounded-lg border-2 border-dashed border-[var(--color-accent-purple)]/30 hover:border-[var(--color-accent-purple)] bg-[var(--color-bg-card)] transition">
          <h3 className="font-bold text-[var(--color-accent-purple)]">导入 .srm 模板</h3>
          <p className="text-xs text-[var(--color-text-secondary)]">从文件加载角色</p>
        </button>
        <input ref={fileRef} type="file" accept=".srm,.json" className="hidden" onChange={e => {
          const file = e.target.files?.[0]
          if (!file) return
          const reader = new FileReader()
          reader.onload = () => {
            try {
              const data = JSON.parse(reader.result as string)
              const tmpl = data.template || data.character || data
              store.reset()
              store.update({ ...createBlankDraft(), ...tmpl })
              onSelect()
            } catch { showToast('文件格式错误', 'error') }
          }
          reader.readAsText(file)
        }} />
      </div>

      {/* Templates */}
      <div className="grid gap-3">
        {CHARACTER_TEMPLATES.map(tmpl => (
          <button key={tmpl.id} onClick={() => handleSelect(tmpl)}
            className="w-full text-left p-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-[var(--color-accent)] transition">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="font-bold text-lg">{tmpl.name}</h3>
                <p className="text-xs text-[var(--color-text-muted)]">{tmpl.subtitle}</p>
              </div>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] shrink-0">
                ~{tmpl.karmaUsed}K
              </span>
            </div>
            <p className="text-sm text-[var(--color-text-secondary)] mb-2">{tmpl.description}</p>
            <div className="flex flex-wrap gap-1">
              {tmpl.bonuses.map((b, i) => (
                <span key={i} className="text-xs px-2 py-0.5 rounded bg-[var(--color-success)]/10 text-[var(--color-success)]">{b}</span>
              ))}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
