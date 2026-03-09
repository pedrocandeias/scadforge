import type { NodeProps, Node } from '@xyflow/react';
import { BaseNode } from './BaseNode';
import { NODE_DEFS } from '../nodeDefs';

export type MathNodeData = { a: number; b: number };

function MathNode({ id, data, type }: NodeProps<Node<Record<string, unknown>>>) {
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

export function AddNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <MathNode {...props} />;
}
export function SubtractNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <MathNode {...props} />;
}
export function MultiplyNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <MathNode {...props} />;
}
export function DivideNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <MathNode {...props} />;
}
