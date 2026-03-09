import {
  useState, useCallback, useEffect, useRef, useMemo,
} from 'react';
import {
  ReactFlow,
  Background, BackgroundVariant, MiniMap, Controls,
  applyNodeChanges, applyEdgeChanges, addEdge,
  type NodeChange, type EdgeChange, type Connection,
  type Node, type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import type { NodeGraphState, NodeInstance, EdgeInstance } from '@openscad-studio/ui';
import { useGraphStore } from '../stores/graph-store';
import { useSourceStore } from '../stores/source-store';
import { useHistoryStore } from '../stores/history-store';
import { graphToCode } from '../serialization/graph-to-code';
import { getPortType, NODE_DEFS } from './nodeDefs';
import { nodeTypes } from './nodeTypes';
import { NodeDataContext } from './NodeDataContext';
import { NodePalette } from './NodePalette';
import { DeleteNodesCommand } from '../commands/DeleteNodesCommand';

// ── Type converters ───────────────────────────────────────────────────────
// NodeInstance is compatible with RF Node (same fields) — cast directly.

function toRFNode(n: NodeInstance): Node<Record<string, unknown>> {
  return n as unknown as Node<Record<string, unknown>>;
}

function toRFEdge(e: EdgeInstance): Edge {
  return e as unknown as Edge;
}

function fromRFNodes(rfNodes: Node[]): NodeInstance[] {
  return rfNodes.map((n) => ({
    id: n.id,
    type: n.type ?? 'code-block',
    position: n.position,
    data: n.data as Record<string, unknown>,
  }));
}

function fromRFEdges(rfEdges: Edge[]): EdgeInstance[] {
  return rfEdges.map((e) => ({
    id: e.id,
    source: e.source,
    sourceHandle: e.sourceHandle ?? 'out',
    target: e.target,
    targetHandle: e.targetHandle ?? 'in',
  }));
}

// ── Counter for new node IDs ──────────────────────────────────────────────

let _nodeCounter = 1000;
function nextId() { return String(++_nodeCounter); }

// ── Default data for new nodes ────────────────────────────────────────────

function defaultData(nodeType: string): Record<string, unknown> {
  const def = NODE_DEFS[nodeType];
  if (!def) return {};
  const data: Record<string, unknown> = {};
  for (const port of def.inputs) {
    if (port.defaultValue !== undefined) {
      data[port.id] = port.defaultValue;
    }
  }
  return data;
}

// ── NodeCanvas ────────────────────────────────────────────────────────────

export function NodeCanvas() {
  const { graph, setGraph } = useGraphStore();
  const { setSource } = useSourceStore();
  const { execute } = useHistoryStore();

  // React Flow controlled state — initialised from graph-store once on mount
  const [rfNodes, setRfNodes] = useState<Node<Record<string, unknown>>[]>(
    () => graph.nodes.map(toRFNode),
  );
  const [rfEdges, setRfEdges] = useState<Edge[]>(
    () => graph.edges.map(toRFEdge),
  );

  // Palette
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [palettePos, setPalettePos]   = useState({ x: 200, y: 200 });
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Node context menu
  const [nodeCtxMenu, setNodeCtxMenu] = useState<{ nodeId: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!nodeCtxMenu) return;
    function close() { setNodeCtxMenu(null); }
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [nodeCtxMenu]);

  // ── Sync RF state → graph-store → source (debounced) ─────────────────

  const syncTimerRef   = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** True while WE are writing to graph-store, so the subscription below ignores our own writes. */
  const isSyncingRef   = useRef(false);

  // Keep latest nodes/edges in refs so the store subscription can read them
  const latestNodesRef = useRef(rfNodes);
  const latestEdgesRef = useRef(rfEdges);
  useEffect(() => { latestNodesRef.current = rfNodes; }, [rfNodes]);
  useEffect(() => { latestEdgesRef.current = rfEdges; }, [rfEdges]);

  const scheduleSync = useCallback(
    (nodes: Node[], edges: Edge[]) => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        isSyncingRef.current = true;
        const newGraph: NodeGraphState = {
          nodes:     fromRFNodes(nodes),
          edges:     fromRFEdges(edges),
          viewport:  graph.viewport,
          subGraphs: graph.subGraphs,
        };
        setGraph(newGraph);
        setSource(graphToCode(newGraph), 'graph');
        // Release flag after current micro-task so subscriber sees it
        Promise.resolve().then(() => { isSyncingRef.current = false; });
      }, 300);
    },
    [graph.viewport, graph.subGraphs, setGraph, setSource],
  );

  // ── React to external graph-store changes (e.g. undo/redo, code→graph) ─

  useEffect(() => {
    const unsub = useGraphStore.subscribe((state, prev) => {
      if (isSyncingRef.current) return;        // ignore our own writes
      if (state.graph === prev.graph) return;  // nothing actually changed
      setRfNodes(state.graph.nodes.map(toRFNode));
      setRfEdges(state.graph.edges.map(toRFEdge));
    });
    return unsub;
  }, []);

  // ── RF change handlers ────────────────────────────────────────────────

  const onNodesChange = useCallback(
    (changes: NodeChange<Node<Record<string, unknown>>>[]) => {
      setRfNodes((prev) => {
        const next = applyNodeChanges(changes, prev);
        scheduleSync(next, rfEdges);
        return next;
      });
    },
    [rfEdges, scheduleSync],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      setRfEdges((prev) => {
        const next = applyEdgeChanges(changes, prev);
        scheduleSync(rfNodes, next);
        return next;
      });
    },
    [rfNodes, scheduleSync],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setRfEdges((prev) => {
        const next = addEdge(connection, prev);
        scheduleSync(rfNodes, next);
        return next;
      });
    },
    [rfNodes, scheduleSync],
  );

  // ── Port type validation ──────────────────────────────────────────────

  const isValidConnection = useCallback(
    (conn: Edge | Connection): boolean => {
      const srcNode = rfNodes.find((n) => n.id === conn.source);
      const tgtNode = rfNodes.find((n) => n.id === conn.target);
      if (!srcNode || !tgtNode) return false;

      const sourceHandle = 'sourceHandle' in conn ? conn.sourceHandle : null;
      const targetHandle = 'targetHandle' in conn ? conn.targetHandle : null;

      const srcType = getPortType(srcNode.type ?? '', sourceHandle ?? '');
      const tgtType = getPortType(tgtNode.type ?? '', targetHandle ?? '');
      if (!srcType || !tgtType) return false;

      return srcType === tgtType;
    },
    [rfNodes],
  );

  // ── Node data updates (from inline editors) ───────────────────────────

  const setNodeData = useCallback(
    (id: string, updates: Record<string, unknown>) => {
      setRfNodes((prev) => {
        const next = prev.map((n) =>
          n.id === id ? { ...n, data: { ...n.data, ...updates } } : n,
        );
        scheduleSync(next, rfEdges);
        return next;
      });
    },
    [rfEdges, scheduleSync],
  );

  // ── Node deletion (keyboard Delete/Backspace + context menu) ─────────

  const deleteNodesById = useCallback(
    (nodeIds: string[]) => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      const deletedIds = new Set(nodeIds);
      const prevGraph  = useGraphStore.getState().graph;
      const nextGraph: NodeGraphState = {
        ...prevGraph,
        nodes: prevGraph.nodes.filter((n) => !deletedIds.has(n.id)),
        edges: prevGraph.edges.filter(
          (e) => !deletedIds.has(e.source) && !deletedIds.has(e.target),
        ),
      };
      // Suppress the graph-store subscriber so it doesn't double-apply
      isSyncingRef.current = true;
      execute(new DeleteNodesCommand(prevGraph, nextGraph));
      Promise.resolve().then(() => { isSyncingRef.current = false; });
    },
    [execute],
  );

  // Called by React Flow after Delete/Backspace removes node(s)
  const onNodesDelete = useCallback(
    (deletedNodes: Node[]) => {
      if (deletedNodes.length === 0) return;
      deleteNodesById(deletedNodes.map((n) => n.id));
    },
    [deleteNodesById],
  );

  const onNodeContextMenu = useCallback(
    (e: React.MouseEvent, node: Node) => {
      e.preventDefault();
      e.stopPropagation(); // prevent pane context menu from firing
      const rect = wrapperRef.current?.getBoundingClientRect();
      setNodeCtxMenu({
        nodeId: node.id,
        x: e.clientX - (rect?.left ?? 0),
        y: e.clientY - (rect?.top  ?? 0),
      });
    },
    [],
  );

  // ── Palette: open on right-click or Spacebar ──────────────────────────

  const openPalette = useCallback((x: number, y: number) => {
    setPalettePos({ x, y });
    setPaletteOpen(true);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code === 'Space') {
        const tag = (e.target as HTMLElement).tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        openPalette(200, 200);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [openPalette]);

  const onPaneContextMenu = useCallback(
    (e: React.MouseEvent | MouseEvent) => {
      e.preventDefault();
      const rect = wrapperRef.current?.getBoundingClientRect();
      openPalette(
        e.clientX - (rect?.left ?? 0),
        e.clientY - (rect?.top  ?? 0),
      );
    },
    [openPalette],
  );

  // ── Add node from palette ─────────────────────────────────────────────

  const onPaletteSelect = useCallback(
    (nodeType: string) => {
      const id = nextId();
      const newNode: Node<Record<string, unknown>> = {
        id,
        type: nodeType,
        position: { x: palettePos.x, y: palettePos.y },
        data: defaultData(nodeType),
      };
      setRfNodes((prev) => {
        const next = [...prev, newNode];
        scheduleSync(next, rfEdges);
        return next;
      });
    },
    [palettePos, rfEdges, scheduleSync],
  );

  // ── Stable style for MiniMap ──────────────────────────────────────────
  const minimapStyle = useMemo(() => ({ background: '#111' }), []);

  return (
    <NodeDataContext.Provider value={setNodeData}>
      <div ref={wrapperRef} className="relative h-full w-full">
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodesDelete={onNodesDelete}
          onNodeContextMenu={onNodeContextMenu}
          onPaneContextMenu={onPaneContextMenu}
          isValidConnection={isValidConnection}
          deleteKeyCode={['Delete', 'Backspace']}
          snapToGrid
          snapGrid={[16, 16]}
          colorMode="dark"
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="#333" />
          <MiniMap
            style={minimapStyle}
            nodeColor="#4A90D9"
            maskColor="rgba(0,0,0,0.6)"
          />
          <Controls showInteractive={false} />
        </ReactFlow>

        {/* Palette popup */}
        {paletteOpen && (
          <div
            className="absolute z-50"
            style={{ left: palettePos.x ?? 0, top: palettePos.y ?? 0 }}
          >
            <NodePalette
              onClose={() => setPaletteOpen(false)}
              onSelect={onPaletteSelect}
            />
          </div>
        )}

        {/* Node context menu */}
        {nodeCtxMenu && (
          <div
            className="absolute z-50 rounded border border-gray-600 bg-gray-800 py-1 shadow-lg"
            style={{ left: nodeCtxMenu.x ?? 0, top: nodeCtxMenu.y ?? 0 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <button
              className="flex w-full items-center px-3 py-1.5 text-xs text-red-400 hover:bg-gray-700"
              onClick={() => {
                deleteNodesById([nodeCtxMenu.nodeId]);
                setNodeCtxMenu(null);
              }}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </NodeDataContext.Provider>
  );
}
