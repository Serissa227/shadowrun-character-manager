/**
 * Custom borderless title bar - Neon Alley terminal style
 */
export default function TitleBar() {
  const isTauri = typeof window !== 'undefined' && (
    window.location.hostname === 'tauri.localhost' || window.location.protocol === 'tauri:'
  )

  const handleMinimize = async () => {
    try { const { getCurrentWindow } = await import('@tauri-apps/api/window'); await getCurrentWindow().minimize() } catch {}
  }
  const handleMaximize = async () => {
    try { const { getCurrentWindow } = await import('@tauri-apps/api/window'); await getCurrentWindow().toggleMaximize() } catch {}
  }
  const handleClose = async () => {
    try { const { getCurrentWindow } = await import('@tauri-apps/api/window'); await getCurrentWindow().close() } catch {}
  }

  if (!isTauri) return null

  return (
    <div
      data-tauri-drag-region
      style={{
        height: 32,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'linear-gradient(180deg, #0e0e1c 0%, #08081a 100%)',
        borderBottom: '1px solid rgba(0,212,255,0.08)',
        paddingLeft: 10,
        userSelect: 'none',
        WebkitUserSelect: 'none',
        flexShrink: 0,
        position: 'relative',
        zIndex: 99999,
      }}
    >
      {/* Left: app icon + NEON ALLEY with glow */}
      <div data-tauri-drag-region style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
        {/* Small dot indicator */}
        <span
          data-tauri-drag-region
          style={{
            fontSize: 11,
            fontFamily: "'JetBrains Mono', 'Cascadia Code', monospace",
            letterSpacing: 2,
            textTransform: 'uppercase',
            color: '#00d4ff',
            textShadow: '0 0 8px rgba(0,212,255,0.5), 0 0 20px rgba(0,212,255,0.2)',
            animation: 'titlePulse 4s ease-in-out infinite',
          }}
        >
          Neon Alley
        </span>
        <span data-tauri-drag-region style={{ fontSize: 9, color: '#333', fontFamily: 'monospace' }}>
          ▪ v0.1
        </span>
      </div>

      {/* Right: BBS terminal style controls [_] [□] [×] */}
      <div style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
        <TitleButton onClick={handleMinimize} hoverColor="#00d4ff" label="[‒]" />
        <TitleButton onClick={handleMaximize} hoverColor="#00d4ff" label="[□]" />
        <TitleButton onClick={handleClose} hoverColor="#ff3040" label="[×]" />
      </div>

      {/* CSS animation for title glow pulse */}
      <style>{`
        @keyframes titlePulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; text-shadow: 0 0 12px rgba(0,212,255,0.7), 0 0 30px rgba(0,212,255,0.3); }
        }
      `}</style>
    </div>
  )
}

function TitleButton({ onClick, hoverColor, label }: { onClick: () => void; hoverColor: string; label: string }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 38,
        height: 32,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'transparent',
        border: 'none',
        color: '#444',
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 12,
        cursor: 'pointer',
        transition: 'all 0.15s',
        letterSpacing: -1,
      }}
      onMouseEnter={e => {
        e.currentTarget.style.background = `${hoverColor}12`
        e.currentTarget.style.color = hoverColor
        e.currentTarget.style.textShadow = `0 0 8px ${hoverColor}50`
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = 'transparent'
        e.currentTarget.style.color = '#444'
        e.currentTarget.style.textShadow = 'none'
      }}
    >
      {label}
    </button>
  )
}
