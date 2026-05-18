import { useEffect, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useWizardStore, WIZARD_STEPS } from '../../stores/wizardStore'
import { api } from '../../api/client'
import { t } from '../../i18n'
import Layout from '../../components/Layout'
import KarmaSidebar from './KarmaSidebar'
import TemplateSelect from './TemplateSelect'
import StepMetatype from './StepMetatype'
import StepAttributes from './StepAttributes'
import StepSpecial from './StepSpecial'
import StepSkills from './StepSkills'
import StepMagic from './StepMagic'
import StepQualities from './StepQualities'
import StepContacts from './StepContacts'
import StepGear from './StepGear'
import StepBackground from './StepBackground'
import StepSummary from './StepSummary'

const STEP_COMPONENTS = [
  StepMetatype, StepAttributes, StepSpecial, StepSkills, StepMagic,
  StepQualities, StepContacts, StepGear, StepBackground, StepSummary,
]

/** Convert wizard draft to the Character JSON format expected by cs-core */
function draftToCharacter(draft: ReturnType<typeof useWizardStore.getState>['draft']) {
  const id = crypto.randomUUID()
  const now = new Date().toISOString()
  const mt = draft.metatype
  if (!mt) throw new Error('No metatype selected')
  const totalCyberEss = (draft.cyberware || []).reduce((s, c) => s + (c.essence_cost || 0), 0)
    + (draft.bioware || []).reduce((s, b) => s + (b.essence_cost || 0), 0)

  return {
    id, name: draft.name || '未命名角色', alias: draft.alias || '',
    gender: draft.gender || '', birth_date: draft.birth_date || '2051-06-15', current_date: draft.current_date || '2076-12-25T12:00:00',
    metatype: {
      metatype_id: mt.id, metatype_name: mt.name, variant_name: null, karma_cost: mt.karma_cost,
      body: mt.body, agility: mt.agility, reaction: mt.reaction, strength: mt.strength,
      willpower: mt.willpower, logic: mt.logic, intuition: mt.intuition, charisma: mt.charisma,
      edge: mt.edge, magic: mt.magic, resonance: mt.resonance,
    },
    attributes: draft.attributes,
    special_attributes: { edge: draft.edge, magic: draft.magic, resonance: draft.resonance },
    essence: 6.0 - totalCyberEss,
    awakened_type: draft.awakened_type,
    tradition: draft.tradition_name ? { id: crypto.randomUUID(), name: draft.tradition_name, drain_formula: '', spirits: { combat: '', detection: '', health: '', illusion: '', manipulation: '' }, source: '', page: '' } : null,
    skills: draft.skills,
    skill_groups: draft.skill_groups,
    knowledge_skills: draft.knowledge_skills || [],
    spells: draft.spells,
    adept_powers: draft.adept_powers,
    complex_forms: draft.complex_forms,
    qualities: draft.qualities,
    cyberware: draft.cyberware,
    bioware: draft.bioware,
    weapons: draft.weapons,
    armor: draft.armor,
    gear: draft.gear,
    vehicles: draft.vehicles,
    contacts: draft.contacts,
    nuyen_from_karma: draft.nuyen_from_karma,
    nuyen_total: draft.nuyen_from_karma * 2000,
    nuyen_spent: draft.nuyen_spent,
    limits: {
      physical: Math.ceil((draft.attributes.strength * 2 + draft.attributes.body + draft.attributes.reaction) / 3),
      mental: Math.ceil((draft.attributes.logic * 2 + draft.attributes.intuition + draft.attributes.willpower) / 3),
      social: Math.ceil((draft.attributes.charisma * 2 + draft.attributes.willpower + (6.0 - totalCyberEss)) / 3),
    },
    condition_monitors: {
      physical: Math.ceil(draft.attributes.body / 2) + 8,
      stun: Math.ceil(draft.attributes.willpower / 2) + 8,
    },
    initiative: draft.attributes.reaction + draft.attributes.intuition,
    knowledge_points: (draft.attributes.logic + draft.attributes.intuition) * 2,
    black_market_level: 0,
    lifestyle: null, background: draft.background, description: draft.description, notes: '',
    portrait: draft.portrait,
    status: 'Draft', created_at: now, updated_at: now,
  }
}

