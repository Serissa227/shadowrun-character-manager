import { create } from 'zustand'

export interface ServerConfig {
  name: string
  url: string
}

const DEFAULT_SERVERS: ServerConfig[] = [
  { name: '本地服务器', url: 'http://localhost:3000' },
  { name: '官方服务器', url: 'http://49.233.204.250:3000' },
]

interface ServerState {
  servers: ServerConfig[]
  activeUrl: string
  setActiveUrl: (url: string) => void
  addServer: (name: string, url: string) => void
  removeServer: (url: string) => void
}

export const useServerStore = create<ServerState>((set, get) => {
  const saved = localStorage.getItem('servers')
  const savedActive = localStorage.getItem('activeServer')
  const servers = saved ? JSON.parse(saved) : DEFAULT_SERVERS
  const activeUrl = savedActive || DEFAULT_SERVERS[1].url // 默认官方服务器

  return {
    servers,
    activeUrl,
    setActiveUrl: (url) => {
      localStorage.setItem('activeServer', url)
      set({ activeUrl: url })
    },
    addServer: (name, url) => {
      const { servers } = get()
      const updated = [...servers, { name, url }]
      localStorage.setItem('servers', JSON.stringify(updated))
      set({ servers: updated })
    },
    removeServer: (url) => {
      const { servers } = get()
      const updated = servers.filter(s => s.url !== url)
      localStorage.setItem('servers', JSON.stringify(updated))
      set({ servers: updated })
    },
  }
})
