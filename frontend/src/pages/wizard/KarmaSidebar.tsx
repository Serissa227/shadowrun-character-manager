import { useWizardStore } from '../../stores/wizardStore'
import { t } from '../../i18n'

export default function KarmaSidebar() {
  const { breakdown: b } = useWizardStore()
  const pct = Math.max(0, Math.min(100, (b.remaining / b.budget) * 100))
  const isOver = b.remaining < 0

  const rows: [string, number][] = [
    [t('karma.metatype'), b.metatype],
    [t('karma.attributes'), b.coreAttributes],
    [t('karma.edge'), b.edge],
    [t('karma.magRes'), b.magicOrResonance],
    [t('karma.awakened'), b.awakenedType],
    [t('karma.skills'), b.skills + b.skillGroups],
    [t('karma.specializations'), b.specializations],
    [t('karma.spells'), b.spells],
    [t('karma.forms'), b.complexForms],
    [t('karma.powers'), b.adeptPowers],
    [t('karma.posQualities'), b.positiveQualities],
    [t('karma.negQualities'), -b.negativeQualities],
    [t('karma.contacts'), b.contacts],
    [t('karma.gear'), b.nuyenConversion],
  ]

  return (
    <div className="sticky top-20">
      <div className="bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border)] p-4">
        <div className="text-center mb-3">
          <div className="text-xs text-[var(--color-text-secondary)] uppercase tracking-wider">{t('karma.title')}</div>
          <div className={`text-4xl font-mono font-bold ${isOver ? 'text-[var(--color-danger)]' : 'text-[var(--color-accent)]'}`}>
            {b.remaining}
          </div>
          <div className="text-xs text-[var(--color-text-muted)]">/ {b.budget} {t('karma.remaining')}</div>
        </div>
        <div className="h-2 bg-[var(--color-bg-tertiary)] rounded-full mb-4 overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-300 ${isOver ? 'bg-[var(--color-danger)]' : 'bg-[var(--color-accent)]'}`}
            style={{ width: `${100 - pct}%` }} />
        </div>
        <div className="space-y-1">
          {rows.map(([label, cost]) => (
            cost !== 0 ? (
              <div key={label} className="flex justify-between text-xs">
                <span className="text-[var(--color-text-secondary)] truncate mr-2">{label}</span>
                <span className={`font-mono shrink-0 ${cost < 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-text-primary)]'}`}>
                  {cost > 0 ? `-${cost}` : `+${Math.abs(cost)}`}
                </span>
              </div>
            ) : null
          ))}
        </div>
        <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex justify-between text-sm font-bold">
          <span>{t('karma.total')}</span>
          <span className="font-mono">{b.totalSpent} / {b.budget}</span>
        </div>
      </div>
    </div>
  )
}
