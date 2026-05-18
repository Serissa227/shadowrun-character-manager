import { useState, useEffect, useRef } from 'react'

interface CyberPromptProps {
  title: string
  placeholder?: string
  isPassword?: boolean
  onConfirm: (value: string) => void
  onCancel: () => void
}

/** Cyberpunk-styled floating input prompt (replaces window.prompt) */
export default function CyberPrompt({ title, placeholder, isPassword, onConfirm, onCancel }: CyberPromptProps) {
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { inputRef.current?.focus() }, [])

  const handleSubmit = () => { onConfirm(value); setValue('') }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(3px)',
    }} onClick={onCancel}>
      <div onClick={e => e.stopPropagation()} style={{
        width: 320, padding: 20,
        background: 'linear-gradient(180deg, #12122a 0%, #0a0a1a 100%)',
        border: '1px solid rgba(0,212,255,0.2)',
        borderRadius: 8,
        boxShadow: '0 0 30px rgba(0,212,255,0.1), 0 4px 20px rgba(0,0,0,0.5)',
      }}>
        {/* Title with glow */}
        <p style={{
          fontSize: 13, fontFamily: "'JetBrains Mono', monospace",
          color: '#00d4ff', marginBottom: 12,
          textShadow: '0 0 8px rgba(0,212,255,0.4)',
          letterSpacing: 1,
        }}>
          {title}
        </p>

        {/* Input */}
        <input
          ref={inputRef}
          type={isPassword ? 'password' : 'text'}
          value={value}
          onChange={e => setValue(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') handleSubmit(); if (e.key === 'Escape') onCancel() }}
          placeholder={placeholder || ''}
          style={{
            width: '100%', padding: '8px 12px',
            background: '#080816',
            border: '1px solid rgba(0,212,255,0.15)',
            borderRadius: 4,
            color: '#e0e0e8',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 13,
            outline: 'none',
            boxSizing: 'border-box',
          }}
          onFocus={e => { e.target.style.borderColor = 'rgba(0,212,255,0.4)'; e.target.style.boxShadow = '0 0 8px rgba(0,212,255,0.15)' }}
          onBlur={e => { e.target.style.borderColor = 'rgba(0,212,255,0.15)'; e.target.style.boxShadow = 'none' }}
        />

        {/* Buttons */}
        <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
          <button onClick={onCancel} style={{
            padding: '6px 16px', fontSize: 12,
            fontFamily: "'JetBrains Mono', monospace",
            background: 'transparent',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 4, color: '#666', cursor: 'pointer',
          }}>取消</button>
          <button onClick={handleSubmit} style={{
            padding: '6px 16px', fontSize: 12,
            fontFamily: "'JetBrains Mono', monospace",
            background: 'rgba(0,212,255,0.15)',
            border: '1px solid rgba(0,212,255,0.3)',
            borderRadius: 4, color: '#00d4ff', cursor: 'pointer',
            textShadow: '0 0 6px rgba(0,212,255,0.3)',
          }}>确认</button>
        </div>
      </div>
    </div>
  )
}

/** Alert-style notification (replaces window.alert) */
export function CyberAlert({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 100000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.6)',
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        width: 280, padding: 20,
        background: 'linear-gradient(180deg, #1a0a0a 0%, #0a0a1a 100%)',
        border: '1px solid rgba(255,60,60,0.2)',
        borderRadius: 8,
        boxShadow: '0 0 20px rgba(255,60,60,0.1)',
        textAlign: 'center',
      }}>
        <p style={{
          fontSize: 13, fontFamily: "'JetBrains Mono', monospace",
          color: '#ff5050', marginBottom: 14,
          textShadow: '0 0 6px rgba(255,80,80,0.3)',
        }}>
          {message}
        </p>
        <button onClick={onClose} style={{
          padding: '6px 20px', fontSize: 12,
          fontFamily: "'JetBrains Mono', monospace",
          background: 'rgba(255,60,60,0.1)',
          border: '1px solid rgba(255,60,60,0.3)',
          borderRadius: 4, color: '#ff5050', cursor: 'pointer',
        }}>OK</button>
      </div>
    </div>
  )
}
