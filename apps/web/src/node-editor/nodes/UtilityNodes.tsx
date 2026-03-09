import type { NodeProps, Node } from '@xyflow/react';
import { Handle, Position } from '@xyflow/react';
import { PORT_COLORS } from '../nodeDefs';
import { BaseNode } from './BaseNode';
import { NODE_DEFS } from '../nodeDefs';
import { useSetNodeData } from '../NodeDataContext';

export type RerouteNodeData  = Record<string, never>;
export type CommentNodeData  = { text: string };
export type CodeBlockNodeData = { source: string };

export function RerouteNode({ id }: NodeProps<Node<RerouteNodeData>>) {
  const geomColor = PORT_COLORS['geometry'] ?? '#4A90D9';
  return (
    <div className="relative flex h-5 w-5 items-center justify-center rounded-full bg-gray-600 shadow">
      <Handle
        type="target"
        position={Position.Left}
        id="in"
        style={{ background: geomColor, width: 8, height: 8, border: '2px solid #1a1a2e' }}
      />
      <div className="h-2 w-2 rounded-full bg-gray-400" />
      <Handle
        type="source"
        position={Position.Right}
        id="out"
        style={{ background: geomColor, width: 8, height: 8, border: '2px solid #1a1a2e' }}
      />
    </div>
  );
}

export function CommentNode({ id, data }: NodeProps<Node<Record<string, unknown>>>) {
  const setNodeData = useSetNodeData();
  const text = typeof data['text'] === 'string' ? data['text'] : '';
  return (
    <div className="min-w-[120px] rounded border border-dashed border-gray-500 bg-gray-900/50 p-2">
      <textarea
        className="nodrag w-full resize-none bg-transparent text-xs text-gray-400 focus:outline-none"
        value={text}
        rows={2}
        placeholder="Comment…"
        onChange={(e) => setNodeData(id, { text: e.target.value })}
        onPointerDown={(e) => e.stopPropagation()}
      />
    </div>
  );
}

export function CodeBlockNode({ id, data }: NodeProps<Node<Record<string, unknown>>>) {
  const def = NODE_DEFS['code-block'];
  const setNodeData = useSetNodeData();
  const source = typeof data['source'] === 'string' ? data['source'] : '';
  if (!def) return null;
  return (
    <BaseNode
      nodeId={id}
      label={def.label}
      category={def.category}
      inputs={def.inputs}
      outputs={def.outputs}
      data={data}
    >
      <textarea
        className="nodrag w-full resize-none rounded bg-gray-900 font-mono text-xs text-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
        rows={4}
        value={source}
        placeholder="// OpenSCAD code"
        onChange={(e) => setNodeData(id, { source: e.target.value })}
        onPointerDown={(e) => e.stopPropagation()}
        style={{ minWidth: 200 }}
      />
    </BaseNode>
  );
}
