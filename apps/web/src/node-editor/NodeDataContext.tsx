import { createContext, useContext } from 'react';

/**
 * Stable callback for updating node data from within node components.
 * Avoids threading updateNodeData through React Flow's internal store
 * so all changes flow through our controlled state → graph-store → source.
 */
export const NodeDataContext = createContext<
  (id: string, updates: Record<string, unknown>) => void
>(() => {});

export function useSetNodeData() {
  return useContext(NodeDataContext);
}
