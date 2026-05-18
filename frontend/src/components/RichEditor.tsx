import { useRef, useCallback, useState } from 'react'
import CyberPrompt from './CyberPrompt'

interface RichEditorProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  className?: string
}

type FormatType = 'bold' | 'italic' | 'strikethrough' | 'spoiler'

const FORMAT_MAP: Record<FormatType, { wrap: [string, string]; label: string; title: string }> = {
  bold:          { wrap: ['**', '**'],   label: 'B',  title: '加粗 Bold' },
  italic:        { wrap: ['*', '*'],     label: 'I',  title: '斜体 Italic' },
  strikethrough: { wrap: ['~~', '~~'],   label: 'S',  title: '删除线 Strikethrough' },
  spoiler:       { wrap: ['||', '||'],   label: '🔒', title: '涂黑块 Spoiler' },
}

export default function RichEditor({ value, onChange, placeholder, rows = 6, className = '' }: RichEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [showSpoilerPrompt, setShowSpoilerPrompt] = useState(false)
  const pendingSelection = useRef<{ start: number; end: number; selected: string; before: string; after: string } | null>(null)

  const applyFormat = useCallback((type: FormatType) => {
    const ta = textareaRef.current
    if (!ta) return
    const start = ta.selectionStart
    const end = ta.selectionEnd
    const before = value.slice(0, start)
    const selected = value.slice(start, end)
    const after = value.slice(end)

    if (type === 'spoiler') {
      pendingSelection.current = { start, end, selected, before, after }
      setShowSpoilerPrompt(true)
      return
    }

    const [pre, suf] = FORMAT_MAP[type].wrap
    onChange(before + pre + (selected || 'text') + suf + after)
    requestAnimationFrame(() => { ta.focus() })
  }, [value, onChange])

  const handleSpoilerConfirm = (pw: string) => {
    setShowSpoilerPrompt(false)
    const sel = pendingSelection.current
    if (!sel) return
    const content = sel.selected || '隐藏内容'
    const newValue = pw
      ? sel.before + '||' + content + '||' + pw + '||' + sel.after
      : sel.before + '||' + content + '||' + sel.after
    onChange(newValue)
    requestAnimationFrame(() => { textareaRef.current?.focus() })
  }

  return (
    <div className={className}>
      {/* Toolbar */}
      <div className="flex items-center gap-1 px-2 py-1 rounded-t border border-b-0"
        style={{ background: 'rgba(0,0,0,0.3)', borderColor: 'var(--color-border)' }}>
        {(Object.keys(FORMAT_MAP) as FormatType[]).map(type => (
          <button key={type} type="button" onClick={() => applyFormat(type)} title={FORMAT_MAP[type].title}
            className="px-2 py-0.5 text-xs font-mono rounded transition-colors hover:bg-[rgba(0,212,255,0.15)]"
            style={{
              color: '#00d4ff',
              fontWeight: type === 'bold' ? 700 : 400,
              fontStyle: type === 'italic' ? 'italic' : 'normal',
              textDecoration: type === 'strikethrough' ? 'line-through' : 'none',
            }}>
            {FORMAT_MAP[type].label}
          </button>
        ))}
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="w-full px-3 py-2 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-b text-xs font-mono text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none resize-none"
      />

      {/* Cyberpunk password prompt for spoiler */}
      {showSpoilerPrompt && (
        <CyberPrompt
          title="🔒 设置涂黑密码"
          placeholder="留空则仅 sysop 可见..."
          onConfirm={handleSpoilerConfirm}
          onCancel={() => setShowSpoilerPrompt(false)}
        />
      )}
    </div>
  )
}
