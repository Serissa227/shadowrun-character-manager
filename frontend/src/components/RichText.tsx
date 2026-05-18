import { useState } from 'react'
import CyberPrompt, { CyberAlert } from './CyberPrompt'

interface RichTextProps {
  content: string
  isSysop?: boolean
}

type Segment =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'strikethrough'; value: string }
  | { type: 'spoiler'; value: string; password: string }

function parseRichText(input: string): Segment[] {
  const segments: Segment[] = []
  const regex = /\*\*(.+?)\*\*|~~(.+?)~~|\|\|(.+?)\|\|([^|]*)\|\||\|\|(.+?)\|\||\*(.+?)\*/g
  let lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) segments.push({ type: 'text', value: input.slice(lastIndex, match.index) })
    if (match[1] !== undefined) segments.push({ type: 'bold', value: match[1] })
    else if (match[2] !== undefined) segments.push({ type: 'strikethrough', value: match[2] })
    else if (match[3] !== undefined) segments.push({ type: 'spoiler', value: match[3], password: match[4] || '' })
    else if (match[5] !== undefined) segments.push({ type: 'spoiler', value: match[5], password: '' })
    else if (match[6] !== undefined) segments.push({ type: 'italic', value: match[6] })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < input.length) segments.push({ type: 'text', value: input.slice(lastIndex) })
  return segments
}

function SpoilerSpan({ text, password, isSysop }: { text: string; password: string; isSysop: boolean }) {
  const [revealed, setRevealed] = useState(isSysop)
  const [showPrompt, setShowPrompt] = useState(false)
  const [showAlert, setShowAlert] = useState<string | null>(null)

  const handleClick = () => {
    if (revealed) return
    if (isSysop) { setRevealed(true); return }
    if (!password) { setShowAlert('仅 sysop 可查看此内容'); return }
    setShowPrompt(true)
  }

  return (
    <>
      <span
        onClick={handleClick}
        style={revealed ? {
          background: 'rgba(0,212,255,0.08)', borderRadius: 2, padding: '0 3px',
        } : {
          // Hidden state: render a solid black block with placeholder chars of the same length.
          // This guarantees the real text is never in the DOM, preventing any leak via
          // text-shadow inheritance, selection, copy-paste, dev tools inspection, etc.
          display: 'inline-block',
          background: '#000',
          color: '#000',
          textShadow: 'none',
          borderRadius: 2,
          padding: '0 3px',
          cursor: 'pointer',
          userSelect: 'none',
          minWidth: `${text.length * 0.6}em`,
        }}
        title={revealed ? '' : (password ? '🔒 点击输入密码' : '🔒 sysop only')}
      >
        {revealed ? text : '█'.repeat(Math.max(1, text.length))}
      </span>

      {showPrompt && (
        <CyberPrompt
          title="🔒 输入解密密码"
          placeholder="password..."
          isPassword
          onConfirm={pw => {
            setShowPrompt(false)
            if (pw === password) setRevealed(true)
            else setShowAlert('密码错误 ACCESS DENIED')
          }}
          onCancel={() => setShowPrompt(false)}
        />
      )}
      {showAlert && <CyberAlert message={showAlert} onClose={() => setShowAlert(null)} />}
    </>
  )
}

export default function RichText({ content, isSysop = false }: RichTextProps) {
  return (
    <span>
      {content.split('\n').map((line, li) => (
        <span key={li}>
          {li > 0 && <br />}
          {parseRichText(line).map((seg, si) => {
            switch (seg.type) {
              case 'bold': return <strong key={si} style={{ fontWeight: 700 }}>{seg.value}</strong>
              case 'italic': return <em key={si}>{seg.value}</em>
              case 'strikethrough': return <del key={si} style={{ color: 'var(--color-text-muted)', opacity: 0.7 }}>{seg.value}</del>
              case 'spoiler': return <SpoilerSpan key={si} text={seg.value} password={seg.password} isSysop={isSysop} />
              default: return <span key={si}>{seg.value}</span>
            }
          })}
        </span>
      ))}
    </span>
  )
}
