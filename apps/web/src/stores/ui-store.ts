import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { EditorMode, ViewportMode, GridSettings } from '@openscad-studio/ui';

const defaultGridSettings: GridSettings = {
  enabled: true,
  snapIncrement: 1,
  visible: true,
};

interface UIStore {
  activeMode: EditorMode;
  viewportMode: ViewportMode;
  leftPaneWidth: number;
  consoleHeight: number;
  consoleOpen: boolean;
  aiPanelOpen: boolean;
  theme: 'dark' | 'light';
  shortcutsOpen: boolean;
  gridSettings: GridSettings;
  projectName: string | null;
  setActiveMode: (mode: EditorMode) => void;
  setViewportMode: (mode: ViewportMode) => void;
  setLeftPaneWidth: (width: number) => void;
  setConsoleOpen: (open: boolean) => void;
  setAIPanelOpen: (open: boolean) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setShortcutsOpen: (open: boolean) => void;
  setGridSettings: (settings: Partial<GridSettings>) => void;
  setProjectName: (name: string | null) => void;
}

export const useUIStore = create<UIStore>()(
  persist(
    (set) => ({
      activeMode: 'code',
      viewportMode: 'solid',
      leftPaneWidth: 50,
      consoleHeight: 180,
      consoleOpen: true,
      aiPanelOpen: false,
      theme: 'dark',
      shortcutsOpen: false,
      gridSettings: defaultGridSettings,
      projectName: null,
      setActiveMode: (mode) => set({ activeMode: mode }),
      setViewportMode: (mode) => set({ viewportMode: mode }),
      setLeftPaneWidth: (width) => set({ leftPaneWidth: width }),
      setConsoleOpen: (open) => set({ consoleOpen: open }),
      setAIPanelOpen: (open) => set({ aiPanelOpen: open }),
      setTheme: (theme) => set({ theme }),
      setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
      setGridSettings: (settings) =>
        set((s) => ({ gridSettings: { ...s.gridSettings, ...settings } })),
      setProjectName: (name) => set({ projectName: name }),
    }),
    {
      name: 'openscad-studio-ui',
      partialize: (s) => ({
        activeMode: s.activeMode,
        leftPaneWidth: s.leftPaneWidth,
        consoleOpen: s.consoleOpen,
        theme: s.theme,
        gridSettings: s.gridSettings,
      }),
    },
  ),
);
