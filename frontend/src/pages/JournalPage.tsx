import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import { t } from '../i18n'
import Layout from '../components/Layout'

type Tab = 'private' | 'public'

export default function JournalPage() {
  const { id: charId } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const [tab, setTab] = useState<Tab>('private')
  const [char, setChar] = useState<any>(null)
  const [error, setError] = useState('')

  // Private journal
  const [entries, setEntries] = useState<any[]>([])
  const [newDate, setNewDate] = useState('')
  const [newContent, setNewContent] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')

  // Room journal
  const [roomEntries, setRoomEntries] = useState<any[]>([])
  const [roomDate, setRoomDate] = useState('')
  const [roomContent, setRoomContent] = useState('')

  useEffect(() => {
    if (!charId) return
    api.getCharacter(charId).then(c => {
      setChar(c)
      // Default date to character's current game date
      if (c?.current_date) {
        const d = new Date(c.current_date)
        setNewDate(d.toISOString().slice(0, 10))
        setRoomDate(d.toISOString().slice(0, 10))
      }
    }).catch(e => setError(e.message))
    reloadPrivate()
  }, [charId])

  useEffect(() => {
    if (tab === 'public' && char?.room_id) {
      api.listRoomJournal(char.room_id).then(setRoomEntries).catch(() => {})
    }
  }, [tab, char?.room_id])

  const reloadPrivate = () => {
    if (!charId) return
    api.listJournalEntries(charId).then(setEntries).catch(() => {})
  }

  const handleAddPrivate = async () => {
    if (!charId || !newContent.trim()) return
    try {
      await api.createJournalEntry(charId, newDate, newContent.trim())
      setNewContent('')
      reloadPrivate()
    } catch (e: any) {
      setError(e.message)
    }
  }

  const handleDeletePrivate = async (entryId: string) => {
    try {
      await api.deleteJournalEntry(entryId)
      reloadPrivate()
    } catch (e: any) {
      setError(e.message)
    }
  }

  const handleStartEdit = (entry: any) => {
    setEditingId(entry.id)
    setEditContent(entry.content)
  }

  const handleSaveEdit = async () => {
    if (!editingId || !editContent.trim()) return
    try {
      await api.updateJournalEntry(editingId, editContent.trim())
      setEditingId(null)
      setEditContent('')
      reloadPrivate()
    } catch (e: any) {
      setError(e.message)
    }
  }

  const handleAddRoom = async () => {
    if (!char?.room_id || !roomContent.trim()) return
    try {
      await api.createRoomJournal(char.room_id, roomDate, roomContent.trim())
      setRoomContent('')
      api.listRoomJournal(char.room_id).then(setRoomEntries).catch(() => {})
    } catch (e: any) {
      setError(e.message)
    }
  }

  const isGm = user?.role === 'admin' || user?.role === 'gm'

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '--'
    const d = new Date(dateStr)
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
  }

  return (
    <Layout>
      <div className="max-w-3xl mx-auto">
        {/* Top bar */}
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => navigate(`/character/${charId}`)}
            className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] transition text-sm">
            &larr; 返回角色卡
          </button>
          <h1 className="text-xl font-bold">{t('journal.title')}</h1>
          <div />
        </div>

        {error && <p className="text-[var(--color-danger)] mb-3 text-sm">{error}</p>}

        {/* Tabs */}
        <div className="flex gap-1 mb-4">
          <button onClick={() => setTab('private')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              tab === 'private'
                ? 'bg-[var(--color-accent)] text-black'
                : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
            }`}>
            {t('journal.private')}
          </button>
          <button onClick={() => setTab('public')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              tab === 'public'
                ? 'bg-[var(--color-accent)] text-black'
                : 'bg-[var(--color-bg-tertiary)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
            }`}>
            {t('journal.public')}
          </button>
        </div>

        {/* Private Journal Tab */}
        {tab === 'private' && (
          <div>
            {/* Add entry form */}
            <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
              <h3 className="text-sm font-bold text-[var(--color-accent)] mb-2">{t('journal.add')}</h3>
              <div className="flex gap-2 mb-2">
                <input type="date" value={newDate} onChange={e => setNewDate(e.target.value)}
                  className="px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
              </div>
              <textarea value={newContent} onChange={e => setNewContent(e.target.value)} rows={3}
                placeholder="记录今天发生的事..."
                className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none mb-2" />
              <button onClick={handleAddPrivate} disabled={!newContent.trim()}
                className="px-4 py-2 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 text-sm disabled:opacity-50">
                添加 Add
              </button>
            </div>

            {/* Entry list */}
            <div className="space-y-3">
              {entries.map((entry: any) => (
                <div key={entry.id} className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                  <div className="flex items-start justify-between mb-2">
                    <span className="text-sm font-mono text-[var(--color-accent)]">{formatDate(entry.game_date)}</span>
                    <div className="flex gap-1">
                      <button onClick={() => handleStartEdit(entry)}
                        className="px-2 py-1 text-xs border border-[var(--color-border)] rounded hover:bg-[var(--color-bg-tertiary)]">
                        编辑
                      </button>
                      <button onClick={() => handleDeletePrivate(entry.id)}
                        className="px-2 py-1 text-xs border border-[var(--color-danger)]/30 text-[var(--color-danger)] rounded hover:bg-[var(--color-danger)]/10">
                        删除
                      </button>
                    </div>
                  </div>
                  {editingId === entry.id ? (
                    <div>
                      <textarea value={editContent} onChange={e => setEditContent(e.target.value)} rows={3}
                        className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-accent)] rounded text-sm text-[var(--color-text-primary)] focus:outline-none resize-none mb-2" />
                      <div className="flex gap-2">
                        <button onClick={handleSaveEdit}
                          className="px-3 py-1 bg-[var(--color-accent)] text-black font-bold rounded text-xs hover:opacity-90">保存</button>
                        <button onClick={() => { setEditingId(null); setEditContent('') }}
                          className="px-3 py-1 border border-[var(--color-border)] rounded text-xs hover:bg-[var(--color-bg-tertiary)]">取消</button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm whitespace-pre-wrap">{entry.content}</p>
                  )}
                  <p className="text-xs text-[var(--color-text-muted)] mt-2">
                    {new Date(entry.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
              {entries.length === 0 && (
                <p className="text-center text-[var(--color-text-muted)] py-8">暂无日记条目 No journal entries</p>
              )}
            </div>
          </div>
        )}

        {/* Room Journal Tab */}
        {tab === 'public' && (
          <div>
            {/* GM add entry form */}
            {isGm && char?.room_id && (
              <div className="mb-4 p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                <h3 className="text-sm font-bold text-[var(--color-accent-purple)] mb-2">添加房间公告 Add Room Event</h3>
                <div className="flex gap-2 mb-2">
                  <input type="date" value={roomDate} onChange={e => setRoomDate(e.target.value)}
                    className="px-3 py-1.5 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
                </div>
                <textarea value={roomContent} onChange={e => setRoomContent(e.target.value)} rows={3}
                  placeholder="房间公告内容..."
                  className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-sm text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none mb-2" />
                <button onClick={handleAddRoom} disabled={!roomContent.trim()}
                  className="px-4 py-2 bg-[var(--color-accent-purple)] text-white font-bold rounded-lg hover:opacity-90 text-sm disabled:opacity-50">
                  发布 Post
                </button>
              </div>
            )}

            {!char?.room_id && (
              <p className="text-center text-[var(--color-text-muted)] py-8">角色未关联房间 Character not linked to a room</p>
            )}

            {/* Room event list */}
            <div className="space-y-3">
              {roomEntries.map((entry: any) => (
                <div key={entry.id} className="p-4 bg-[var(--color-bg-card)] rounded-lg border border-[var(--color-border)]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-mono text-[var(--color-accent-purple)]">{formatDate(entry.game_date)}</span>
                    <span className="text-xs text-[var(--color-text-muted)]">{entry.author_name}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{entry.content}</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-2">
                    {new Date(entry.created_at).toLocaleString()}
                  </p>
                </div>
              ))}
              {roomEntries.length === 0 && char?.room_id && (
                <p className="text-center text-[var(--color-text-muted)] py-8">暂无房间公告 No room events</p>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  )
}
