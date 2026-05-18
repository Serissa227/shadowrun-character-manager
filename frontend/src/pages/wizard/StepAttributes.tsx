import { useWizardStore } from '../../stores/wizardStore'
import { type Attributes, type AttributeRange } from '../../types/character'
import { attributeCost } from '../../stores/karmaCalc'
import { ATTR_DESC } from '../../i18n-game'
import { t } from '../../i18n'
import { useState } from 'react'

export default function StepAttributes() {
  const { draft, update } = useWizardStore()
  const mt = draft.metatype
  const [tooltip, setTooltip] = useState<string | null>(null)

  if (!mt) return <p className="text-[var(--color-text-muted)]">{t('meta.selectFirst')}</p>

  const isEditing = useWizardStore(s => s.editingCharId) !== null
  const attrs = draft.attributes
  const attrKeys = Object.keys(ATTR_DESC) as (keyof Attributes)[]
  const atMaxCount = attrKeys.filter(k => attrs[k] === (mt[k] as AttributeRange).max).length

  const baseline = useWizardStore(s => s.baselineAttrs)

  const setAttr = (key: keyof Attributes, value: number) => {
    const range = mt[key] as AttributeRange
    // If baseline exists (template/edit), cannot go below baseline value
    const floor = baseline ? Math.max(range.min, baseline[key]) : range.min
    update({ attributes: { ...attrs, [key]: Math.max(floor, Math.min(range.max, value)) } })
  }

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('attr.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-2">{t('attr.desc')}</p>
      {atMaxCount > 1 && !isEditing && (
        <p className="text-[var(--color-danger)] text-sm mb-4 px-3 py-2 bg-[var(--color-danger)]/10 rounded">
          {t('attr.maxWarn', { n: atMaxCount })}
        </p>
      )}

      <div className="space-y-2">
        {attrKeys.map(key => {
          const range = mt[key] as AttributeRange
          const info = ATTR_DESC[key]
          const val = attrs[key]
          const cost = attributeCost(range.min, val)
          const isAtMax = val === range.max
          const showTooltip = tooltip === key

          return (
            <div key={key} className="p-3 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
              <div className="flex items-center gap-3">
                <button className="w-28 shrink-0 text-left group" onClick={() => setTooltip(showTooltip ? null : key)}>
                  <div className="font-medium text-sm">{info.zh}</div>
                  <div className="text-[var(--color-text-muted)] text-xs font-mono">{key.toUpperCase()} <span className="text-[var(--color-accent)] opacity-0 group-hover:opacity-100">?</span></div>
                </button>

                <div className="flex items-center gap-2 flex-1">
                  {(() => {
                    const floor = baseline ? Math.max(range.min, baseline[key]) : range.min
                    return <>
                      <span className="text-xs text-[var(--color-text-muted)] font-mono w-5 text-right">{floor}</span>
                      <input type="range" min={floor} max={range.max} value={val}
                        onChange={e => setAttr(key, +e.target.value)} className="flex-1 accent-[var(--color-accent)]" />
                      <span className="text-xs text-[var(--color-text-muted)] font-mono w-5">{range.max}</span>
                    </>
                  })()}
                </div>

                <div className={`w-10 text-center font-mono text-2xl font-bold ${isAtMax ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-primary)]'}`}>{val}</div>
                <div className="w-20 text-right font-mono text-sm">
                  {cost > 0 ? <span className="text-[var(--color-accent)]">-{cost}</span> : <span className="text-[var(--color-text-muted)]">0</span>}
                </div>
              </div>
              {showTooltip && (
                <p className="mt-2 text-xs text-[var(--color-text-secondary)] bg-[var(--color-bg-tertiary)] p-2 rounded leading-relaxed">{info.desc}</p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
