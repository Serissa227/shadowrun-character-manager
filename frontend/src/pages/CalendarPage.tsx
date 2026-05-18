import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import Layout from '../components/Layout'
import CyberDatePicker from '../components/CyberDatePicker'
import NeonBBS from '../components/NeonBBS'
import RichEditor from '../components/RichEditor'
import RichText from '../components/RichText'
import type { PendingChange } from '../types'

const LIFESTYLE_PRESETS = [
  { label: '街头 Streets', level: 'Streets', cost: 0 },
  { label: '贫民窟 Squatter', level: 'Squatter', cost: 500 },
  { label: '低端 Low', level: 'Low', cost: 2000 },
  { label: '中端 Middle', level: 'Middle', cost: 5000 },
  { label: '高端 High', level: 'High', cost: 10000 },
  { label: '奢华 Luxury', level: 'Luxury', cost: 100000 },
]

const fmtDate = (s: string) => { if (!s) return '--'; const d = new Date(s); return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日` }
const computeAge = (b: string, c: string) => (!b||!c) ? 0 : Math.floor((new Date(c).getTime()-new Date(b).getTime())/(365.25*24*3600*1000))

/** Count how many month-1st boundaries are crossed going from dateA to dateB */
function countMonthsCrossed(fromDate: string, toDate: string): string[] {
  const from = new Date(fromDate)
  const to = new Date(toDate)
  if (to <= from) return []
  const months: string[] = []
  // Start from the 1st of the month after fromDate
  const cursor = new Date(from.getFullYear(), from.getMonth() + 1, 1)
  while (cursor <= to) {
    const ym = `${cursor.getFullYear()}-${String(cursor.getMonth()+1).padStart(2,'0')}`
    if (ym !== '2077-01') { // skip 2077-01
      months.push(ym)
    }
    cursor.setMonth(cursor.getMonth() + 1)
  }
  return months
}

// Journal title encoding: TITLE:xxx\n---\ncontent
function encodeJournal(title: string, content: string): string {
  if (!title.trim()) return content
  return `TITLE:${title}\n---\n${content}`
}

function decodeJournal(raw: string): { title: string; body: string } {
  if (!raw) return { title: '', body: '' }
  if (raw.startsWith('TITLE:')) {
    const sepIdx = raw.indexOf('\n---\n')
    if (sepIdx !== -1) {
      return {
        title: raw.slice(6, sepIdx),
        body: raw.slice(sepIdx + 5),
      }
    }
  }
  return { title: '', body: raw }
}

export default function CalendarPage() {
  const { id: charId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const [char, setChar] = useState<any>(null)
  const [error, setError] = useState('')

  // Calendar
  const [balance, setBalance] = useState<number|null>(null)
  const [history, setHistory] = useState<any[]>([])
  const [selPreset, setSelPreset] = useState(2)
  const [customCost, setCustomCost] = useState<number|null>(null)
  const [editingCost, setEditingCost] = useState(false)
  const [advancing, setAdvancing] = useState(false)
  const [targetDate, setTargetDate] = useState('')
  const [pendingMonths, setPendingMonths] = useState<string[]>([])

  // Journal
  const [entries, setEntries] = useState<any[]>([])
  const [newDate, setNewDate] = useState('')
  const [newTitle, setNewTitle] = useState('')
  const [newContent, setNewContent] = useState('')
  const [editingId, setEditingId] = useState<string|null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editContent, setEditContent] = useState('')

  // Pending changes
  const [pendingChanges, setPendingChanges] = useState<PendingChange[]>([])
  const [pendingMsg, setPendingMsg] = useState('')

  // Room info for NeonBBS
  const isGm = user?.role === 'admin' || user?.role === 'gm'

  useEffect(() => {
    if (!charId) return
    api.getCharacter(charId).then(c => {
      setChar(c)
      if (c?.current_date) {
        const d = new Date(c.current_date).toISOString().slice(0,10)
        setNewDate(d)
        setTargetDate(d)
      }
    }).catch(e => setError(e.message))
    api.getNuyenBalance(charId).then(r => setBalance(r.balance)).catch(() => {})
    api.getLifestyleHistory(charId).then(setHistory).catch(() => {})
    api.listJournalEntries(charId).then(setEntries).catch(() => {})
    api.listPendingChanges(charId).then(setPendingChanges).catch(() => {})
  }, [charId])

  const curDate = char?.current_date || ''
  const cost = customCost !== null ? customCost : LIFESTYLE_PRESETS[selPreset].cost
  const level = customCost !== null ? 'Custom' : LIFESTYLE_PRESETS[selPreset].level

  // Recalculate pending months when target date changes
  useEffect(() => {
    if (curDate && targetDate) {
      const crossed = countMonthsCrossed(curDate, targetDate + 'T23:59:59')
      setPendingMonths(crossed)
    } else {
      setPendingMonths([])
    }
  }, [curDate, targetDate])

  const handleAdvanceToDate = async () => {
    if (!charId || !curDate || !targetDate || advancing) return
    const newDateISO = targetDate + 'T12:00:00'
    if (new Date(newDateISO) <= new Date(curDate)) return
    setAdvancing(true)
    setPendingMsg('')
    try {
      let anyPending = false
      // Record lifestyle for each crossed month
      for (const month of pendingMonths) {
        const res = await api.recordLifestyle(charId, month, level, cost) as any
        if (res?.pending) anyPending = true
      }
      const dateRes = await api.advanceDate(charId, newDateISO) as any
      if (dateRes?.pending) anyPending = true

      if (anyPending) {
        setPendingMsg('已提交审核 Changes submitted for GM review')
        api.listPendingChanges(charId).then(setPendingChanges).catch(() => {})
      } else {
        const c = await api.getCharacter(charId)
        setChar(c)
        if (c?.current_date) setTargetDate(new Date(c.current_date).toISOString().slice(0,10))
        api.getNuyenBalance(charId).then(r => setBalance(r.balance)).catch(() => {})
        api.getLifestyleHistory(charId).then(setHistory).catch(() => {})
      }
    } catch (e: any) { setError(e.message) }
    setAdvancing(false)
  }

  if (!char) return <Layout><p className="text-[var(--color-text-muted)]">Loading...</p></Layout>

  return (
    <Layout>
      <div className="max-w-5xl mx-auto pb-8" style={{ maxHeight: 'calc(100vh - 120px)', overflowY: 'auto' }}>
        {/* Back button */}
        <div className="mb-4">
          <button onClick={() => navigate(`/character/${charId}`)}
            className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] transition text-sm">
            &larr; 返回角色卡
          </button>
        </div>
        {error && <p className="text-[var(--color-danger)] mb-3 text-sm">{error}</p>}

        {/* Top: Game date + age + balance (compact horizontal) */}
        <div className="flex items-center gap-4 mb-4 p-4 bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border)]">
          <div className="flex-1">
            <p className="text-xs text-[var(--color-text-muted)] uppercase tracking-wider">游戏日期</p>
            <p className="text-2xl font-bold font-mono text-[var(--color-accent)]">{fmtDate(curDate)}</p>
          </div>
          {char.birth_date && (
            <div className="text-center">
              <p className="text-xs text-[var(--color-text-muted)]">年龄</p>
              <p className="text-xl font-mono font-bold">{computeAge(char.birth_date, curDate)}岁</p>
            </div>
          )}
          <div className="text-right">
            <p className="text-xs text-[var(--color-text-muted)]">新円余额</p>
            <p className={`text-xl font-mono font-bold ${balance !== null && balance < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-success)]'}`}>
              {balance !== null ? `${balance.toLocaleString()}¥` : '--'}
            </p>
          </div>
        </div>

        {/* Middle row: Lifestyle + Neon BBS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {/* Left: Lifestyle + Date advance */}
          <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
            <h3 className="text-sm font-bold text-[var(--color-accent)] uppercase tracking-wider mb-3">生活水平</h3>
            <div className="grid grid-cols-3 gap-2 mb-3">
              {LIFESTYLE_PRESETS.map((p, i) => (
                <button key={i} onClick={() => { setSelPreset(i); setCustomCost(null) }}
                  className={`p-2 rounded-lg border text-sm transition ${selPreset === i && customCost === null ? 'border-[var(--color-accent)] bg-[var(--color-accent)]/10 text-[var(--color-accent)]' : 'border-[var(--color-border)] hover:border-[var(--color-accent-dim)]'}`}>
                  <div className="font-medium text-xs">{p.label}</div>
                  <div className="font-mono text-xs mt-0.5">{p.cost.toLocaleString()}¥</div>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs text-[var(--color-text-secondary)]">自定义:</span>
              {editingCost ? (
                <input type="number" autoFocus value={customCost ?? ''} onChange={e => setCustomCost(+e.target.value)}
                  onBlur={() => setEditingCost(false)} onKeyDown={e => e.key === 'Enter' && setEditingCost(false)}
                  className="w-28 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-accent)] rounded text-sm font-mono focus:outline-none" />
              ) : (
                <button onDoubleClick={() => { setCustomCost(customCost ?? 0); setEditingCost(true) }}
                  className="px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono hover:border-[var(--color-accent-dim)]">
                  {customCost !== null ? customCost.toLocaleString() : '双击设置'}
                </button>
              )}
            </div>

            {/* Date advance: set target date */}
            <div className="border-t border-[var(--color-border)] pt-3 mt-3">
              <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase mb-2">日期同步 Date Sync</h4>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs text-[var(--color-text-secondary)]">目标日期:</span>
                <CyberDatePicker
                  value={targetDate}
                  onChange={setTargetDate}
                  minDate={curDate ? new Date(curDate).toISOString().slice(0, 10) : undefined}
                />
              </div>
              {pendingMonths.length > 0 && (
                <div className="mb-2 p-2 bg-[var(--color-bg-tertiary)] rounded text-xs">
                  <p className="text-[var(--color-warning)] font-bold mb-1">将跨越 {pendingMonths.length} 个月:</p>
                  {pendingMonths.map(m => (
                    <div key={m} className="flex justify-between">
                      <span className="font-mono">{m}</span>
                      <span className="text-[var(--color-danger)]">-{cost.toLocaleString()}¥ ({level})</span>
                    </div>
                  ))}
                  <div className="border-t border-[var(--color-border)] mt-1 pt-1 flex justify-between font-bold">
                    <span>合计扣除</span>
                    <span className="text-[var(--color-danger)]">-{(pendingMonths.length * cost).toLocaleString()}¥</span>
                  </div>
                </div>
              )}
              <button onClick={handleAdvanceToDate} disabled={advancing || !targetDate || targetDate <= (curDate ? new Date(curDate).toISOString().slice(0, 10) : '')}
                className="w-full px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm disabled:opacity-50">
                {advancing ? '处理中...' : '确认推进'}
              </button>
              {pendingMsg && (
                <p className="text-xs text-[var(--color-warning)] mt-2 font-bold">{pendingMsg}</p>
              )}
            </div>
          </div>

          {/* Right: Neon Alley BBS + Monthly history */}
          <div className="flex flex-col gap-4">
            {/* Neon BBS replaces room announcements */}
            {char.room_id && (
              <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                <NeonBBS
                  roomId={char.room_id}
                  isGm={isGm}
                  defaultDate={curDate ? new Date(curDate).toISOString().slice(0, 10) : undefined}
                />
              </div>
            )}

            {/* Monthly history */}
            <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
              <h4 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase tracking-wider mb-2">月度记录</h4>
              {history.length > 0 ? (
                <table className="w-full text-sm">
                  <thead><tr className="text-[var(--color-text-muted)] text-xs border-b border-[var(--color-border)]">
                    <th className="text-left py-1">月份</th><th className="text-left py-1">生活水平</th><th className="text-right py-1">花费</th>
                  </tr></thead>
                  <tbody>{history.map((h: any, i: number) => (
                    <tr key={i} className="border-b border-[var(--color-border)]/50">
                      <td className="py-1 font-mono text-xs">{h.game_month}</td><td className="py-1 text-xs">{h.lifestyle_level}</td>
                      <td className="py-1 text-right font-mono text-xs text-[var(--color-danger)]">-{h.cost?.toLocaleString()}¥</td>
                    </tr>
                  ))}</tbody>
                </table>
              ) : <p className="text-xs text-[var(--color-text-muted)]">暂无记录</p>}
            </div>
          </div>
        </div>

        {/* Pending changes */}
        {pendingChanges.length > 0 && (
          <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-warning)]/50">
            <h3 className="text-sm font-bold text-[var(--color-warning)] mb-2 flex items-center gap-2">
              待审核变更
              <span className="px-1.5 py-0.5 bg-[var(--color-warning)] text-black text-xs font-bold rounded-full">{pendingChanges.length}</span>
            </h3>
            <div className="space-y-1.5">
              {pendingChanges.map(pc => (
                <div key={pc.id} className="flex items-center justify-between p-2 bg-[var(--color-bg-tertiary)] rounded">
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)]">
                      {pc.change_type === 'edit' ? '编辑' : pc.change_type === 'date_sync' ? '日期' : pc.change_type === 'journal' ? '日志' : '生活费'}
                    </span>
                    <span className="text-xs text-[var(--color-text-secondary)]">{pc.description}</span>
                  </div>
                  <button onClick={async () => {
                    await api.withdrawChange(pc.id)
                    if (charId) api.listPendingChanges(charId).then(setPendingChanges).catch(() => {})
                  }}
                    className="px-2 py-0.5 text-xs border border-[var(--color-border)] text-[var(--color-text-secondary)] rounded hover:bg-[var(--color-bg-secondary)]">撤回</button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bottom: Journal entries */}
        <div className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
          <h3 className="text-sm font-bold text-[var(--color-text-secondary)] uppercase tracking-wider mb-3">私人日志</h3>

          {/* Add new entry form */}
          <div className="mb-4 p-3 bg-[var(--color-bg-tertiary)] rounded-lg">
            <input
              value={newTitle}
              onChange={e => setNewTitle(e.target.value)}
              placeholder="日志标题 Title..."
              className="w-full px-3 py-2 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded text-sm font-bold focus:border-[var(--color-accent)] focus:outline-none mb-2"
            />
            <RichEditor
              value={newContent}
              onChange={setNewContent}
              rows={5}
              placeholder="记录今天发生的事..."
              className="mb-2"
            />
            <div className="flex items-center justify-between">
              <CyberDatePicker value={newDate} onChange={setNewDate} />
              <button onClick={async () => {
                if (!charId || !newContent.trim()) return
                const encoded = encodeJournal(newTitle.trim(), newContent.trim())
                const res = await api.createJournalEntry(charId, newDate, encoded) as any
                setNewTitle('')
                setNewContent('')
                if (res?.pending) {
                  setPendingMsg('日志已提交审核 Journal submitted for review')
                  api.listPendingChanges(charId).then(setPendingChanges).catch(() => {})
                } else {
                  api.listJournalEntries(charId).then(setEntries)
                }
              }}
                disabled={!newContent.trim()}
                className="px-4 py-1.5 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm disabled:opacity-50">
                添加日志
              </button>
            </div>
          </div>

          {/* Entries list */}
          <div className="space-y-3">
            {entries.map((e: any) => {
              const { title, body } = decodeJournal(e.content)
              return (
                <div key={e.id} className="p-3 bg-[var(--color-bg-tertiary)] rounded-lg">
                  {editingId === e.id ? (
                    <div>
                      <input
                        value={editTitle}
                        onChange={ev => setEditTitle(ev.target.value)}
                        placeholder="标题..."
                        className="w-full px-3 py-2 bg-[var(--color-bg-secondary)] border border-[var(--color-accent)] rounded text-sm font-bold focus:outline-none mb-2"
                      />
                      <RichEditor
                        value={editContent}
                        onChange={setEditContent}
                        rows={3}
                        className="mb-2"
                      />
                      <div className="flex gap-2">
                        <button onClick={async () => {
                          if (!editingId) return
                          const encoded = encodeJournal(editTitle.trim(), editContent.trim())
                          await api.updateJournalEntry(editingId, encoded)
                          setEditingId(null)
                          api.listJournalEntries(charId!).then(setEntries)
                        }}
                          className="px-3 py-1 bg-[var(--color-accent)] text-black font-bold rounded text-xs">保存</button>
                        <button onClick={() => setEditingId(null)} className="px-3 py-1 border border-[var(--color-border)] rounded text-xs">取消</button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex justify-end gap-1 mb-1">
                        <button onClick={() => {
                          setEditingId(e.id)
                          setEditTitle(title)
                          setEditContent(body)
                        }}
                          className="px-2 py-0.5 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-secondary)]">编辑</button>
                        <button onClick={async () => { await api.deleteJournalEntry(e.id); api.listJournalEntries(charId!).then(setEntries) }}
                          className="px-2 py-0.5 text-xs text-[var(--color-danger)] border border-[var(--color-danger)]/30 rounded hover:bg-[var(--color-danger)]/10">删除</button>
                      </div>
                      {title && (
                        <h4 className="text-sm font-bold mb-1" style={{ color: 'var(--color-accent)' }}>{title}</h4>
                      )}
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--color-text-secondary)', opacity: 0.85 }}>
                        <RichText content={body} isSysop={isGm} />
                      </p>
                      <p className="text-right text-xs mt-2" style={{ color: 'var(--color-accent-dim)' }}>——{fmtDate(e.game_date)}</p>
                    </div>
                  )}
                </div>
              )
            })}
            {entries.length === 0 && <p className="text-center text-[var(--color-text-muted)] py-4">暂无日志</p>}
          </div>
        </div>
      </div>
    </Layout>
  )
}
