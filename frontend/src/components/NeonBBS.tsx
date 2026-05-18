import { useEffect, useState, useCallback, useRef } from 'react'
import { api } from '../api/client'
import CyberDatePicker from './CyberDatePicker'
import RichEditor from './RichEditor'
import RichText from './RichText'

interface NeonBBSProps {
  roomId: string
  isGm: boolean
  defaultDate?: string // character's current game date "YYYY-MM-DD"
}

// Structured content encoding inside journal content field:
// AUTHOR:name\nTITLE:title\nPINNED:true\n---\ncontent body
interface ParsedPost {
  id: string
  author: string
  title: string
  body: string
  pinned: boolean
  isGm: boolean // derived from author_name containing "[sysop]"
  gameDate: string
  createdAt: string
  raw: any
}

interface FloatingWindow {
  id: string
  post: ParsedPost
  x: number
  y: number
  zIndex: number
}

function encodePost(author: string, title: string, body: string, pinned: boolean, isSysop: boolean): string {
  const lines: string[] = []
  lines.push(`AUTHOR:${isSysop ? '[sysop] ' : ''}${author}`)
  lines.push(`TITLE:${title}`)
  if (pinned) lines.push('PINNED:true')
  lines.push('---')
  lines.push(body)
  return lines.join('\n')
}

function decodePost(entry: any): ParsedPost {
  const content: string = entry.content || ''
  const sepIdx = content.indexOf('\n---\n')

  if (sepIdx === -1) {
    // Legacy/plain content with no structured header
    return {
      id: entry.id,
      author: entry.author_name || 'Anonymous',
      title: '',
      body: content,
      pinned: false,
      isGm: false,
      gameDate: entry.game_date || '',
      createdAt: entry.created_at || '',
      raw: entry,
    }
  }

  const header = content.slice(0, sepIdx)
  const body = content.slice(sepIdx + 5) // skip \n---\n

  let author = entry.author_name || 'Anonymous'
  let title = ''
  let pinned = false
  let isGmPost = false

  for (const line of header.split('\n')) {
    if (line.startsWith('AUTHOR:')) {
      author = line.slice(7)
      // Support both old [GM] and new [sysop] tags
      if (author.startsWith('[GM] ') || author.startsWith('[sysop] ')) {
        isGmPost = true
        author = author.startsWith('[GM] ') ? author.slice(5) : author.slice(8)
      }
    } else if (line.startsWith('TITLE:')) {
      title = line.slice(6)
    } else if (line.startsWith('PINNED:true')) {
      pinned = true
    }
  }

  return { id: entry.id, author, title, body, pinned, isGm: isGmPost, gameDate: entry.game_date || '', createdAt: entry.created_at || '', raw: entry }
}

function fmtDate(s: string): string {
  if (!s) return '--'
  const d = new Date(s)
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max) + '...' : s
}

