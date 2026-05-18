import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuthStore } from '../stores/authStore'
import { useServerStore } from '../stores/serverStore'
import { t } from '../i18n'

export default function LoginPage() {
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [showServerConfig, setShowServerConfig] = useState(false)
  const [newServerName, setNewServerName] = useState('')
  const [newServerUrl, setNewServerUrl] = useState('')
  const navigate = useNavigate()
  const { servers, activeUrl, setActiveUrl, addServer, removeServer } = useServerStore()
  const setAuth = useAuthStore(s => s.setAuth)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = isRegister
        ? await api.register(username, password, displayName || username)
        : await api.login(username, password)
      setAuth(res.token, res.user)
      navigate(res.user.role === 'admin' ? '/admin' : '/rooms')
    } catch (err: any) {
      setError(err.message || 'Error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg-primary)]">
      <div className="w-full max-w-md p-8 bg-[var(--color-bg-secondary)] rounded-xl border border-[var(--color-border)]">
        <h1 className="text-2xl font-bold text-center mb-2">
          <span className="text-[var(--color-accent)]">Shadowrun</span> Toolkit
        </h1>
        <p className="text-[var(--color-text-secondary)] text-center text-sm mb-8">{t('auth.subtitle')}</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input type="text" placeholder={t('auth.username')} value={username} onChange={e => setUsername(e.target.value)}
            className="w-full px-4 py-3 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
          {isRegister && (
            <input type="text" placeholder={t('auth.displayName')} value={displayName} onChange={e => setDisplayName(e.target.value)}
              className="w-full px-4 py-3 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
          )}
          <input type="password" placeholder={t('auth.password')} value={password} onChange={e => setPassword(e.target.value)}
            className="w-full px-4 py-3 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded-lg text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none" />
          {error && <p className="text-[var(--color-danger)] text-sm">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full py-3 bg-[var(--color-accent)] text-black font-bold rounded-lg hover:opacity-90 disabled:opacity-50 transition">
            {loading ? '...' : isRegister ? t('auth.register') : t('auth.login')}
          </button>
        </form>
        <p className="text-center text-[var(--color-text-secondary)] text-sm mt-4">
          <button onClick={() => setIsRegister(!isRegister)} className="text-[var(--color-accent)] hover:underline">
            {isRegister ? t('auth.switchToLogin') : t('auth.switchToRegister')}
          </button>
        </p>

        {/* Server selector */}
        <div className="mt-6 pt-4 border-t border-[var(--color-border)]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[var(--color-text-muted)]">服务器: {servers.find(s => s.url === activeUrl)?.name || activeUrl}</span>
            <button onClick={() => setShowServerConfig(!showServerConfig)}
              className="text-xs text-[var(--color-accent)] hover:underline">{showServerConfig ? '收起' : '设置'}</button>
          </div>
          {showServerConfig && (
            <div className="space-y-2">
              {servers.map(s => (
                <div key={s.url} className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm cursor-pointer transition ${
                  s.url === activeUrl ? 'bg-[var(--color-accent)]/15 border border-[var(--color-accent)]/30' : 'bg-[var(--color-bg-tertiary)] hover:bg-[var(--color-bg-tertiary)]/80'
                }`} onClick={() => setActiveUrl(s.url)}>
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-xs text-[var(--color-text-muted)] font-mono">{s.url}</div>
                  </div>
                  {s.url !== 'http://localhost:3000' && s.url !== 'http://49.233.204.250:3000' && (
                    <button onClick={e => { e.stopPropagation(); removeServer(s.url) }}
                      className="text-[var(--color-danger)] text-xs px-1">&times;</button>
                  )}
                </div>
              ))}
              <div className="flex gap-1 mt-2">
                <input value={newServerName} onChange={e => setNewServerName(e.target.value)} placeholder="名称"
                  className="flex-1 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)]" />
                <input value={newServerUrl} onChange={e => setNewServerUrl(e.target.value)} placeholder="http://ip:port"
                  className="flex-1 px-2 py-1 bg-[var(--color-bg-tertiary)] border border-[var(--color-border)] rounded text-xs text-[var(--color-text-primary)] font-mono" />
                <button onClick={() => { if (newServerName && newServerUrl) { addServer(newServerName, newServerUrl); setNewServerName(''); setNewServerUrl('') }}}
                  className="px-2 py-1 bg-[var(--color-accent)] text-black text-xs font-bold rounded">+</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
