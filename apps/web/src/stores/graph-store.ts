import { create } from 'zustand';
import type { NodeGraphState } from '@openscad-studio/ui';

const emptyGraph: NodeGraphState = {
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  subGraphs: {},
};

interface GraphStore {
  graph: NodeGraphState;
  setGraph: (graph: NodeGraphState) => void;
  reset: () => void;
}

export const useGraphStore = create<GraphStore>((set) => ({
  graph: emptyGraph,
  setGraph: (graph) => set({ graph }),
  reset: () => set({ graph: emptyGraph }),
}));