export default function NeonBBS({ roomId, isGm, defaultDate }: NeonBBSProps) {
  const [posts, setPosts] = useState<ParsedPost[]>([])
  const [floatingWindows, setFloatingWindows] = useState<FloatingWindow[]>([])
  const [showForm, setShowForm] = useState(false)
  const [nextZIndex, setNextZIndex] = useState(100)
  const windowOffset = useRef(0)

  // Form state
  const [formAuthor, setFormAuthor] = useState('')
  const [formTitle, setFormTitle] = useState('')
  const [formContent, setFormContent] = useState('')
  const [formDate, setFormDate] = useState(defaultDate || new Date().toISOString().slice(0, 10))
  const [formPinned, setFormPinned] = useState(false)
  const [formAsPlayer, setFormAsPlayer] = useState(false) // GM toggle: post as player
  const [submitting, setSubmitting] = useState(false)

  const reload = useCallback(() => {
    api.listRoomJournal(roomId).then(entries => {
      const parsed = entries.map(decodePost)
      // Sort: pinned first, then by game_date descending, then by created_at descending
      parsed.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1
        if (!a.pinned && b.pinned) return 1
        const dateComp = b.gameDate.localeCompare(a.gameDate)
        if (dateComp !== 0) return dateComp
        return b.createdAt.localeCompare(a.createdAt)
      })
      setPosts(parsed)
    }).catch(() => {})
  }, [roomId])

  useEffect(() => { reload() }, [reload])

  useEffect(() => {
    if (defaultDate) setFormDate(defaultDate)
  }, [defaultDate])

  const handleSubmit = async () => {
    if (!formTitle.trim() || !formContent.trim()) return
    setSubmitting(true)
    try {
      // Determine if post should show sysop badge
      const postAsSysop = isGm && !formAsPlayer
      // Non-GM always uses defaultDate; GM can choose custom date
      const dateToUse = isGm ? formDate : (defaultDate || new Date().toISOString().slice(0, 10))
      const encoded = encodePost(formAuthor.trim() || 'Anonymous', formTitle.trim(), formContent.trim(), formPinned, postAsSysop)
      await api.createRoomJournal(roomId, dateToUse, encoded)
      setFormAuthor('')
      setFormTitle('')
      setFormContent('')
      setFormPinned(false)
      setFormAsPlayer(false)
      setShowForm(false)
      reload()
    } catch (_e) { /* ignore */ }
    setSubmitting(false)
  }

  const handleDelete = async (postId: string) => {
    try {
      await api.deleteRoomJournal(postId)
      setFloatingWindows(prev => prev.filter(w => w.id !== postId))
      reload()
    } catch (_e) { /* ignore */ }
  }

  const handleTogglePin = async (post: ParsedPost) => {
    try {
      const newPinned = !post.pinned
      const encoded = encodePost(post.author, post.title, post.body, newPinned, post.isGm)
      await api.updateRoomJournal(post.id, encoded)
      setFloatingWindows(prev => prev.filter(w => w.id !== post.id))
      reload()
    } catch (_e) { /* ignore */ }
  }

  // Open a new floating window for a post
  const openFloatingWindow = (post: ParsedPost) => {
    // Don't open duplicates
    if (floatingWindows.some(w => w.id === post.id)) {
      // Bring to front instead
      bringToFront(post.id)
      return
    }
    const offset = windowOffset.current * 30
    windowOffset.current = (windowOffset.current + 1) % 8
    const newZ = nextZIndex + 1
    setNextZIndex(newZ)
    setFloatingWindows(prev => [...prev, {
      id: post.id,
      post,
      x: 80 + offset,
      y: 60 + offset,
      zIndex: newZ,
    }])
  }

  const closeFloatingWindow = (id: string) => {
    setFloatingWindows(prev => prev.filter(w => w.id !== id))
  }

  const bringToFront = (id: string) => {
    const newZ = nextZIndex + 1
    setNextZIndex(newZ)
    setFloatingWindows(prev => prev.map(w => w.id === id ? { ...w, zIndex: newZ } : w))
  }

  const updateWindowPosition = (id: string, x: number, y: number) => {
    setFloatingWindows(prev => prev.map(w => w.id === id ? { ...w, x, y } : w))
  }

  return (
    <div className="relative">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-bold uppercase tracking-wider font-mono"
            style={{ color: '#ff2d95', textShadow: '0 0 10px rgba(255,45,149,0.5), 0 0 20px rgba(255,45,149,0.2)' }}>
          Neon Alley BBS
        </h3>
        {defaultDate ? (
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-2 py-0.5 text-xs font-mono border rounded transition-colors"
            style={{ borderColor: 'rgba(0,212,255,0.4)', color: '#00d4ff' }}
          >
            + POST
          </button>
        ) : (
          <span className="text-[9px] text-[var(--color-text-muted)]">需要角色</span>
        )}
      </div>

      {/* Post form - floating popup modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
          onClick={() => setShowForm(false)}
        >
          <div
            className="w-full max-w-md mx-4 rounded-lg border p-5"
            style={{
              background: 'var(--color-bg-secondary)',
              borderColor: 'rgba(0,212,255,0.3)',
              boxShadow: '0 0 30px rgba(0,212,255,0.1)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Popup header */}
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold font-mono uppercase tracking-wider" style={{ color: '#00d4ff' }}>
                New Transmission
              </h4>
              <button
                onClick={() => setShowForm(false)}
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] text-lg font-mono leading-none px-1"
              >
                X
              </button>
            </div>

            {/* Author + Date row */}
            <div className="grid grid-cols-2 gap-3 mb-3">
              <input
                value={formAuthor}
                onChange={e => setFormAuthor(e.target.value)}
                placeholder="Author name..."
                className="px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
              />
              {isGm ? (
                <CyberDatePicker value={formDate} onChange={setFormDate} />
              ) : (
                <div className="px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-muted)] flex items-center">
                  {fmtDate(defaultDate || '')}
                </div>
              )}
            </div>

            {/* Title */}
            <input
              value={formTitle}
              onChange={e => setFormTitle(e.target.value)}
              placeholder="Post title..."
              className="w-full px-3 py-2 mb-3 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs font-mono text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
            />

            {/* Content */}
            <RichEditor
              value={formContent}
              onChange={setFormContent}
              rows={8}
              placeholder="Post content..."
              className="mb-3"
            />

            {/* Controls row */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {isGm && (
                  <>
                    <label className="flex items-center gap-1 text-xs text-[var(--color-text-muted)] cursor-pointer">
                      <input type="checkbox" checked={formPinned} onChange={e => setFormPinned(e.target.checked)}
                        className="accent-[var(--color-accent)]" />
                      <span className="font-mono">PIN</span>
                    </label>
                    <label className="flex items-center gap-1 text-xs text-[var(--color-text-muted)] cursor-pointer">
                      <input type="checkbox" checked={formAsPlayer} onChange={e => setFormAsPlayer(e.target.checked)}
                        className="accent-[var(--color-accent)]" />
                      <span className="font-mono">以玩家身份发帖</span>
                    </label>
                  </>
                )}
              </div>
              <button
                onClick={handleSubmit}
                disabled={submitting || !formTitle.trim() || !formContent.trim()}
                className="px-4 py-1.5 text-xs font-bold font-mono rounded disabled:opacity-40 transition-colors"
                style={{ background: '#00d4ff', color: '#000' }}
              >
                {submitting ? '...' : 'TRANSMIT'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post list - scrollable */}
      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 bbs-scroll">
        {posts.length === 0 && (
          <p className="text-xs text-[var(--color-text-muted)] font-mono text-center py-4 opacity-60">
            // NO TRANSMISSIONS //
          </p>
        )}
        {posts.map(post => (
          <div
            key={post.id}
            onClick={() => openFloatingWindow(post)}
            className="p-2 rounded cursor-pointer transition-all border group"
            style={{
              background: 'rgba(0,0,0,0.2)',
              borderColor: post.pinned ? 'rgba(0,212,255,0.3)' : 'rgba(255,255,255,0.05)',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLDivElement).style.borderColor = post.isGm ? 'rgba(0,212,255,0.5)' : 'rgba(0,212,255,0.4)'
              ;(e.currentTarget as HTMLDivElement).style.background = 'rgba(0,0,0,0.35)'
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLDivElement).style.borderColor = post.pinned ? 'rgba(0,212,255,0.3)' : 'rgba(255,255,255,0.05)'
              ;(e.currentTarget as HTMLDivElement).style.background = 'rgba(0,0,0,0.2)'
            }}
          >
            <div className="flex items-start justify-between gap-1">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  {post.pinned && (
                    <span className="text-[10px] font-mono font-bold" style={{ color: '#ff8c00', textShadow: '0 0 4px rgba(255,140,0,0.3)' }} title="置顶 Pinned">
                      [📌]
                    </span>
                  )}
                  <span className="text-xs font-mono font-bold truncate"
                        style={post.isGm
                          ? { color: '#ff70c0', textShadow: '0 0 4px rgba(255,112,192,0.15)' }
                          : { color: '#f5c542' }
                        }>
                    {post.title || '(Untitled)'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-mono text-[var(--color-text-muted)]">
                  <span style={post.isGm ? { color: '#00d4ff' } : {}}>
                    {post.isGm && <span className="mr-0.5" style={{ color: '#e040a0', fontWeight: 'bold', textShadow: '0 0 4px rgba(224,64,160,0.3)' }}>sysop</span>}
                    {!post.isGm && post.author}
                    {post.isGm && <span className="ml-0.5">{post.author}</span>}
                  </span>
                  <span>{fmtDate(post.gameDate)}</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-[var(--color-text-muted)] opacity-50 shrink-0 mt-0.5">
                <RichText content={truncate(post.body, 30)} isSysop={isGm} />
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Floating draggable post windows */}
      {floatingWindows.map(fw => (
        <DraggablePostWindow
          key={fw.id}
          fw={fw}
          isGm={isGm}
          onClose={closeFloatingWindow}
          onBringToFront={bringToFront}
          onMove={updateWindowPosition}
          onDelete={handleDelete}
          onTogglePin={handleTogglePin}
        />
      ))}

      {/* Custom scrollbar styles */}
      <style>{`
        .bbs-scroll::-webkit-scrollbar { width: 4px; }
        .bbs-scroll::-webkit-scrollbar-track { background: rgba(0,0,0,0.2); border-radius: 2px; }
        .bbs-scroll::-webkit-scrollbar-thumb { background: rgba(0,212,255,0.3); border-radius: 2px; }
        .bbs-scroll::-webkit-scrollbar-thumb:hover { background: rgba(0,212,255,0.5); }
      `}</style>
    </div>
  )
}

