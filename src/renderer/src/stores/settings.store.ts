import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AIProviderConfig } from '@shared/types/ai.types'
import type { HeaderRandomization } from '@shared/types/attack.types'

export type AppTheme = 'phosphor' | 'matrix' | 'arctic' | 'sakura' | 'ghost'

interface SettingsStore {
  aiProvider:       AIProviderConfig
  locale:           string
  evolutionEnabled: boolean
  proxyUrl:         string
  // appearance
  theme:      AppTheme
  uiZoom:     number
  logVisible: boolean
  logHeight:  number
  scanlines:  boolean
  dotGrid:    boolean

  headerRandomization: HeaderRandomization

  setAIProvider:           (c: AIProviderConfig) => void
  setLocale:               (l: string) => void
  setEvolutionEnabled:     (v: boolean) => void
  setProxyUrl:             (url: string) => void
  setTheme:                (t: AppTheme) => void
  setUiZoom:               (z: number) => void
  setLogVisible:           (v: boolean) => void
  setLogHeight:            (h: number) => void
  setScanlines:            (v: boolean) => void
  setDotGrid:              (v: boolean) => void
  setHeaderRandomization:  (v: HeaderRandomization) => void
}

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      aiProvider:       { type: 'local' },
      locale:           'pt_BR',
      evolutionEnabled: false,
      proxyUrl:         '',
      theme:      'phosphor',
      uiZoom:     1.25,
      logVisible: true,
      logHeight:  180,
      scanlines:  false,
      dotGrid:    true,
      headerRandomization: {
        enabled:  false,
        selected: ['User-Agent', 'sec-ch-ua', 'sec-ch-ua-mobile', 'sec-ch-ua-platform', 'Accept-Language'],
      },

      setAIProvider:           (aiProvider)           => set({ aiProvider }),
      setLocale:               (locale)               => set({ locale }),
      setEvolutionEnabled:     (evolutionEnabled)     => set({ evolutionEnabled }),
      setProxyUrl:             (proxyUrl)             => set({ proxyUrl }),
      setTheme:                (theme)                => set({ theme }),
      setUiZoom:               (uiZoom)               => set({ uiZoom }),
      setLogVisible:           (logVisible)           => set({ logVisible }),
      setLogHeight:            (logHeight)            => set({ logHeight }),
      setScanlines:            (scanlines)            => set({ scanlines }),
      setDotGrid:              (dotGrid)              => set({ dotGrid }),
      setHeaderRandomization:  (headerRandomization)  => set({ headerRandomization }),
    }),
    { name: 'lurebuster-settings' }
  )
)