export default function WizardPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { step, setStep, setRoomId, setKarmaBudget, draft, roomId, breakdown, reset, editingCharId, gearStepLocked, postCreation } = useWizardStore()
  const [submitting, setSubmitting] = useState(false)
  const [showTemplates, setShowTemplates] = useState(!editingCharId && !draft.metatype)

  // Build visible steps: hide gear step for non-GM players editing approved characters
  const visibleSteps = gearStepLocked
    ? WIZARD_STEPS.filter(s => s.key !== 'gear')
    : [...WIZARD_STEPS]
  const visibleComponents = gearStepLocked
    ? STEP_COMPONENTS.filter((_, i) => WIZARD_STEPS[i].key !== 'gear')
    : STEP_COMPONENTS
  // Clamp step to visible range
  const clampedStep = Math.min(step, visibleSteps.length - 1)
  const StepComponent = visibleComponents[clampedStep]

  useEffect(() => {
    const room = searchParams.get('room')
    if (room) {
      setRoomId(room)
      api.getRoom(room).then(r => {
        const base = r.karma_budget || 800
        // If editing existing character, add earned karma
        if (editingCharId) {
          api.characterKarma(editingCharId).then(summary => {
            setKarmaBudget(base + (summary.total_earned || 0))
          }).catch(() => setKarmaBudget(base))
        } else {
          setKarmaBudget(base)
        }
      }).catch(() => {})
    } else if (editingCharId) {
      // Editing without room context, try to get karma anyway
      api.characterKarma(editingCharId).then(summary => {
        setKarmaBudget(800 + (summary.total_earned || 0))
      }).catch(() => {})
    }
  }, [])

  const [submitError, setSubmitError] = useState('')

  const handleSubmit = async () => {
    if (!draft.metatype) { setSubmitError('请先选择种族 Please select a metatype first'); return }
    if (!draft.name.trim()) {
      useWizardStore.getState().update({ name: draft.alias || '未命名角色' })
    }
    setSubmitting(true)
    try {
      const character = draftToCharacter(draft)
      if (editingCharId) {
        // Update existing character
        character.id = editingCharId as `${string}-${string}-${string}-${string}-${string}`
        await api.updateCharacter(editingCharId, character)
        reset()
        navigate(`/character/${editingCharId}`)
      } else {
        // Create new character
        await api.createCharacter(roomId, character)
        reset()
        navigate(roomId ? `/rooms/${roomId}` : '/rooms')
      }
    } catch (e: any) {
      setSubmitError('提交失败: ' + e.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Show template selector for new characters
  if (showTemplates) {
    return (
      <Layout>
        <div className="max-w-3xl mx-auto">
          <TemplateSelect onSelect={() => setShowTemplates(false)} />
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="flex gap-4 max-w-7xl mx-auto pb-8">
        {/* Left: Step Navigator */}
        <div className="w-52 shrink-0">
          <div className="sticky top-20 space-y-1">
            {roomId && (
              <button onClick={() => navigate(`/rooms/${roomId}`)}
                className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-secondary)] transition mb-1">
                &larr; 返回房间
              </button>
            )}
            {editingCharId ? (
              <button onClick={() => { reset(); navigate(`/character/${editingCharId}`) }}
                className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-secondary)] transition mb-2">
                &larr; 取消编辑
              </button>
            ) : (
              <button onClick={() => { setShowTemplates(true) }}
                className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)] hover:text-[var(--color-text-secondary)] transition mb-2">
                &larr; 返回模板
              </button>
            )}
            {visibleSteps.map((s, i) => (
              <button key={s.key} onClick={() => setStep(i)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                  i === clampedStep
                    ? 'bg-[var(--color-accent)] text-black font-bold'
                    : i < clampedStep
                    ? 'text-[var(--color-accent-dim)] hover:bg-[var(--color-bg-tertiary)]'
                    : 'text-[var(--color-text-muted)] hover:bg-[var(--color-bg-tertiary)]'
                }`}>
                <span className="font-mono mr-2 text-xs">{String(i + 1).padStart(2, '0')}</span>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Center: Step Content */}
        <div className="flex-1 min-w-0 overflow-y-auto max-h-[calc(100vh-8rem)]">
          {postCreation && (
            <div className="mb-3 p-3 bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/30 rounded-lg text-[var(--color-warning)] text-sm">
              游戏中编辑模式: 只能增加属性/技能/法术，不能降低。新增优势花费双倍Karma。装备页面已锁定。
            </div>
          )}
          {submitError && (
            <div className="mb-3 p-3 bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/30 rounded-lg text-[var(--color-danger)] text-sm">
              {submitError}
              <button onClick={() => setSubmitError('')} className="ml-2 opacity-60 hover:opacity-100">&times;</button>
            </div>
          )}
          <StepComponent />

          <div className="flex justify-between mt-8 pt-4 border-t border-[var(--color-border)]">
            <button onClick={() => setStep(clampedStep - 1)} disabled={clampedStep === 0}
              className="px-6 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] disabled:opacity-30 transition">
              &larr; {t('wizard.prev')}
            </button>
            {clampedStep < visibleSteps.length - 1 ? (
              <button onClick={() => setStep(clampedStep + 1)}
                className="px-6 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 transition">
                {t('wizard.next')} &rarr;
              </button>
            ) : (
              <button onClick={handleSubmit} disabled={submitting || breakdown.remaining < 0}
                className="px-6 py-2 bg-[var(--color-success)] text-black font-bold rounded-lg hover:opacity-90 disabled:opacity-50 transition">
                {submitting ? '保存中...' : editingCharId ? '保存修改' : t('wizard.submit')}
              </button>
            )}
          </div>
        </div>

        {/* Right: Karma Sidebar */}
        <div className="w-60 shrink-0">
          <KarmaSidebar />
        </div>
      </div>
    </Layout>
  )
}
