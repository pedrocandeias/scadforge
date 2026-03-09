import { create } from 'zustand';

export type SyncOrigin = 'code' | 'visual' | 'graph' | 'external' | null;

interface SourceStore {
  source: string;
  syncOrigin: SyncOrigin;
  setSource: (source: string, origin: SyncOrigin) => void;
}

export const DEFAULT_SOURCE = `// OpenSCAD Studio
difference() {
    cube([20, 20, 20], center = true);
    sphere(r = 12);
}
`;

export const useSourceStore = create<SourceStore>((set) => ({
  source: DEFAULT_SOURCE,
  syncOrigin: null,
  setSource: (source, origin) => set({ source, syncOrigin: origin }),
}));
