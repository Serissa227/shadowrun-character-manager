import { useState, useEffect, useCallback } from 'react'

interface CyberDatePickerProps {
  value: string // "YYYY-MM-DD"
  onChange: (date: string) => void
  minDate?: string
  label?: string
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function parseDate(s: string): [number, number, number] {
  if (!s) return [2076, 12, 25]
  const parts = s.split('-')
  return [parseInt(parts[0], 10) || 2076, parseInt(parts[1], 10) || 1, parseInt(parts[2], 10) || 1]
}

function clampDay(year: number, month: number, day: number): number {
  return Math.min(Math.max(1, day), daysInMonth(year, month))
}

export default function CyberDatePicker({ value, onChange, minDate, label }: CyberDatePickerProps) {
  const [year, month, day] = parseDate(value)
  const [flash, setFlash] = useState<string | null>(null)

  const emit = useCallback((y: number, m: number, d: number) => {
    const clamped = clampDay(y, m, d)
    const dateStr = `${y}-${pad2(m)}-${pad2(clamped)}`
    if (minDate && dateStr < minDate) return
    onChange(dateStr)
  }, [onChange, minDate])

  const doFlash = (col: string) => setFlash(col)
  useEffect(() => { if (flash) { const t = setTimeout(() => setFlash(null), 200); return () => clearTimeout(t) } }, [flash])

  const incYear = () => { doFlash('y'); emit(year + 1, month, day) }
  const decYear = () => { doFlash('y'); emit(year - 1, month, day) }
  const incMonth = () => { doFlash('m'); month >= 12 ? emit(year + 1, 1, day) : emit(year, month + 1, day) }
  const decMonth = () => { doFlash('m'); month <= 1 ? emit(year - 1, 12, day) : emit(year, month - 1, day) }
  const incDay = () => { doFlash('d'); const max = daysInMonth(year, month); day >= max ? (month >= 12 ? emit(year+1,1,1) : emit(year,month+1,1)) : emit(year,month,day+1) }
  const decDay = () => { doFlash('d'); day <= 1 ? (month <= 1 ? emit(year-1,12,daysInMonth(year-1,12)) : emit(year,month-1,daysInMonth(year,month-1))) : emit(year,month,day-1) }

  const numStyle = (col: string) => ({
    color: flash === col ? 'var(--color-accent)' : 'var(--color-text-primary)',
    textShadow: flash === col ? '0 0 10px var(--color-accent)' : 'none',
    transition: 'all 0.15s',
  })

  return (
    <div className="inline-flex flex-col gap-0.5">
      {label && <span className="text-[10px] text-[var(--color-text-muted)] uppercase tracking-wider mb-0.5 font-mono">{label}</span>}

      <div className="inline-flex items-center bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg px-2 py-1 hover:border-[var(--color-accent-dim)] transition-colors">
        {/* Year */}
        <div className="flex flex-col items-center">
          <UpBtn onClick={incYear} />
          <span className="font-mono text-lg font-bold w-12 text-center leading-none py-0.5" style={numStyle('y')}>{year}</span>
          <DownBtn onClick={decYear} />
        </div>

        <span className="text-[var(--color-text-muted)] font-mono text-sm mx-1 select-none">-</span>

        {/* Month */}
        <div className="flex flex-col items-center">
          <UpBtn onClick={incMonth} />
          <span className="font-mono text-lg font-bold w-8 text-center leading-none py-0.5" style={numStyle('m')}>{pad2(month)}</span>
          <DownBtn onClick={decMonth} />
        </div>

        <span className="text-[var(--color-text-muted)] font-mono text-sm mx-1 select-none">-</span>

        {/* Day */}
        <div className="flex flex-col items-center">
          <UpBtn onClick={incDay} />
          <span className="font-mono text-lg font-bold w-8 text-center leading-none py-0.5" style={numStyle('d')}>{pad2(clampDay(year, month, day))}</span>
          <DownBtn onClick={decDay} />
        </div>
      </div>
    </div>
  )
}

function UpBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} tabIndex={-1}
      className="w-10 h-5 flex items-center justify-center text-[var(--color-accent)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-accent)]/10 rounded transition-all cursor-pointer select-none text-sm">
      ▲
    </button>
  )
}

function DownBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} tabIndex={-1}
      className="w-10 h-5 flex items-center justify-center text-[var(--color-accent)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-accent)]/10 rounded transition-all cursor-pointer select-none text-sm">
      ▼
    </button>
  )
}
