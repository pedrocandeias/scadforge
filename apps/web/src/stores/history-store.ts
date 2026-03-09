import { create } from 'zustand';
import type { Command } from '@openscad-studio/ui';

const MAX_SIZE = 200;

interface HistoryStore {
  past: Command[];
  future: Command[];
  maxSize: number;
  canUndo: boolean;
  canRedo: boolean;
  execute: (cmd: Command) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
}

export const useHistoryStore = create<HistoryStore>((set, get) => ({
  past: [],
  future: [],
  maxSize: MAX_SIZE,
  canUndo: false,
  canRedo: false,

  execute: (cmd) => {
    cmd.execute();
    set((s) => {
      const past = [...s.past, cmd].slice(-MAX_SIZE);
      return { past, future: [], canUndo: true, canRedo: false };
    });
  },

  undo: () => {
    const { past } = get();
    const cmd = past[past.length - 1];
    if (!cmd) return;
    cmd.undo();
    set((s) => {
      const next = s.past.slice(0, -1);
      const future = [cmd, ...s.future];
      return { past: next, future, canUndo: next.length > 0, canRedo: true };
    });
  },

  redo: () => {
    const { future } = get();
    const cmd = future[0];
    if (!cmd) return;
    cmd.execute();
    set((s) => {
      const past = [...s.past, cmd].slice(-MAX_SIZE);
      const next = s.future.slice(1);
      return { past, future: next, canUndo: true, canRedo: next.length > 0 };
    });
  },

  reset: () => set({ past: [], future: [], canUndo: false, canRedo: false }),
}));
