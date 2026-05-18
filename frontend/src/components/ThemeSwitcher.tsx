import { useState } from 'react'
import { useThemeStore, THEMES, type ThemeId } from '../stores/themeStore'

/** Floating panel for theme and fullscreen controls. */
export default function ThemeSwitcher() {
  const { themeId, setTheme } = useThemeStore()
  const [open, setOpen] = useState(false)

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {open && (
        <div className="mb-2 w-56 bg-[var(--color-bg-secondary)] border border-[var(--color-border)] rounded-xl shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-[var(--color-border)]">
            <div className="text-xs text-[var(--color-text-muted)] px-2 py-1">Theme</div>
            {(Object.keys(THEMES) as ThemeId[]).map(id => (
              <button
                key={id}
                onClick={() => setTheme(id)}
                className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition ${
                  themeId === id
                    ? 'bg-[var(--color-accent)]/20 text-[var(--color-accent)] font-bold'
                    : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)]'
                }`}
              >
                <span>{THEMES[id].icon}</span>
                <span>{THEMES[id].label}</span>
              </button>
            ))}
          </div>

          <div className="p-2">
            <button
              onClick={() => {
                if (document.fullscreenElement) document.exitFullscreen()
                else document.documentElement.requestFullscreen()
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-tertiary)] transition"
            >
              <span>[]</span>
              <span>{document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen'}</span>
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen(!open)}
        className="w-10 h-10 rounded-full bg-[var(--color-bg-secondary)] border border-[var(--color-border)] text-[var(--color-accent)] flex items-center justify-center shadow-lg hover:scale-110 transition-transform text-lg"
      >
        {THEMES[themeId].icon}
      </button>
    </div>
  )
}
