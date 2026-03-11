import type { NodeProps, Node } from '@xyflow/react';
import { BaseNode } from './BaseNode';
import { NODE_DEFS } from '../nodeDefs';

export type SphereNodeData      = { r: number; fn: number };
export type CubeNodeData        = { x: number; y: number; z: number };
export type CylinderNodeData    = { h: number; r: number; fn: number };
export type ConeNodeData        = { h: number; r1: number; r2: number; fn: number };
export type TorusNodeData       = { R: number; r: number; fn: number };
export type TextNodeData        = { text: string; size: number };
export type PyramidNodeData     = { base: number; height: number; sides: number };
export type WedgeNodeData       = { width: number; depth: number; height: number };
export type TubeNodeData        = { height: number; outerRadius: number; innerRadius: number; fn: number };
export type RoundedBoxNodeData  = { width: number; height: number; depth: number; radius: number };
export type RoofNodeData        = { width: number; depth: number; height: number };
export type RoundRoofNodeData   = { width: number; depth: number; height: number; fn: number };
export type HalfSphereNodeData  = { radius: number; fn: number };
export type RingNodeData        = { outerRadius: number; innerRadius: number; height: number; fn: number };
export type PolygonNodeData     = { sides: number; radius: number; height: number };
export type IcosahedronNodeData = { radius: number };

function PrimNode({ id, data, type }: NodeProps<Node<Record<string, unknown>>>) {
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

export function SphereNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode data-testid="node-sphere" {...props} />;
}
export function CubeNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode data-testid="node-cube" {...props} />;
}
export function CylinderNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode data-testid="node-cylinder" {...props} />;
}
export function ConeNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode data-testid="node-cone" {...props} />;
}
export function TorusNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode data-testid="node-torus" {...props} />;
}
export function TextNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function PyramidNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function WedgeNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function TubeNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function RoundedBoxNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function RoofNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function RoundRoofNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function HalfSphereNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function RingNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function PolygonNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
export function IcosahedronNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <PrimNode {...props} />;
}
