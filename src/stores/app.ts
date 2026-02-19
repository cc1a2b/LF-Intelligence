import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type Theme = 'light' | 'dark' | 'system';

export interface AppSettings {
  theme: Theme;
  dataDirectory: string;
  defaultModelPath: string;
  defaultQuantization: '4bit' | '8bit' | 'fp16';
  gpuEnabled: boolean;
  maxConcurrentAgents: number;
  autoSaveInterval: number;
  sidebarCollapsed: boolean;
  encryptionEnabled: boolean;
  auditLoggingEnabled: boolean;
  vectorDbPath: string;
  maxCacheSize: number;
}

interface AppSettingsStore {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetSettings: () => void;
  getEffectiveTheme: () => 'light' | 'dark';
}

const defaultSettings: AppSettings = {
  theme: 'system',
  dataDirectory: '',
  defaultModelPath: '',
  defaultQuantization: 'fp16',
  gpuEnabled: true,
  maxConcurrentAgents: 4,
  autoSaveInterval: 30000,
  sidebarCollapsed: false,
  encryptionEnabled: false,
  auditLoggingEnabled: true,
  vectorDbPath: '',
  maxCacheSize: 1024,
};

export const useAppSettings = create<AppSettingsStore>()(
  persist(
    (set, get) => ({
      settings: defaultSettings,
      updateSettings: (partial) =>
        set((state) => ({
          settings: { ...state.settings, ...partial },
        })),
      resetSettings: () => set({ settings: defaultSettings }),
      getEffectiveTheme: () => {
        const { theme } = get().settings;
        if (theme === 'system') {
          return window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'dark'
            : 'light';
        }
        return theme;
      },
    }),
    {
      name: 'lfip-app-settings',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
