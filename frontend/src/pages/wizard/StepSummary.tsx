import { useWizardStore } from '../../stores/wizardStore'
import { ATTR_LABELS, type Attributes } from '../../types/character'

export default function StepSummary() {
  const { draft, breakdown: b } = useWizardStore()
  const mt = draft.metatype

  // Derived values
  const attrs = draft.attributes
  const physLimit = Math.ceil((attrs.strength * 2 + attrs.body + attrs.reaction) / 3)
  const mentLimit = Math.ceil((attrs.logic * 2 + attrs.intuition + attrs.willpower) / 3)
  const totalEssence = 6.0 - draft.cyberware.reduce((s, c) => s + c.essence_cost, 0) - draft.bioware.reduce((s, b) => s + b.essence_cost, 0)
  const socLimit = Math.ceil((attrs.charisma * 2 + attrs.willpower + totalEssence) / 3)
  const initiative = attrs.reaction + attrs.intuition
  const physMonitor = Math.ceil(attrs.body / 2) + 8
  const stunMonitor = Math.ceil(attrs.willpower / 2) + 8
  const knowledgePoints = (attrs.logic + attrs.intuition) * 2
  const nuyenRemaining = (draft.nuyen_from_karma * 2000) - draft.nuyen_spent

  const isOver = b.remaining < 0
  const attrKeys = Object.keys(ATTR_LABELS) as (keyof Attributes)[]

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Step 10: Summary</h2>

      {isOver && (
        <div className="p-3 mb-4 bg-[var(--color-danger)]/10 border border-[var(--color-danger)] rounded-lg text-[var(--color-danger)] text-sm">
          Karma overspent by {Math.abs(b.remaining)}! Go back and reduce spending.
        </div>
      )}

      {/* Header */}
      <div className="flex items-start gap-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)] mb-4">
        {draft.portrait && (
          <div className="w-20 h-26 shrink-0 rounded-lg overflow-hidden border border-[var(--color-border)]">
            <img src={draft.portrait} alt="" className="w-full h-full object-cover" />
          </div>
        )}
        <div className="flex-1 flex justify-between items-start">
          <div>
            <h3 className="text-2xl font-bold">{draft.name || '未命名'}</h3>
            {draft.alias && <p className="text-[var(--color-accent)] text-sm">"{draft.alias}"</p>}
          </div>
          <div className="text-right">
            <div className="font-bold">{mt?.name || '未选择种族'}</div>
            <div className="text-sm text-[var(--color-text-secondary)]">
              {draft.awakened_type || '凡俗'}
            </div>
          </div>
        </div>
      </div>

      {/* Attributes & Derived */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
          <h4 className="text-sm font-bold text-[var(--color-text-secondary)] mb-2">Attributes</h4>
          <div className="grid grid-cols-2 gap-1">
            {attrKeys.map(k => (
              <div key={k} className="flex justify-between text-sm">
                <span className="text-[var(--color-text-secondary)]">{ATTR_LABELS[k].zh} {ATTR_LABELS[k].en}</span>
                <span className="font-mono font-bold">{attrs[k]}</span>
              </div>
            ))}
            <div className="col-span-2 border-t border-[var(--color-border)] mt-1 pt-1">
              <div className="flex justify-between text-sm">
                <span className="text-[var(--color-text-secondary)]">Edge</span>
                <span className="font-mono font-bold">{draft.edge}</span>
              </div>
              {draft.magic != null && (
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--color-accent-purple)]">Magic</span>
                  <span className="font-mono font-bold">{draft.magic}</span>
                </div>
              )}
              {draft.resonance != null && (
                <div className="flex justify-between text-sm">
                  <span className="text-[var(--color-accent-purple)]">Resonance</span>
                  <span className="font-mono font-bold">{draft.resonance}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
          <h4 className="text-sm font-bold text-[var(--color-text-secondary)] mb-2">Derived Values</h4>
          <div className="space-y-1 text-sm">
            <div className="flex justify-between"><span>Physical Limit</span><span className="font-mono">{physLimit}</span></div>
            <div className="flex justify-between"><span>Mental Limit</span><span className="font-mono">{mentLimit}</span></div>
            <div className="flex justify-between"><span>Social Limit</span><span className="font-mono">{socLimit}</span></div>
            <div className="flex justify-between"><span>Initiative</span><span className="font-mono">{initiative}</span></div>
            <div className="flex justify-between"><span>Physical Monitor</span><span className="font-mono">{physMonitor}</span></div>
            <div className="flex justify-between"><span>Stun Monitor</span><span className="font-mono">{stunMonitor}</span></div>
            <div className="flex justify-between"><span>Essence</span><span className="font-mono">{totalEssence.toFixed(1)}</span></div>
            <div className="flex justify-between"><span>Knowledge Points</span><span className="font-mono">{knowledgePoints}</span></div>
            <div className="flex justify-between"><span>Carry-in Cash</span><span className={`font-mono ${nuyenRemaining > 5000 ? 'text-[var(--color-danger)]' : ''}`}>{nuyenRemaining.toLocaleString()}¥</span></div>
          </div>
        </div>
      </div>

      {/* Skills, Spells, Qualities, Contacts, Gear */}
      <div className="grid grid-cols-2 gap-4">
        {draft.skills.length > 0 && (
          <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h4 className="text-sm font-bold text-[var(--color-text-secondary)] mb-2">Skills ({draft.skills.length})</h4>
            {draft.skills.map(s => (
              <div key={s.name} className="flex justify-between text-xs">
                <span>{s.name}{s.specialization ? ` [${s.specialization}]` : ''}</span>
                <span className="font-mono">{s.level}</span>
              </div>
            ))}
          </div>
        )}
        {draft.spells.length > 0 && (
          <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h4 className="text-sm font-bold text-[var(--color-text-secondary)] mb-2">Spells ({draft.spells.length})</h4>
            {draft.spells.map(s => <div key={s.name} className="text-xs">{s.name}</div>)}
          </div>
        )}
        {draft.qualities.length > 0 && (
          <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h4 className="text-sm font-bold text-[var(--color-text-secondary)] mb-2">Qualities ({draft.qualities.length})</h4>
            {draft.qualities.map(q => (
              <div key={q.name} className="flex justify-between text-xs">
                <span>{q.name}</span>
                <span className={`font-mono ${q.karma_cost < 0 ? 'text-[var(--color-success)]' : ''}`}>{q.karma_cost > 0 ? `-${q.karma_cost}` : `+${Math.abs(q.karma_cost)}`}</span>
              </div>
            ))}
          </div>
        )}
        {draft.contacts.length > 0 && (
          <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h4 className="text-sm font-bold text-[var(--color-text-secondary)] mb-2">Contacts ({draft.contacts.length})</h4>
            {draft.contacts.map((c, i) => (
              <div key={i} className="text-xs">{c.name} (L{c.loyalty}/C{c.connection})</div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