// Draggable floating post window component
function DraggablePostWindow({
  fw,
  isGm,
  onClose,
  onBringToFront,
  onMove,
  onDelete,
  onTogglePin,
}: {
  fw: FloatingWindow
  isGm: boolean
  onClose: (id: string) => void
  onBringToFront: (id: string) => void
  onMove: (id: string, x: number, y: number) => void
  onDelete: (id: string) => void
  onTogglePin: (post: ParsedPost) => void
}) {
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null)
  const windowRef = useRef<HTMLDivElement>(null)

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault()
    onBringToFront(fw.id)
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: fw.x,
      origY: fw.y,
    }

    const handleMouseMove = (me: MouseEvent) => {
      if (!dragRef.current) return
      const dx = me.clientX - dragRef.current.startX
      const dy = me.clientY - dragRef.current.startY
      onMove(fw.id, dragRef.current.origX + dx, dragRef.current.origY + dy)
    }

    const handleMouseUp = () => {
      dragRef.current = null
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  const post = fw.post

  return (
    <div
      ref={windowRef}
      className="fixed rounded-lg border overflow-hidden"
      style={{
        left: `${fw.x}px`,
        top: `${fw.y}px`,
        zIndex: fw.zIndex,
        width: '420px',
        maxHeight: '60vh',
        background: 'var(--color-bg-secondary)',
        borderColor: post.isGm ? 'rgba(0,212,255,0.4)' : 'rgba(0,212,255,0.3)',
        boxShadow: post.isGm
          ? '0 4px 30px rgba(0,212,255,0.15), 0 0 1px rgba(0,212,255,0.3)'
          : '0 4px 30px rgba(0,0,0,0.4), 0 0 1px rgba(0,212,255,0.2)',
      }}
      onClick={() => onBringToFront(fw.id)}
    >
      {/* Draggable title bar */}
      <div
        className="flex items-center justify-between px-3 py-2 cursor-move select-none"
        style={{
          background: 'rgba(0,0,0,0.3)',
          borderBottom: '1px solid var(--color-border)',
        }}
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {post.pinned && (
            <span className="text-[10px] font-mono px-1 rounded shrink-0" style={{ color: '#00d4ff', border: '1px solid rgba(0,212,255,0.3)' }}>PIN</span>
          )}
          {post.isGm && (
            <span className="text-[10px] font-mono font-bold px-1 rounded shrink-0" style={{ color: '#00d4ff', border: '1px solid rgba(0,212,255,0.3)' }}>sysop</span>
          )}
          <span className="text-xs font-bold font-mono truncate"
                style={{ color: '#f5c542' }}>
            {post.title || '(Untitled)'}
          </span>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onClose(fw.id) }}
          className="text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] text-sm font-mono leading-none px-1 shrink-0 ml-2"
        >
          X
        </button>
      </div>

      {/* Window body */}
      <div className="p-4 overflow-y-auto" style={{ maxHeight: 'calc(60vh - 80px)' }}>
        {/* Author + date */}
        <div className="flex items-center gap-3 mb-3 text-xs font-mono text-[var(--color-text-muted)]">
          <span style={post.isGm ? { color: '#00d4ff' } : {}}>
            {post.isGm && <span className="font-bold mr-1">sysop</span>}
            {post.author}
          </span>
          <span>{fmtDate(post.gameDate)}</span>
        </div>

        {/* Content */}
        <div
          className="text-sm font-mono leading-relaxed mb-4"
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: '12px',
            ...(post.isGm
              ? { color: '#80e0f0', textShadow: '0 0 8px rgba(0,212,255,0.25), 0 0 16px rgba(0,212,255,0.08)' }
              : { color: 'var(--color-text-secondary)' }
            ),
          }}
        >
          <RichText content={post.body} isSysop={isGm} />
        </div>

        {/* GM controls - only GM sees pin/delete */}
        {isGm && (
          <div className="flex gap-2 pt-2" style={{ borderTop: '1px solid var(--color-border)' }}>
            <button
              onClick={(e) => { e.stopPropagation(); onTogglePin(post) }}
              className="px-2 py-1 text-xs font-mono border rounded transition-colors"
              style={{ borderColor: 'rgba(0,212,255,0.3)', color: '#00d4ff' }}
            >
              {post.pinned ? 'UNPIN' : 'PIN'}
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(post.id) }}
              className="px-2 py-1 text-xs font-mono border rounded transition-colors"
              style={{ borderColor: 'rgba(255,80,80,0.3)', color: '#ff5050' }}
            >
              DELETE
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
