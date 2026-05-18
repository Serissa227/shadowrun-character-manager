import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../stores/authStore'
import { t } from '../i18n'

export default function Layout({ children }: { children: React.ReactNode }) {
  const user = useAuthStore(s => s.user)
  const logout = useAuthStore(s => s.logout)
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = () => { logout(); navigate('/login') }

  const navItems = [
    { path: '/rooms', label: t('nav.rooms') },
    ...(user?.role === 'admin' ? [
      { path: '/admin', label: t('nav.admin') },
      { path: '/data', label: t('nav.data') },
    ] : []),
  ]

  const isActive = (path: string) => location.pathname.startsWith(path)
  const roleLabel = user?.role === 'admin' ? t('role.admin') : user?.role === 'gm' ? t('role.gm') : t('role.player')

  return (
    <div className="min-h-screen bg-[var(--color-bg-primary)]">
      <nav className="bg-[var(--color-bg-secondary)] border-b border-[var(--color-border)] px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link to="/rooms" className="font-bold text-lg brand-text flex items-center gap-2">
              <img src="/icon.png" alt="" className="w-7 h-7" style={{ filter: 'brightness(1.3)' }}
                onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
              <span><span className="text-[var(--color-accent)]">Shadowrun</span><span className="text-[var(--color-text-secondary)]"> CM</span></span>
            </Link>
            <div className="flex gap-1">
              {navItems.map(item => (
                <Link key={item.path} to={item.path}
                  className={`px-3 py-1.5 rounded-md text-sm transition ${
                    isActive(item.path) ? 'bg-[var(--color-bg-tertiary)] text-[var(--color-accent)]' : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  }`}>{item.label}</Link>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-[var(--color-text-secondary)]">
              {user?.display_name}
              <span className={`ml-1.5 px-1.5 py-0.5 rounded text-xs font-mono ${
                user?.role === 'admin' ? 'bg-[var(--color-accent-purple)] text-white' : user?.role === 'gm' ? 'bg-[var(--color-accent)] text-black' : 'bg-[var(--color-bg-tertiary)]'
              }`}>{roleLabel}</span>
            </span>
            <button onClick={handleLogout} className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition">{t('nav.logout')}</button>
          </div>
        </div>
      </nav>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
    </div>
  )
}
