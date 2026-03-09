import type { PortType } from '@openscad-studio/ui';

// ── Port and node definitions ─────────────────────────────────────────────

export interface PortDef {
  id: string;
  label: string;
  type: PortType;
  defaultValue?: unknown;
}

export interface NodeDef {
  type: string;
  label: string;
  category: string;
  inputs: PortDef[];
  outputs: PortDef[];
}

// ── Visual constants ──────────────────────────────────────────────────────

export const PORT_COLORS: Record<string, string> = {
  geometry: '#4A90D9',
  number:   '#7ED321',
  vector3:  '#9B59B6',
  vector2:  '#9B59B6',
  string:   '#F39C12',
  boolean:  '#E74C3C',
};

export const CATEGORY_COLORS: Record<string, string> = {
  primitives: '#1a3a5c',
  booleans:   '#3a1a5c',
  transforms: '#1a5c1a',
  math:       '#5c4a1a',
  values:     '#2a3a2a',
  utilities:  '#2a2a2a',
};

// ── Node definitions ──────────────────────────────────────────────────────

const GEOM_OUT: PortDef = { id: 'out', label: 'out', type: 'geometry' };

export const NODE_DEFS: Record<string, NodeDef> = {
  // ── Primitives ──────────────────────────────────────────────────────────
  sphere: {
    type: 'sphere', label: 'Sphere', category: 'primitives',
    inputs:  [
      { id: 'r',  label: 'r',   type: 'number', defaultValue: 10 },
      { id: 'fn', label: '$fn', type: 'number', defaultValue: 32 },
    ],
    outputs: [GEOM_OUT],
  },
  cube: {
    type: 'cube', label: 'Cube', category: 'primitives',
    inputs:  [
      { id: 'x', label: 'x', type: 'number', defaultValue: 10 },
      { id: 'y', label: 'y', type: 'number', defaultValue: 10 },
      { id: 'z', label: 'z', type: 'number', defaultValue: 10 },
    ],
    outputs: [GEOM_OUT],
  },
  cylinder: {
    type: 'cylinder', label: 'Cylinder', category: 'primitives',
    inputs:  [
      { id: 'h',  label: 'h',   type: 'number', defaultValue: 20 },
      { id: 'r',  label: 'r',   type: 'number', defaultValue: 10 },
      { id: 'fn', label: '$fn', type: 'number', defaultValue: 32 },
    ],
    outputs: [GEOM_OUT],
  },
  cone: {
    type: 'cone', label: 'Cone', category: 'primitives',
    inputs:  [
      { id: 'h',  label: 'h',   type: 'number', defaultValue: 20 },
      { id: 'r1', label: 'r1',  type: 'number', defaultValue: 10 },
      { id: 'r2', label: 'r2',  type: 'number', defaultValue: 0 },
      { id: 'fn', label: '$fn', type: 'number', defaultValue: 32 },
    ],
    outputs: [GEOM_OUT],
  },
  torus: {
    type: 'torus', label: 'Torus', category: 'primitives',
    inputs:  [
      { id: 'R',  label: 'R',   type: 'number', defaultValue: 15 },
      { id: 'r',  label: 'r',   type: 'number', defaultValue: 5 },
      { id: 'fn', label: '$fn', type: 'number', defaultValue: 32 },
    ],
    outputs: [GEOM_OUT],
  },
  text: {
    type: 'text', label: 'Text', category: 'primitives',
    inputs:  [
      { id: 'text', label: 'text', type: 'string', defaultValue: 'Hello' },
      { id: 'size', label: 'size', type: 'number', defaultValue: 10 },
    ],
    outputs: [GEOM_OUT],
  },

  // ── Booleans ─────────────────────────────────────────────────────────────
  union: {
    type: 'union', label: 'Union', category: 'booleans',
    inputs:  [
      { id: 'a', label: 'A', type: 'geometry' },
      { id: 'b', label: 'B', type: 'geometry' },
    ],
    outputs: [GEOM_OUT],
  },
  difference: {
    type: 'difference', label: 'Difference', category: 'booleans',
    inputs:  [
      { id: 'a', label: 'base', type: 'geometry' },
      { id: 'b', label: 'cut',  type: 'geometry' },
    ],
    outputs: [GEOM_OUT],
  },
  intersection: {
    type: 'intersection', label: 'Intersection', category: 'booleans',
    inputs:  [
      { id: 'a', label: 'A', type: 'geometry' },
      { id: 'b', label: 'B', type: 'geometry' },
    ],
    outputs: [GEOM_OUT],
  },

  // ── Transforms ────────────────────────────────────────────────────────────
  translate: {
    type: 'translate', label: 'Translate', category: 'transforms',
    inputs:  [
      { id: 'geom', label: 'geom', type: 'geometry' },
      { id: 'x',    label: 'x',    type: 'number', defaultValue: 0 },
      { id: 'y',    label: 'y',    type: 'number', defaultValue: 0 },
      { id: 'z',    label: 'z',    type: 'number', defaultValue: 0 },
    ],
    outputs: [GEOM_OUT],
  },
  rotate: {
    type: 'rotate', label: 'Rotate', category: 'transforms',
    inputs:  [
      { id: 'geom', label: 'geom', type: 'geometry' },
      { id: 'x',    label: 'x°',   type: 'number', defaultValue: 0 },
      { id: 'y',    label: 'y°',   type: 'number', defaultValue: 0 },
      { id: 'z',    label: 'z°',   type: 'number', defaultValue: 0 },
    ],
    outputs: [GEOM_OUT],
  },
  scale: {
    type: 'scale', label: 'Scale', category: 'transforms',
    inputs:  [
      { id: 'geom', label: 'geom', type: 'geometry' },
      { id: 'x',    label: 'x',    type: 'number', defaultValue: 1 },
      { id: 'y',    label: 'y',    type: 'number', defaultValue: 1 },
      { id: 'z',    label: 'z',    type: 'number', defaultValue: 1 },
    ],
    outputs: [GEOM_OUT],
  },

  // ── Math ──────────────────────────────────────────────────────────────────
  add: {
    type: 'add', label: 'Add', category: 'math',
    inputs:  [
      { id: 'a', label: 'a', type: 'number', defaultValue: 0 },
      { id: 'b', label: 'b', type: 'number', defaultValue: 0 },
    ],
    outputs: [{ id: 'out', label: 'sum', type: 'number' }],
  },
  subtract: {
    type: 'subtract', label: 'Subtract', category: 'math',
    inputs:  [
      { id: 'a', label: 'a', type: 'number', defaultValue: 0 },
      { id: 'b', label: 'b', type: 'number', defaultValue: 0 },
    ],
    outputs: [{ id: 'out', label: 'diff', type: 'number' }],
  },
  multiply: {
    type: 'multiply', label: 'Multiply', category: 'math',
    inputs:  [
      { id: 'a', label: 'a', type: 'number', defaultValue: 1 },
      { id: 'b', label: 'b', type: 'number', defaultValue: 1 },
    ],
    outputs: [{ id: 'out', label: 'product', type: 'number' }],
  },
  divide: {
    type: 'divide', label: 'Divide', category: 'math',
    inputs:  [
      { id: 'a', label: 'a', type: 'number', defaultValue: 1 },
      { id: 'b', label: 'b', type: 'number', defaultValue: 1 },
    ],
    outputs: [{ id: 'out', label: 'quotient', type: 'number' }],
  },

  // ── Values ────────────────────────────────────────────────────────────────
  number: {
    type: 'number', label: 'Number', category: 'values',
    inputs:  [],
    outputs: [{ id: 'out', label: 'value', type: 'number' }],
  },
  vector3: {
    type: 'vector3', label: 'Vector 3', category: 'values',
    inputs:  [],
    outputs: [{ id: 'out', label: 'value', type: 'vector3' }],
  },
  string: {
    type: 'string', label: 'String', category: 'values',
    inputs:  [],
    outputs: [{ id: 'out', label: 'value', type: 'string' }],
  },
  boolean: {
    type: 'boolean', label: 'Boolean', category: 'values',
    inputs:  [],
    outputs: [{ id: 'out', label: 'value', type: 'boolean' }],
  },

  // ── Utilities ─────────────────────────────────────────────────────────────
  reroute: {
    type: 'reroute', label: 'Reroute', category: 'utilities',
    inputs:  [{ id: 'in',  label: '',  type: 'geometry' }],
    outputs: [{ id: 'out', label: '', type: 'geometry' }],
  },
  'code-block': {
    type: 'code-block', label: 'Code Block', category: 'utilities',
    inputs:  [],
    outputs: [GEOM_OUT],
  },
};

/** Look up port type by node type + handle id (for isValidConnection). */
export function getPortType(nodeType: string, handleId: string): PortType | null {
  const def = NODE_DEFS[nodeType];
  if (!def) return null;
  const allPorts = [...def.inputs, ...def.outputs];
  return allPorts.find(p => p.id === handleId)?.type ?? null;
}

/** All node categories in palette order. */
export const PALETTE_GROUPS: Array<{ category: string; label: string; types: string[] }> = [
  { category: 'primitives', label: 'Primitives',  types: ['sphere', 'cube', 'cylinder', 'cone', 'torus', 'text'] },
  { category: 'booleans',   label: 'Booleans',    types: ['union', 'difference', 'intersection'] },
  { category: 'transforms', label: 'Transforms',  types: ['translate', 'rotate', 'scale'] },
  { category: 'math',       label: 'Math',        types: ['add', 'subtract', 'multiply', 'divide'] },
  { category: 'values',     label: 'Values',      types: ['number', 'vector3', 'string', 'boolean'] },
  { category: 'utilities',  label: 'Utilities',   types: ['code-block', 'reroute'] },
];
