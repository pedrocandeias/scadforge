import type { NodeProps, Node } from '@xyflow/react';
import { BaseNode } from './BaseNode';
import { NODE_DEFS } from '../nodeDefs';
import { useSetNodeData } from '../NodeDataContext';

export type TranslateNodeData = { x: number; y: number; z: number };
export type RotateNodeData = { x: number; y: number; z: number };
export type ScaleNodeData = { x: number; y: number; z: number };
export type ColorNodeData = { r: number; g: number; b: number };

function TransformNode({ id, data, type }: NodeProps<Node<Record<string, unknown>>>) {
  const def = NODE_DEFS[type ?? ''];
  if (!def) return null;
  return (
    <BaseNode
      nodeId={id}
      label={def.label}
      category={def.category}
      inputs={def.inputs}
      outputs={def.outputs}
      data={data}
    />
  );
}

function toHex(r: number, g: number, b: number): string {
  const ch = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

export function ColorNode({ id, data }: NodeProps<Node<Record<string, unknown>>>) {
  const setNodeData = useSetNodeData();
  const def = NODE_DEFS['color'];
  if (!def) return null;

  const r = (data['r'] as number) ?? 1;
  const g = (data['g'] as number) ?? 1;
  const b = (data['b'] as number) ?? 1;
  const hex = toHex(r, g, b);

  function onPickerChange(newHex: string) {
    setNodeData(id, {
      r: parseInt(newHex.slice(1, 3), 16) / 255,
      g: parseInt(newHex.slice(3, 5), 16) / 255,
      b: parseInt(newHex.slice(5, 7), 16) / 255,
    });
  }

  return (
    <BaseNode
      nodeId={id}
      label={def.label}
      category={def.category}
      inputs={def.inputs}
      outputs={def.outputs}
      data={data}
    >
      <label className="nodrag flex cursor-pointer items-center gap-2">
        <input
          type="color"
          value={hex}
          onChange={(e) => onPickerChange(e.target.value)}
          onPointerDown={(e) => e.stopPropagation()}
          className="h-6 w-10 cursor-pointer rounded border border-gray-600 bg-transparent"
        />
        <span className="font-mono text-[10px] text-gray-400">{hex}</span>
      </label>
    </BaseNode>
  );
}

export function TranslateNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <TransformNode {...props} />;
}
export function RotateNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <TransformNode {...props} />;
}
export function ScaleNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <TransformNode {...props} />;
}
