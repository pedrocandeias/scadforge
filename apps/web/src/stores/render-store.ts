import { create } from 'zustand';
import type { Mesh } from '@openscad-studio/ui';

interface RenderStore {
  mesh: Mesh | null;
  error: string | null;
  isRendering: boolean;
  log: string;
  renderTime: number | null; // seconds
  setRenderResult: (mesh: Mesh, log: string, renderTime: number | null) => void;
  setRenderError: (error: string) => void;
  setRendering: (isRendering: boolean) => void;
  clearLog: () => void;
  invalidateMesh: () => void;
}

export const useRenderStore = create<RenderStore>((set) => ({
  mesh: null,
  error: null,
  isRendering: false,
  log: '',
  renderTime: null,
  setRenderResult: (mesh, log, renderTime) =>
    set({ mesh, error: null, log, renderTime, isRendering: false }),
  // Intentionally does NOT clear mesh — keeps last good geometry visible
  // while showing the error overlay. Mesh is replaced on next successful render.
  setRenderError: (error) => set({ error, isRendering: false }),
  setRendering: (isRendering) => set({ isRendering }),
  clearLog: () => set({ log: '', error: null, renderTime: null }),
  invalidateMesh: () => set({ mesh: null, error: null }),
}));
