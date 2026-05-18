import { useWizardStore } from '../../stores/wizardStore'
import { AWAKENED_TYPES, type AwakenedType } from '../../types/character'
import { attributeCost } from '../../stores/karmaCalc'
import { AWAKENED_DESC } from '../../i18n-game'
import { t } from '../../i18n'

export default function StepSpecial() {
  const { draft, update } = useWizardStore()
  const mt = draft.metatype

  if (!mt) return <p className="text-[var(--color-text-muted)]">Please select a metatype first.</p>

  const isPostCreation = useWizardStore(s => s.postCreation)
  const baselineEdge = useWizardStore(s => s.baselineEdge)
  const baselineMagic = useWizardStore(s => s.baselineMagic)
  const baselineResonance = useWizardStore(s => s.baselineResonance)

  const edgeMin = isPostCreation ? Math.max(mt.edge.min, baselineEdge) : mt.edge.min
  const edgeMax = mt.edge.max

  const setAwakenedType = (type: AwakenedType) => {
    if (isPostCreation) return // Cannot change awakened type after creation
    const usesMagic = type === 'FullMagician' || type === 'AspectedMagician' || type === 'Adept' || type === 'MysticAdept'
    const usesResonance = type === 'Technomancer'
    update({
      awakened_type: type,
      magic: usesMagic ? Math.max(draft.magic ?? 1, 1) : null,
      resonance: usesResonance ? Math.max(draft.resonance ?? 1, 1) : null,
      // Clear incompatible selections
      spells: (type === 'Adept' || type === 'Technomancer' || type === null) ? [] : draft.spells,
      adept_powers: (type === 'Adept' || type === 'MysticAdept') ? draft.adept_powers : [],
      complex_forms: type === 'Technomancer' ? draft.complex_forms : [],
    })
  }

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('special.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-6">{t('special.desc')}</p>

      {/* Edge */}
      <div className="mb-6 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
        <div className="flex items-center justify-between mb-2">
          <div>
            <span className="font-bold">Edge 极限</span>
            <span className="text-xs text-[var(--color-text-muted)] ml-2">
              Min {edgeMin} | Cost: {attributeCost(edgeMin, draft.edge)} karma
            </span>
          </div>
          <span className="font-mono text-2xl font-bold text-[var(--color-accent)]">{draft.edge}</span>
        </div>
        <input type="range" min={edgeMin} max={edgeMax} value={draft.edge}
          onChange={e => update({ edge: Math.max(edgeMin, +e.target.value) })}
          className="w-full accent-[var(--color-accent)]" />
        <div className="flex justify-between text-xs text-[var(--color-text-muted)] font-mono">
          <span>{edgeMin}</span><span>{edgeMax}</span>
        </div>
      </div>

      {/* Awakened Type */}
      <h3 className="font-bold mb-3">{t('special.awakenedTitle')}</h3>
      <div className="grid gap-2 mb-6">
        {AWAKENED_TYPES.map(at => {
          const isSelected = draft.awakened_type === at.value
          const key = at.value ?? 'mundane'
          const desc = AWAKENED_DESC[key]
          return (
            <button key={key} onClick={() => setAwakenedType(at.value)}
              disabled={isPostCreation}
              className={`text-left p-3 rounded-lg border transition ${
                isSelected ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10' : 'border-[var(--color-border)] bg-[var(--color-bg-card)] hover:border-[var(--color-accent-dim)]'
              } ${isPostCreation ? 'opacity-60 cursor-not-allowed' : ''}`}>
              <div className="flex justify-between items-center">
                <span className="font-medium">{desc?.zh || at.label}</span>
                <span className="font-mono text-sm text-[var(--color-text-secondary)]">
                  {at.karma === 0 ? '免费' : `${at.karma} Karma`}
                </span>
              </div>
              {desc && <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">{desc.desc}</p>}
            </button>
          )
        })}
      </div>

      {/* Magic */}
      {draft.magic != null && (
        <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)] mb-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="font-bold">Magic 魔力</span>
              <span className="text-xs text-[var(--color-text-muted)] ml-2">
                Cost: {attributeCost(1, draft.magic!)} karma
              </span>
            </div>
            <span className="font-mono text-2xl font-bold text-[var(--color-accent-purple)]">{draft.magic}</span>
          </div>
          {(() => {
            const magicFloor = isPostCreation && baselineMagic != null ? Math.max(1, baselineMagic) : 1
            return <input type="range" min={magicFloor} max={mt.magic.max} value={draft.magic!}
              onChange={e => update({ magic: Math.max(magicFloor, +e.target.value) })}
              className="w-full accent-[var(--color-accent-purple)]" />
          })()}
          <div className="flex justify-between text-xs text-[var(--color-text-muted)] font-mono">
            <span>1</span><span>{mt.magic.max}</span>
          </div>
        </div>
      )}

      {/* Resonance */}
      {draft.resonance != null && (
        <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="font-bold">Resonance 共鸣</span>
              <span className="text-xs text-[var(--color-text-muted)] ml-2">
                Cost: {attributeCost(1, draft.resonance!)} karma
              </span>
            </div>
            <span className="font-mono text-2xl font-bold text-[var(--color-accent-purple)]">{draft.resonance}</span>
          </div>
          {(() => {
            const resFloor = isPostCreation && baselineResonance != null ? Math.max(1, baselineResonance) : 1
            return <input type="range" min={resFloor} max={mt.resonance.max} value={draft.resonance!}
              onChange={e => update({ resonance: Math.max(resFloor, +e.target.value) })}
              className="w-full accent-[var(--color-accent-purple)]" />
          })()}
        </div>
      )}
    </div>
  )
}
