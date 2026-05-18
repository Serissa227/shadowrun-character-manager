import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import { useWebSocket, type WsMessage } from '../stores/useWebSocket'
import type { Room, CharacterSummary, PendingChange } from '../types'
import Layout from '../components/Layout'
import NeonBBS from '../components/NeonBBS'
import { showToast } from '../components/CyberToast'

export default function RoomDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [room, setRoom] = useState<Room | null>(null)
  const [characters, setCharacters] = useState<CharacterSummary[]>([])
  const [selectedCharId, setSelectedCharId] = useState('')
  const [selectedCharDate, setSelectedCharDate] = useState<string | undefined>(undefined)
  const [notifications, setNotifications] = useState<string[]>([])
  const user = useAuthStore(s => s.user)
  const navigate = useNavigate()

  // Announcements removed - using NeonBBS component

  // .SR import
  const srFileRef = useRef<HTMLInputElement>(null)

  const handleWsMessage = useCallback((msg: WsMessage) => {
    if (msg.type === 'SystemNotice') {
      setNotifications(prev => [...prev.slice(-19), msg.message])
    }
    if (msg.type === 'CharacterUpdated' || msg.type === 'CharacterStatusChanged') {
      // Refresh character list
      if (id) api.listRoomCharacters(id).then(setCharacters).catch(() => {})
      setNotifications(prev => [...prev.slice(-19), `Character ${msg.character_id?.slice(0, 8)} ${msg.type === 'CharacterStatusChanged' ? `status: ${msg.status}` : 'updated'}`])
    }
  }, [id])

  const { connected } = useWebSocket(id || null, handleWsMessage)

  useEffect(() => {
    if (!id) return
    api.getRoom(id).then(setRoom).catch(console.error)
    api.listRoomCharacters(id).then(chars => {
      setCharacters(chars)
      // Auto-select player's own character
      const myChar = chars.find(c => c.user_id === user?.id)
      if (myChar && !selectedCharId) {
        setSelectedCharId(myChar.id)
        api.getCharacter(myChar.id).then(c => {
          setSelectedCharDate(c?.current_date || '2076-12-25')
        }).catch(() => setSelectedCharDate('2076-12-25'))
      }
    }).catch(console.error)
  }, [id])

  const isGm = room?.gm_id === user?.id || user?.role === 'admin'
  const [pendingChanges, setPendingChanges] = useState<PendingChange[]>([])

  // Load pending changes for GM
  useEffect(() => {
    if (!id || !isGm) return
    api.listRoomPendingChanges(id).then(setPendingChanges).catch(() => {})
  }, [id, isGm])

  // Count pending changes per character
  const pendingCountByChar: Record<string, number> = {}
  pendingChanges.forEach(pc => {
    pendingCountByChar[pc.character_id] = (pendingCountByChar[pc.character_id] || 0) + 1
  })

  const refreshPending = () => {
    if (id && isGm) api.listRoomPendingChanges(id).then(setPendingChanges).catch(() => {})
  }

  const [karmaCharId, setKarmaCharId] = useState('')
  const [karmaAmount, setKarmaAmount] = useState(1)
  const [karmaReason, setKarmaReason] = useState('')
  const [karmaLog, setKarmaLog] = useState<any[]>([])
  const [nuyenCharId, setNuyenCharId] = useState('')
  const [nuyenAmount, setNuyenAmount] = useState(1000)
  const [nuyenReason, setNuyenReason] = useState('')
  const [nuyenLog, setNuyenLog] = useState<any[]>([])

  useEffect(() => {
    if (!id) return
    api.listKarmaAwards(id).then(setKarmaLog).catch(() => {})
    api.listNuyenAwards(id).then(setNuyenLog).catch(() => {})
  }, [id])

  const handleSrImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      try {
        const data = JSON.parse(reader.result as string)
        const character = data.character || data
        if (character.id && characters.some(c => c.id === character.id)) {
          await api.updateCharacter(character.id, character)
        } else {
          await api.createCharacter(id || null, character)
        }
        if (id) api.listRoomCharacters(id).then(setCharacters).catch(() => {})
      } catch (err: any) {
        showToast('导入失败: ' + err.message, 'error')
      }
    }
    reader.readAsText(file)
    if (srFileRef.current) srFileRef.current.value = ''
  }

  const statusColor = (s: string) => {
    switch (s) {
      case 'Approved': return 'text-[var(--color-success)]'
      case 'Submitted': return 'text-[var(--color-warning)]'
      case 'Draft': return 'text-[var(--color-text-secondary)]'
      case 'InPlay': return 'text-[var(--color-accent)]'
      default: return ''
    }
  }


  return (
    <Layout>
      <div className="max-w-5xl mx-auto pb-16">
        {room && (
          <>
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold">{room.name}</h1>
                <div className="flex items-center gap-3 text-sm text-[var(--color-text-secondary)]">
                  <span>{isGm ? 'GM View' : 'Player View'}</span>
                  <span className={`flex items-center gap-1 ${connected ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                    <span className={`w-2 h-2 rounded-full ${connected ? 'bg-[var(--color-success)]' : 'bg-[var(--color-danger)]'}`} />
                    {connected ? 'Online' : 'Offline'}
                  </span>
                </div>
              </div>
              {/* Active character selector */}
              {characters.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--color-text-muted)]">当前角色:</span>
                  <select value={selectedCharId} onChange={e => {
                    setSelectedCharId(e.target.value)
                    if (e.target.value) {
                      api.getCharacter(e.target.value).then(c => {
                        setSelectedCharDate(c?.current_date || '2076-12-25')
                      }).catch(() => {})
                    }
                  }}
                    className="px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]">
                    <option value="">选择角色...</option>
                    {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}
              <div className="flex gap-2">
                <button onClick={() => srFileRef.current?.click()}
                  className="px-4 py-2 border border-[var(--color-border)] text-[var(--color-text-secondary)] rounded-lg hover:bg-[var(--color-bg-tertiary)] text-sm">
                  导入 .SR
                </button>
                <input ref={srFileRef} type="file" accept=".sr,.json" className="hidden" onChange={handleSrImport} />
                <button onClick={() => navigate(`/rooms/${id}/shop${selectedCharId ? `?character=${selectedCharId}` : ''}`)}
                  className="px-4 py-2 border border-[var(--color-accent-purple)] text-[var(--color-accent-purple)] rounded-lg hover:bg-[var(--color-accent-purple)]/10 text-sm">
                  商店 Shop
                </button>
                <button onClick={() => navigate(`/character/new?room=${id}`)}
                  className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90">
                  + New Character
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {/* Characters List - 2 cols */}
              <div className="col-span-2 space-y-2">
                <h2 className="text-sm font-bold text-[var(--color-text-secondary)] uppercase tracking-wider">Characters</h2>
                {characters.map(c => (
                  <div key={c.id}
                    className="flex items-center justify-between p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)] hover:border-[var(--color-accent-dim)] transition">
                    <div>
                      <h3 className="font-medium">{c.name}</h3>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        Updated: {new Date(c.updated_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`text-sm font-mono ${statusColor(c.status)}`}>{c.status}</span>
                      {pendingCountByChar[c.id] > 0 && (
                        <span className="px-1.5 py-0.5 bg-[var(--color-warning)] text-black text-xs font-bold rounded-full">
                          {pendingCountByChar[c.id]} 待审
                        </span>
                      )}
                      {isGm && c.status === 'Submitted' && (
                        <div className="flex gap-1">
                          <button onClick={() => api.updateCharacterStatus(c.id, 'Approved').then(() => api.listRoomCharacters(id!).then(setCharacters))}
                            className="px-2 py-1 text-xs bg-[var(--color-success)] text-black rounded hover:opacity-80">Approve</button>
                          <button onClick={() => api.updateCharacterStatus(c.id, 'Draft', 'Needs revision').then(() => api.listRoomCharacters(id!).then(setCharacters))}
                            className="px-2 py-1 text-xs bg-[var(--color-danger)] text-white rounded hover:opacity-80">Reject</button>
                        </div>
                      )}
                      <button onClick={() => navigate(`/character/${c.id}`)}
                        className="text-[var(--color-accent)] text-sm hover:underline">View</button>
                      {(isGm || c.user_id === user?.id) && (
                        <button onClick={async () => {
                          if (!confirm(`删除角色「${c.name}」？此操作不可撤销！`)) return
                          await api.deleteCharacter(c.id)
                          api.listRoomCharacters(id!).then(setCharacters)
                        }}
                          className="text-[var(--color-danger)] text-xs hover:underline">删除</button>
                      )}
                    </div>
                  </div>
                ))}
                {characters.length === 0 && (
                  <p className="text-[var(--color-text-muted)] text-center py-8">No characters yet.</p>
                )}
              </div>

              {/* Right sidebar */}
              <div className="space-y-4 max-h-[calc(100vh-12rem)] overflow-y-auto pr-1">
                {/* Neon Alley BBS */}
                {id && (
                  <div className="bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)] p-3">
                    <NeonBBS roomId={id} isGm={isGm} defaultDate={
                      isGm ? (selectedCharDate || '2076-12-25') : selectedCharDate
                    } />
                  </div>
                )}

                {/* System notifications */}
                {notifications.length > 0 && (
                  <div className="bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)] p-3">
                    <h3 className="text-xs font-bold text-[var(--color-text-secondary)] uppercase mb-2">系统通知</h3>
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {notifications.map((n, i) => (
                        <p key={i} className="text-xs text-[var(--color-text-secondary)]">{n}</p>
                      ))}
                    </div>
                  </div>
                )}


                {/* GM Pending Approval Queue */}
                {isGm && pendingChanges.length > 0 && (
                  <div className="bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-warning)]/50 p-3">
                    <h3 className="text-xs font-bold text-[var(--color-warning)] uppercase mb-2 flex items-center gap-2">
                      待审核 Pending
                      <span className="px-1.5 py-0.5 bg-[var(--color-warning)] text-black text-xs font-bold rounded-full">
                        {pendingChanges.length}
                      </span>
                    </h3>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {pendingChanges.map(pc => (
                        <div key={pc.id} className="p-2 bg-[var(--color-bg-tertiary)] rounded-lg">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-[var(--color-text-primary)]">{pc.character_name}</span>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--color-bg-secondary)] text-[var(--color-text-muted)]">
                              {pc.change_type === 'edit' ? '编辑' : pc.change_type === 'date_sync' ? '日期' : pc.change_type === 'journal' ? '日志' : '生活费'}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--color-text-secondary)] mb-1.5 truncate">{pc.description}</p>
                          <p className="text-xs text-[var(--color-text-muted)] mb-1.5">提交者: {pc.submitted_by_name}</p>
                          <div className="flex gap-1">
                            <button onClick={async () => {
                              await api.approveChange(pc.id)
                              refreshPending()
                              if (id) api.listRoomCharacters(id).then(setCharacters).catch(() => {})
                            }}
                              className="flex-1 px-2 py-1 text-xs bg-[var(--color-success)] text-black font-bold rounded hover:opacity-80">
                              批准
                            </button>
                            <button onClick={async () => {
                              await api.rejectChange(pc.id)
                              refreshPending()
                            }}
                              className="flex-1 px-2 py-1 text-xs bg-[var(--color-danger)] text-white font-bold rounded hover:opacity-80">
                              驳回
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* GM Karma Award */}
                {isGm && (
                  <div className="bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)] p-3">
                    <h3 className="text-xs font-bold text-[var(--color-accent)] uppercase mb-2">Karma 奖励</h3>
                    <select value={karmaCharId} onChange={e => setKarmaCharId(e.target.value)}
                      className="w-full px-2 py-1 mb-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]">
                      <option value="">选择角色...</option>
                      {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <div className="flex gap-1 mb-1.5">
                      <input type="number" value={karmaAmount} onChange={e => setKarmaAmount(+e.target.value)} min={-100} max={100}
                        className="w-16 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)]" />
                      <input value={karmaReason} onChange={e => setKarmaReason(e.target.value)} placeholder="原因..."
                        className="flex-1 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]" />
                    </div>
                    <button onClick={async () => {
                      if (!karmaCharId || !karmaReason.trim()) return
                      await api.awardKarma(id!, karmaCharId, karmaAmount, karmaReason.trim())
                      setKarmaReason('')
                      api.listKarmaAwards(id!).then(setKarmaLog).catch(() => {})
                    }}
                      className="w-full px-2 py-1.5 bg-[var(--color-accent)] text-black text-xs font-bold rounded hover:opacity-80">
                      发放 Karma
                    </button>
                    {/* Recent awards */}
                    {karmaLog.length > 0 && (
                      <div className="mt-2 space-y-0.5 max-h-32 overflow-y-auto">
                        {karmaLog.slice(0, 10).map((a: any) => (
                          <div key={a.id} className="text-xs text-[var(--color-text-secondary)] flex justify-between">
                            <span>{a.character_name}: {a.reason}</span>
                            <span className={`font-mono ${a.amount > 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                              {a.amount > 0 ? '+' : ''}{a.amount}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* GM Nuyen Award */}
                {isGm && (
                  <div className="bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)] p-3">
                    <h3 className="text-xs font-bold text-[var(--color-warning)] uppercase mb-2">新円 Nuyen</h3>
                    <select value={nuyenCharId} onChange={e => setNuyenCharId(e.target.value)}
                      className="w-full px-2 py-1 mb-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]">
                      <option value="">选择角色...</option>
                      {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <div className="flex gap-1 mb-1.5">
                      <input type="number" value={nuyenAmount} onChange={e => setNuyenAmount(+e.target.value)} step={500}
                        className="w-20 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)]" />
                      <input value={nuyenReason} onChange={e => setNuyenReason(e.target.value)} placeholder="原因..."
                        className="flex-1 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]" />
                    </div>
                    <button onClick={async () => {
                      if (!nuyenCharId || !nuyenReason.trim()) return
                      await api.awardNuyen(id!, nuyenCharId, nuyenAmount, nuyenReason.trim())
                      setNuyenReason('')
                      api.listNuyenAwards(id!).then(setNuyenLog).catch(() => {})
                    }}
                      className="w-full px-2 py-1.5 bg-[var(--color-warning)] text-black text-xs font-bold rounded hover:opacity-80">
                      发放新円
                    </button>
                    {nuyenLog.length > 0 && (
                      <div className="mt-2 space-y-0.5 max-h-24 overflow-y-auto">
                        {nuyenLog.slice(0, 8).map((a: any) => (
                          <div key={a.id} className="text-xs text-[var(--color-text-secondary)] flex justify-between">
                            <span>{a.character_name}: {a.reason}</span>
                            <span className="font-mono text-[var(--color-warning)]">{a.amount > 0 ? '+' : ''}{a.amount.toLocaleString()}¥</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* GM Edge Burn */}
                {isGm && (
                  <div className="bg-[var(--color-bg-secondary)] rounded-lg border border-[var(--color-border)] p-3">
                    <h3 className="text-xs font-bold text-[var(--color-danger)] uppercase mb-2">Edge 燃烧</h3>
                    <p className="text-xs text-[var(--color-text-muted)] mb-1.5">扣除角色Edge（不返还Karma）</p>
                    <select id="edge-char-select"
                      className="w-full px-2 py-1 mb-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]">
                      <option value="">选择角色...</option>
                      {characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <button onClick={async () => {
                      const sel = (document.getElementById('edge-char-select') as HTMLSelectElement)?.value
                      if (!sel) return
                      try {
                        const charData = await api.getCharacter(sel)
                        const currentEdge = charData?.special_attributes?.edge ?? 1
                        if (currentEdge <= 0) { showToast('Edge已为0', 'error'); return }
                        const updated = { ...charData, special_attributes: { ...charData.special_attributes, edge: currentEdge - 1 } }
                        await api.updateCharacter(sel, updated)
                        showToast(`${charData.name} Edge ${currentEdge} → ${currentEdge - 1}`, 'info')
                        if (id) api.listRoomCharacters(id).then(setCharacters).catch(() => {})
                      } catch (e: any) { showToast('失败: ' + e.message, 'error') }
                    }}
                      className="w-full px-2 py-1.5 bg-[var(--color-danger)] text-white text-xs font-bold rounded hover:opacity-80">
                      燃烧 Edge -1
                    </button>
                  </div>
                )}

                {/* GM Snapshot button */}
                {isGm && (
                  <button onClick={async () => {
                    const name = `Snapshot ${new Date().toLocaleString()}`
                    // Save to server silently
                    api.createSnapshot(id!, name).catch(() => {})
                    // Download as .srsession file locally
                    const snapshotData = {
                      format_version: '1.0',
                      session_name: `${room?.name || 'Session'} - ${name}`,
                      session_date: new Date().toISOString().slice(0, 10),
                      characters: characters,
                      exported_at: new Date().toISOString(),
                      checksum: 'none',
                    }
                    const blob = new Blob([JSON.stringify(snapshotData, null, 2)], { type: 'application/json' })
                    const url = URL.createObjectURL(blob)
                    const a = document.createElement('a')
                    a.href = url
                    a.download = `${room?.name || 'session'}-${new Date().toISOString().slice(0, 10)}.srsession`
                    a.click()
                    URL.revokeObjectURL(url)
                  }}
                    className="w-full px-3 py-2 border border-[var(--color-accent-purple)] text-[var(--color-accent-purple)] rounded-lg text-sm hover:bg-[var(--color-accent-purple)]/10 transition">
                    保存Session快照
                  </button>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  )
}
