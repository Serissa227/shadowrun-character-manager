import { create } from 'zustand'
import { type CharacterDraft, createBlankDraft } from '../types/character'
import { calcBreakdown, type KarmaBreakdown } from './karmaCalc'

export const WIZARD_STEPS = [
  { key: 'metatype',   label: '种族 Metatype' },
  { key: 'attributes', label: '属性 Attributes' },
  { key: 'special',    label: '特殊属性 Special' },
  { key: 'skills',     label: '技能 Skills' },
  { key: 'magic',      label: '法术/力量 Magic' },
  { key: 'qualities',  label: '优劣势 Qualities' },
  { key: 'contacts',   label: '人脉 Contacts' },
  { key: 'gear',       label: '装备 Gear' },
  { key: 'background', label: '背景 Background' },
  { key: 'summary',    label: '总览 Summary' },
] as const

interface WizardState {
  step: number
  draft: CharacterDraft
  breakdown: KarmaBreakdown
  roomId: string | null
  karmaBudget: number
  editingCharId: string | null
  /** Template/edit baseline: attributes cannot go below these values */
  baselineAttrs: import('../types/character').Attributes | null
  /** If true, metatype was set by template and cannot be changed */
  lockedMetatype: boolean
  /** Names of locked items (from template/existing char, cannot be removed) */
  lockedSkills: Set<string>
  /** Minimum level for locked skills */
  lockedSkillLevels: Map<string, number>
  lockedSpells: Set<string>
  lockedQualities: Set<string>
  lockedPowers: Set<string>
  lockedContacts: Set<string>
  /** Names of locked gear items (from existing character, cannot be removed) */
  lockedComplexForms: Set<string>
  lockedGear: Set<string>
  lockedKnowledgeSkills: Set<string>
  /** If true, the gear step is completely locked (character is approved/in-play) */
  gearStepLocked: boolean
  /** Locked nuyen_from_karma baseline from template */
  lockedNuyenFromKarma: number
  /** If true, character is post-creation (Submitted/Approved/InPlay) — add-only, double karma for qualities */
  postCreation: boolean
  /** Baseline special attrs for post-creation mode (cannot go below) */
  baselineEdge: number
  baselineMagic: number | null
  baselineResonance: number | null

  setStep: (step: number) => void
  nextStep: () => void
  prevStep: () => void
  update: (partial: Partial<CharacterDraft>) => void
  setDraft: (draft: CharacterDraft) => void
  setRoomId: (id: string | null) => void
  setKarmaBudget: (budget: number) => void
  setEditingCharId: (id: string | null) => void
  reset: () => void
}

export const useWizardStore = create<WizardState>((set, get) => {
  const blank = createBlankDraft()
  return {
    step: 0,
    draft: blank,
    breakdown: calcBreakdown(blank, 800),
    roomId: null,
    karmaBudget: 800,
    editingCharId: null,
    baselineAttrs: null,
    lockedMetatype: false,
    lockedSkills: new Set<string>(),
    lockedSkillLevels: new Map<string, number>(),
    lockedSpells: new Set<string>(),
    lockedQualities: new Set<string>(),
    lockedPowers: new Set<string>(),
    lockedComplexForms: new Set<string>(),
    lockedContacts: new Set<string>(),
    lockedGear: new Set<string>(),
    lockedKnowledgeSkills: new Set<string>(),
    gearStepLocked: false,
    lockedNuyenFromKarma: 0,
    postCreation: false,
    baselineEdge: 1,
    baselineMagic: null,
    baselineResonance: null,

    setStep: (step) => set({ step: Math.max(0, Math.min(step, WIZARD_STEPS.length - 1)) }),
    nextStep: () => {
      const { step } = get()
      if (step < WIZARD_STEPS.length - 1) set({ step: step + 1 })
    },
    prevStep: () => {
      const { step } = get()
      if (step > 0) set({ step: step - 1 })
    },
    update: (partial) => {
      const { draft, karmaBudget, postCreation, lockedQualities } = get()
      const newDraft = { ...draft, ...partial }
      const pcQuals = postCreation ? lockedQualities : undefined
      set({ draft: newDraft, breakdown: calcBreakdown(newDraft, karmaBudget, pcQuals) })
    },
    setDraft: (draft) => {
      const { karmaBudget, postCreation, lockedQualities } = get()
      const pcQuals = postCreation ? lockedQualities : undefined
      set({ draft, breakdown: calcBreakdown(draft, karmaBudget, pcQuals) })
    },
    setRoomId: (id) => set({ roomId: id }),
    setEditingCharId: (id) => set({ editingCharId: id }),
    setKarmaBudget: (budget) => {
      const { draft, postCreation, lockedQualities } = get()
      const pcQuals = postCreation ? lockedQualities : undefined
      set({ karmaBudget: budget, breakdown: calcBreakdown(draft, budget, pcQuals) })
    },
    reset: () => {
      const blank = createBlankDraft()
      set({
        step: 0, draft: blank, breakdown: calcBreakdown(blank, 800),
        roomId: null, karmaBudget: 800, editingCharId: null,
        baselineAttrs: null, lockedMetatype: false,
        lockedSkills: new Set(), lockedSkillLevels: new Map(),
        lockedSpells: new Set(), lockedQualities: new Set(),
        lockedPowers: new Set(), lockedComplexForms: new Set(), lockedContacts: new Set(),
        lockedGear: new Set(), lockedKnowledgeSkills: new Set(),
        gearStepLocked: false, lockedNuyenFromKarma: 0,
        postCreation: false, baselineEdge: 1, baselineMagic: null, baselineResonance: null,
      })
    },
  }
})
