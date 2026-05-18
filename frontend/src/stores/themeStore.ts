import { create } from 'zustand'

export type ThemeId = 'default' | 'cyberpunk' | 'silicon' | 'comfort'

export interface ThemeColors {
  bgPrimary: string
  bgSecondary: string
  bgTertiary: string
  bgCard: string
  accent: string
  accentPurple: string
  accentDim: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  border: string
  danger: string
  success: string
  warning: string
}

export const THEMES: Record<ThemeId, { label: string; icon: string; colors: ThemeColors; cssClass: string }> = {
  default: {
    label: '默认（无特效）',
    icon: '◇',
    cssClass: '',
    colors: {
      bgPrimary: '#0f0f1a',
      bgSecondary: '#1a1a2e',
      bgTertiary: '#22223a',
      bgCard: '#252540',
      accent: '#00d4ff',
      accentPurple: '#7b2ff7',
      accentDim: '#00a0cc',
      textPrimary: '#e0e0e8',
      textSecondary: '#8888a0',
      textMuted: '#555570',
      border: '#333355',
      danger: '#ff4466',
      success: '#00cc88',
      warning: '#ffaa00',
    },
  },
  cyberpunk: {
    label: '赛博朋克',
    icon: '◇',
    cssClass: 'theme-cyberpunk',
    colors: {
      bgPrimary: '#0a0a14',
      bgSecondary: '#10101e',
      bgTertiary: '#181830',
      bgCard: '#1c1c38',
      accent: '#00d4ff',
      accentPurple: '#ff003c',
      accentDim: '#00a0cc',
      textPrimary: '#e0e8f0',
      textSecondary: '#6080a0',
      textMuted: '#304060',
      border: '#1a2a44',
      danger: '#ff003c',
      success: '#00ffaa',
      warning: '#fcee09',
    },
  },
  silicon: {
    label: '硅晶之梦',
    icon: '◇',
    cssClass: 'theme-silicon',
    colors: {
      // dark neon style: deep purple bg + crimson red accent + cyan secondary
      bgPrimary: '#0a0418',
      bgSecondary: '#120c24',
      bgTertiary: '#1a1230',
      bgCard: '#20183a',
      accent: '#e03050',       // crimson red (偏红主色)
      accentPurple: '#40d8c8', // cyan/turquoise
      accentDim: '#b82040',
      textPrimary: '#e8d8f0',
      textSecondary: '#9080b0',
      textMuted: '#5a4878',
      border: '#2e1848',
      danger: '#e03050',
      success: '#40d8c8',
      warning: '#f0d840',
    },
  },
  comfort: {
    label: '自然',
    icon: '◇',
    cssClass: 'theme-comfort',
    colors: {
      bgPrimary: '#141e14',
      bgSecondary: '#1c2a1c',
      bgTertiary: '#243024',
      bgCard: '#2a362a',
      accent: '#66cc66',
      accentPurple: '#88b488',
      accentDim: '#4a9a4a',
      textPrimary: '#c8dcc8',
      textSecondary: '#88a888',
      textMuted: '#557755',
      border: '#2e4a2e',
      danger: '#cc6666',
      success: '#66cc66',
      warning: '#ccaa44',
    },
  },
}

interface ThemeState {
  themeId: ThemeId
  setTheme: (id: ThemeId) => void
}

function applyTheme(id: ThemeId) {
  const { colors, cssClass } = THEMES[id]
  const root = document.documentElement

  root.style.setProperty('--color-bg-primary', colors.bgPrimary)
  root.style.setProperty('--color-bg-secondary', colors.bgSecondary)
  root.style.setProperty('--color-bg-tertiary', colors.bgTertiary)
  root.style.setProperty('--color-bg-card', colors.bgCard)
  root.style.setProperty('--color-accent', colors.accent)
  root.style.setProperty('--color-accent-purple', colors.accentPurple)
  root.style.setProperty('--color-accent-dim', colors.accentDim)
  root.style.setProperty('--color-text-primary', colors.textPrimary)
  root.style.setProperty('--color-text-secondary', colors.textSecondary)
  root.style.setProperty('--color-text-muted', colors.textMuted)
  root.style.setProperty('--color-border', colors.border)
  root.style.setProperty('--color-danger', colors.danger)
  root.style.setProperty('--color-success', colors.success)
  root.style.setProperty('--color-warning', colors.warning)

  document.body.classList.remove('theme-cyberpunk', 'theme-silicon', 'theme-transistor', 'theme-comfort')
  if (cssClass) document.body.classList.add(cssClass)
}

export const useThemeStore = create<ThemeState>((set) => {
  const saved = localStorage.getItem('theme') as ThemeId | null
  const initial = saved && THEMES[saved] ? saved : 'cyberpunk'
  setTimeout(() => applyTheme(initial), 0)

  return {
    themeId: initial,
    setTheme: (id) => {
      localStorage.setItem('theme', id)
      applyTheme(id)
      set({ themeId: id })
    },
  }
})
