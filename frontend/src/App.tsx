import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './stores/authStore'
import { api } from './api/client'
import ThemeSwitcher from './components/ThemeSwitcher'
import TitleBar from './components/TitleBar'

// Client version — must match tauri.conf.json
const CLIENT_VERSION = '0.2.0'

/** Compare semver "a.b.c" strings. Returns negative if a<b, 0 if equal, positive if a>b */
function compareVersion(a: string, b: string): number {
  const pa = a.split('.').map(n => parseInt(n) || 0)
  const pb = b.split('.').map(n => parseInt(n) || 0)
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0)
  }
  return 0
}

function VersionGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'checking' | 'ok' | 'outdated' | 'pass'>('checking')
  const [minVersion, setMinVersion] = useState('')
  const [log, setLog] = useState<string[]>([])
  const addLog = (msg: string) => { console.log('[VersionGate]', msg); setLog(prev => [...prev, `${new Date().toLocaleTimeString()} ${msg}`]) }

  useEffect(() => {
    const serverUrl = localStorage.getItem('activeServer') || 'http://localhost:3000'
    addLog(`服务器地址: ${serverUrl}`)
    addLog(`客户端版本: ${CLIENT_VERSION}`)
    addLog('正在检查版本...')

    const timeout = setTimeout(() => {
      addLog('超时3秒，跳过版本检查')
      setState(s => s === 'checking' ? 'pass' : s)
    }, 3000)

    api.getVersion()
      .then(v => {
        clearTimeout(timeout)
        addLog(`服务器响应: min=${v.min_client_version}, latest=${v.latest_client_version}`)
        setMinVersion(v.min_client_version)
        if (compareVersion(CLIENT_VERSION, v.min_client_version) < 0) {
          addLog('版本过低，拦截')
          setState('outdated')
        } else {
          addLog('版本OK')
          setState('ok')
        }
      })
      .catch(e => {
        clearTimeout(timeout)
        addLog(`连接失败: ${e.message || e}`)
        setState('pass')
      })
    return () => clearTimeout(timeout)
  }, [])

  const LogPanel = () => log.length > 0 ? (
    <div style={{ position: 'fixed', bottom: 10, left: 10, right: 10, background: 'rgba(0,0,0,0.8)', border: '1px solid #333', borderRadius: 4, padding: '8px 12px', fontFamily: 'monospace', fontSize: '11px', color: '#888', maxHeight: '120px', overflowY: 'auto' }}>
      {log.map((l, i) => <div key={i}>{l}</div>)}
    </div>
  ) : null

  // Checking: brief loading screen (max 3s, then auto-pass)
  if (state === 'checking') {
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a1a2e', color: '#00d4ff', fontFamily: 'monospace' }}>
        <div>正在连接服务器... Connecting...</div>
        <LogPanel />
      </div>
    )
  }

  // ONLY block on outdated — offline/error just passes through to login page
  if (state === 'outdated') {
    return (
      <div style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1a1a2e', color: '#00d4ff', fontFamily: 'monospace', flexDirection: 'column', gap: '1rem', padding: '2rem', textAlign: 'center' }}>
        <div style={{ fontSize: '2rem', color: '#ff5050', textShadow: '0 0 10px rgba(255,80,80,0.5)' }}>⚠ 客户端版本过低</div>
        <div style={{ color: '#f5c542' }}>当前版本: {CLIENT_VERSION}</div>
        <div style={{ color: '#00ff80' }}>所需最低版本: {minVersion}</div>
        <div style={{ maxWidth: '500px', color: '#80e0f0', marginTop: '1rem' }}>
          请前往 GitHub / 分发渠道下载最新版 Shadowrun Toolkit 安装包并重新安装。
        </div>
        <div style={{ color: '#888', fontSize: '0.85rem', marginTop: '1rem' }}>
          新版修复了 BBS 涂黑块泄漏等安全问题
        </div>
      </div>
    )
  }

  return <>{children}</>
}
import LoginPage from './pages/LoginPage'
import RoomsPage from './pages/RoomsPage'
import RoomDetailPage from './pages/RoomDetailPage'
import AdminPage from './pages/AdminPage'
import DataBrowserPage from './pages/DataBrowserPage'
import WizardPage from './pages/wizard/WizardPage'
import CharacterSheetPage from './pages/CharacterSheetPage'
import SINPage from './pages/SINPage'
import CalendarPage from './pages/CalendarPage'
import JournalPage from './pages/JournalPage'
import InventoryPage from './pages/InventoryPage'
import ShopPage from './pages/ShopPage'
import CyberToastContainer from './components/CyberToast'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const isLoggedIn = useAuthStore(s => s.isLoggedIn)()
  if (!isLoggedIn) return <Navigate to="/login" replace />
  return <>{children}</>
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const isAdmin = useAuthStore(s => s.isAdmin)()
  if (!isAdmin) return <Navigate to="/rooms" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <>
    <CyberToastContainer />
    <TitleBar />
    <VersionGate>
    <BrowserRouter>
      <ThemeSwitcher />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/rooms" element={<ProtectedRoute><RoomsPage /></ProtectedRoute>} />
        <Route path="/rooms/:id" element={<ProtectedRoute><RoomDetailPage /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute><AdminRoute><AdminPage /></AdminRoute></ProtectedRoute>} />
        <Route path="/data" element={<ProtectedRoute><AdminRoute><DataBrowserPage /></AdminRoute></ProtectedRoute>} />
        <Route path="/character/new" element={<ProtectedRoute><WizardPage /></ProtectedRoute>} />
        <Route path="/character/:id" element={<ProtectedRoute><CharacterSheetPage /></ProtectedRoute>} />
        <Route path="/character/:id/sins" element={<ProtectedRoute><SINPage /></ProtectedRoute>} />
        <Route path="/character/:id/calendar" element={<ProtectedRoute><CalendarPage /></ProtectedRoute>} />
        <Route path="/character/:id/journal" element={<ProtectedRoute><JournalPage /></ProtectedRoute>} />
        <Route path="/character/:id/inventory" element={<ProtectedRoute><InventoryPage /></ProtectedRoute>} />
        <Route path="/rooms/:id/shop" element={<ProtectedRoute><ShopPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/rooms" replace />} />
      </Routes>
    </BrowserRouter>
    </VersionGate>
    </>
  )
}
