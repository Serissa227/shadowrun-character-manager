import { create } from 'zustand'
import type { UserInfo } from '../types'

interface AuthState {
  token: string | null
  user: UserInfo | null
  setAuth: (token: string, user: UserInfo) => void
  logout: () => void
  isLoggedIn: () => boolean
  isAdmin: () => boolean
  isGmOrAbove: () => boolean
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('token'),
  user: JSON.parse(localStorage.getItem('user') || 'null'),

  setAuth: (token, user) => {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(user))
    set({ token, user })
  },

  logout: () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    set({ token: null, user: null })
  },

  isLoggedIn: () => !!get().token,
  isAdmin: () => get().user?.role === 'admin',
  isGmOrAbove: () => get().user?.role === 'admin' || get().user?.role === 'gm',
}))
