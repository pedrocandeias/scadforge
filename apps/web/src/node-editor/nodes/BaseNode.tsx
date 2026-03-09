import { Handle, Position } from '@xyflow/react';
import type { PortDef } from '../nodeDefs';
import { PORT_COLORS, CATEGORY_COLORS } from '../nodeDefs';
import { useSetNodeData } from '../NodeDataContext';

// ── Inline field components ───────────────────────────────────────────────

function NumField({
  nodeId, portId, value,
}: { nodeId: string; portId: string; value: number }) {
  const setNodeData = useSetNodeData();
  return (
    <input
      type="number"
      className="nodrag w-16 rounded border border-gray-600 bg-gray-900 px-1 py-0.5 text-right text-xs text-gray-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
      value={value}
      onChange={(e) => {
        const n = parseFloat(e.target.value);
        if (!Number.isNaN(n)) setNodeData(nodeId, { [portId]: n });
      }}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}

function StrField({
  nodeId, portId, value,
}: { nodeId: string; portId: string; value: string }) {
  const setNodeData = useSetNodeData();
  return (
    <input
      type="text"
      className="nodrag w-24 rounded border border-gray-600 bg-gray-900 px-1 py-0.5 text-xs text-gray-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
      value={value}
      onChange={(e) => setNodeData(nodeId, { [portId]: e.target.value })}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}

function BoolField({
  nodeId, portId, value,
}: { nodeId: string; portId: string; value: boolean }) {
  const setNodeData = useSetNodeData();
  return (
    <input
      type="checkbox"
      className="nodrag"
      checked={value}
      onChange={(e) => setNodeData(nodeId, { [portId]: e.target.checked })}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}

// ── Port row ─────────────────────────────────────────────────────────────

interface PortRowProps {
  nodeId: string;
  port: PortDef;
  side: 'input' | 'output';
  data: Record<string, unknown>;
}

function PortRow({ nodeId, port, side, data }: PortRowProps) {
  const color = PORT_COLORS[port.type] ?? '#888';
  const isInput = side === 'input';

  function inlineEditor() {
    if (!isInput) return null;
    const raw = data[port.id] ?? port.defaultValue;
    if (port.type === 'number') {
      return <NumField nodeId={nodeId} portId={port.id} value={typeof raw === 'number' ? raw : Number(raw ?? 0)} />;
    }
    if (port.type === 'string') {
      return <StrField nodeId={nodeId} portId={port.id} value={typeof raw === 'string' ? raw : String(raw ?? '')} />;
    }
    if (port.type === 'boolean') {
      return <BoolField nodeId={nodeId} portId={port.id} value={Boolean(raw)} />;
    }
    return null;
  }

  return (
    <div className={`relative flex items-center gap-1 py-0.5 ${isInput ? 'flex-row pr-2 pl-3' : 'flex-row-reverse pl-2 pr-3'}`}>
      <Handle
        type={isInput ? 'target' : 'source'}
        position={isInput ? Position.Left : Position.Right}
        id={port.id}
        style={{
          background: color,
          width: 10,
          height: 10,
          border: '2px solid #1a1a2e',
        }}
      />
      <span className="min-w-0 text-xs text-gray-300 leading-tight">{port.label}</span>
      {inlineEditor()}
    </div>
  );
}

// ── Base node ─────────────────────────────────────────────────────────────

interface BaseNodeProps {
  nodeId: string;
  label: string;
  category: string;
  inputs: PortDef[];
  outputs: PortDef[];
  data: Record<string, unknown>;
  /** Optional extra body content (e.g., textarea for code-block) */
  children?: React.ReactNode;
}

export function BaseNode({
  nodeId, label, category, inputs, outputs, data, children,
}: BaseNodeProps) {
  const titleColor = CATEGORY_COLORS[category] ?? '#2a2a2a';
  const maxRows = Math.max(inputs.length, outputs.length);

  return (
    <div className="min-w-[160px] overflow-hidden rounded border border-gray-600 bg-gray-800 shadow-lg">
      {/* Title bar */}
      <div
        className="px-3 py-1 text-xs font-semibold text-white select-none"
        style={{ backgroundColor: titleColor }}
      >
        {label}
      </div>

      {/* Port rows — inputs on left, outputs on right */}
      <div className="py-1">
        {Array.from({ length: maxRows }, (_, i) => {
          const inp = inputs[i];
          const out = outputs[i];
          return (
            <div key={i} className="flex items-center justify-between">
              {inp
                ? <PortRow nodeId={nodeId} port={inp} side="input" data={data} />
                : <div className="flex-1" />}
              {out
                ? <PortRow nodeId={nodeId} port={out} side="output" data={data} />
                : <div className="flex-1" />}
            </div>
          );
        })}
        {/* Extra outputs beyond input count */}
        {outputs.slice(maxRows).map((out) => (
          <div key={out.id} className="flex justify-end">
            <PortRow nodeId={nodeId} port={out} side="output" data={data} />
          </div>
        ))}
      </div>

      {children && (
        <div className="border-t border-gray-700 px-2 py-1">{children}</div>
      )}
    </div>
  );
}
