import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { useWizardStore } from '../../stores/wizardStore'
import { useAuthStore } from '../../stores/authStore'
import { getZh, getDesc } from '../../i18n-game'
import { t } from '../../i18n'
// CharacterQuality type used implicitly via draft.qualities

export default function StepQualities() {
  const { draft, update } = useWizardStore()
  const isGm = useAuthStore(s => s.isGmOrAbove)()
  const [dbQualities, setDbQualities] = useState<any[]>([])
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState<'all' | 'Positive' | 'Negative'>('all')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  useEffect(() => {
    api.searchData('qualities').then(r => setDbQualities(r.items))
  }, [])

  const posTotal = draft.qualities.filter(q => q.karma_cost > 0).reduce((s, q) => s + q.karma_cost, 0)
  const negTotal = draft.qualities.filter(q => q.karma_cost < 0).reduce((s, q) => s + Math.abs(q.karma_cost), 0)
  const selectedNames = new Set(draft.qualities.map(q => q.name))

  const addQuality = (item: any) => {
    if (selectedNames.has(item.name)) return
    const karma = parseInt(item.karma) || 0
    if (karma === 0) return
    // DB stores: positive qualities as positive karma, negative qualities as negative karma
    // karma_cost convention: positive = costs karma, negative = grants karma
    // DB already has the right sign: positive qualities > 0, negative qualities < 0
    update({
      qualities: [...draft.qualities, {
        quality_id: item.id, name: item.name,
        karma_cost: karma,
        category: item.category, notes: null,
      }],
    })
  }

  const fmt = (name: string) => {
    const zh = getZh('qualities', name)
    return zh !== name ? `${zh} (${name})` : name
  }

  const filtered = dbQualities
    .filter(q => (parseInt(q.karma) || 0) !== 0)
    .filter(q => catFilter === 'all' || q.category === catFilter)
    .filter(q => {
      if (!search) return true
      const zh = getZh('qualities', q.name)
      return q.name.toLowerCase().includes(search.toLowerCase()) || zh.includes(search)
    })

  return (
    <div>
      <h2 className="text-xl font-bold mb-1">{t('qual.title')}</h2>
      <p className="text-[var(--color-text-secondary)] text-sm mb-4">{t('qual.desc')}</p>
      {useWizardStore.getState().postCreation && (
        <p className="text-[var(--color-warning)] text-sm mb-4 px-3 py-2 bg-[var(--color-warning)]/10 rounded">
          游戏中修改: 新增正面优势花费双倍Karma，已有优劣势不可移除
        </p>
      )}

      <div className="flex gap-4 mb-4 text-sm">
        <span className={posTotal > 25 ? 'text-[var(--color-danger)]' : ''}>
          {t('qual.positive')}: <span className="font-mono font-bold">{posTotal}/25</span>
        </span>
        <span className={negTotal > 25 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}>
          {t('qual.negative')}: <span className="font-mono font-bold">{negTotal}/25</span>
        </span>
      </div>

      {/* Selected */}
      {draft.qualities.length > 0 && (
        <div className="mb-5 space-y-1">
          <h3 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1">已选择 ({draft.qualities.length})</h3>
          {draft.qualities.map(q => {
            const desc = getDesc('qualities', q.name)
            const isExp = expandedId === `sel-${q.name}`
            const isLocked = useWizardStore.getState().lockedQualities.has(q.name)
            return (
              <div key={q.name} className={`rounded-lg border p-2.5 ${q.karma_cost > 0 ? 'border-[var(--color-accent)]/30 bg-[var(--color-accent)]/5' : 'border-[var(--color-success)]/30 bg-[var(--color-success)]/5'}`}>
                <div className="flex items-center gap-2">
                  {isLocked ? (
                    <span className="w-6 h-6 rounded text-center text-xs text-[var(--color-text-muted)] flex items-center justify-center shrink-0">🔒</span>
                  ) : (
                    <button onClick={() => update({ qualities: draft.qualities.filter(x => x.name !== q.name) })}
                      className="text-[var(--color-danger)] hover:bg-[var(--color-danger)]/20 w-6 h-6 rounded text-center text-xs shrink-0">✕</button>
                  )}
                  <span className="flex-1 text-sm font-medium">{fmt(q.name)}</span>
                  {isGm && (
                    <span className={`font-mono text-xs px-1.5 py-0.5 rounded ${q.karma_cost > 0 ? 'bg-[var(--color-accent)]/20 text-[var(--color-accent)]' : 'bg-[var(--color-success)]/20 text-[var(--color-success)]'}`}>
                      {q.karma_cost > 0 ? `-${q.karma_cost}` : `+${Math.abs(q.karma_cost)}`}
                    </span>
                  )}
                  {desc && (
                    <button onClick={() => setExpandedId(isExp ? null : `sel-${q.name}`)}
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
      <div className="flex gap-2 mb-3">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t('qual.search')}
          className="flex-1 px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
        <select value={catFilter} onChange={e => setCatFilter(e.target.value as any)}
          className="px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-sm text-[var(--color-text-primary)]">
          <option value="all">全部</option>
          <option value="Positive">{t('qual.positive')}</option>
          <option value="Negative">{t('qual.negative')}</option>
        </select>
      </div>

      {/* List */}
      <div className="max-h-80 overflow-y-auto space-y-0.5 pr-1">
        {filtered.map(q => {
          const karma = parseInt(q.karma) || 0
          const isSelected = selectedNames.has(q.name)
          const desc = getDesc('qualities', q.name)
          const isExp = expandedId === q.id
          return (
            <div key={q.id} className={isSelected ? 'opacity-30' : ''}>
              <div className="flex items-center gap-1 px-2 py-1.5 hover:bg-[var(--color-bg-tertiary)] rounded transition">
                <button onClick={() => addQuality(q)} disabled={isSelected} className="flex-1 text-left text-sm">
                  <span className="font-medium">{fmt(q.name)}</span>
                  {isGm && (
                    <span className={`ml-2 font-mono text-xs ${q.category === 'Positive' ? 'text-[var(--color-accent)]' : 'text-[var(--color-success)]'}`}>
                      {karma < 0 ? `+${Math.abs(karma)}` : `-${karma}`}
                    </span>
                  )}
                </button>
                {desc && (
                  <button onClick={e => { e.stopPropagation(); setExpandedId(isExp ? null : q.id) }}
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
