import { useEffect, useState, useCallback } from 'react'

interface Toast {
  id: number
  message: string
  type: 'success' | 'error' | 'info'
}

let nextId = 0
let addToastFn: ((msg: string, type: Toast['type']) => void) | null = null

/** Show a cyberpunk-style toast notification */
export function showToast(message: string, type: Toast['type'] = 'info') {
  addToastFn?.(message, type)
}

export default function CyberToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([])

  const addToast = useCallback((message: string, type: Toast['type']) => {
    const id = nextId++
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }, [])

  useEffect(() => {
    addToastFn = addToast
    return () => { addToastFn = null }
  }, [addToast])

  if (toasts.length === 0) return null

  return (
    <div className="fixed top-4 right-4 z-[9999] space-y-2 pointer-events-none" style={{ maxWidth: 360 }}>
      {toasts.map(t => {
        const border = t.type === 'success' ? 'var(--color-success)' : t.type === 'error' ? 'var(--color-danger)' : 'var(--color-accent)'
        const icon = t.type === 'success' ? '>' : t.type === 'error' ? '!' : '~'
        return (
          <div key={t.id}
            className="pointer-events-auto animate-[slideIn_0.3s_ease-out] px-4 py-3 rounded-lg shadow-lg backdrop-blur-sm"
            style={{
              background: 'rgba(10,10,20,0.92)',
              borderLeft: `3px solid ${border}`,
              boxShadow: `0 0 12px ${border}40`,
            }}>
            <div className="flex items-start gap-2">
              <span className="font-mono text-xs shrink-0 mt-0.5" style={{ color: border }}>[{icon}]</span>
              <span className="text-sm text-[var(--color-text-primary)] leading-snug">{t.message}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}
