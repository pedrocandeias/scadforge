import { useCallback, useEffect, useState } from 'react';
import { NodeCanvas } from './NodeCanvas';
import { useGraphStore } from '../stores/graph-store';
import { useSourceStore } from '../stores/source-store';
import { useHistoryStore } from '../stores/history-store';
import { AutoLayoutCommand } from '../commands/AutoLayoutCommand';
import { parseOpenSCAD } from '../serialization/openscad-parser';
import { codeToGraph } from '../serialization/code-to-graph';
import { autoLayout } from './layout';

/**
 * Compute the graph that should be displayed when NodeEditor first mounts —
 * pure computation only, no store side-effects (those go in useEffect below).
 */
function computeInitialGraph() {
  const { source, syncOrigin } = useSourceStore.getState();
  const { graph }              = useGraphStore.getState();

  if (syncOrigin === 'graph') return graph;

  if (source.trim()) {
    const ast      = parseOpenSCAD(source);
    const newGraph = codeToGraph(ast);
    if (newGraph.nodes.length > 0) {
      return autoLayout(newGraph);
    }
  }

  return graph;
}

export function NodeEditor() {
  // Compute the initial graph synchronously so NodeCanvas's own useState
  // initializer can read the correct value from graph-store on first mount.
  const [initialGraph] = useState(computeInitialGraph);

  // Persist the computed graph to the store AFTER render, avoiding the React
  // "Cannot update a component while rendering a different component" warning.
  useEffect(() => {
    const stored = useGraphStore.getState().graph;
    if (initialGraph !== stored) {
      useGraphStore.getState().setGraph(initialGraph);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { graph }  = useGraphStore();
  const { execute } = useHistoryStore();

  const handleAutoLayout = useCallback(() => {
    execute(new AutoLayoutCommand(graph));
  }, [graph, execute]);

  return (
    <div data-testid="node-canvas" className="flex h-full w-full flex-col bg-white dark:bg-gray-900">
      {/* Toolbar */}
      <div className="flex flex-shrink-0 items-center gap-2 border-b border-gray-200 dark:border-gray-700 bg-gray-100 dark:bg-gray-800 px-3 py-1.5">
        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Node Graph</span>
        <div className="flex-1" />
        <button
          onClick={handleAutoLayout}
          className="rounded px-2 py-1 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
          title="Auto-layout (dagre) — Ctrl+Z to undo"
        >
          Auto Layout
        </button>
        <div className="text-xs text-gray-400 dark:text-gray-600">Space / Right-click: add node</div>
      </div>

      <div className="min-h-0 flex-1">
        <NodeCanvas />
      </div>
    </div>
  );
}
