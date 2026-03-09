/**
 * types.ts — Core shared types for OpenSCAD Studio
 *
 * This is the single source of truth for data structures shared across
 * the visual editor, node graph, code editor, and WASM workers.
 *
 * Location: packages/ui/src/types.ts
 * Imported everywhere as: import type { SceneObject, ... } from '@openscad-studio/ui'
 */

// ─── Scene Model (Visual Editor) ────────────────────────────────────────────

export type PrimitiveType =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'text'
  | 'imported'
  | 'code-block' // placeholder for unsupported OpenSCAD constructs
  // Phase 6 — new primitives
  | 'pyramid'
  | 'wedge'
  | 'tube'
  | 'rounded-box'
  | 'roof'
  | 'round-roof'
  | 'half-sphere'
  | 'ring'
  | 'polygon'
  | 'icosahedron';

export type BooleanOperation = 'union' | 'difference' | 'intersection';

export interface Transform {
  position: Vector3;
  rotation: Vector3; // Euler angles in degrees
  scale: Vector3;
}

export interface SceneObject {
  id: string;
  type: PrimitiveType;
  label?: string;
  transform: Transform;
  params: PrimitiveParams[PrimitiveType];
  operation: BooleanOperation;
  children: SceneObject[]; // nested boolean groups
  color: string; // CSS hex color
  visible: boolean;
  isHole: boolean; // TinkerCAD-style "hole" shortcut for difference
}

export interface SceneModel {
  objects: SceneObject[];
  selected: string[]; // selected object IDs
  workplane: Workplane;
  grid: GridSettings;
  camera: CameraState;
}

export interface Workplane {
  position: Vector3;
  normal: Vector3;
}

export interface GridSettings {
  enabled: boolean;
  snapIncrement: 0.1 | 0.5 | 1 | 5 | 10;
  visible: boolean;
}

export interface CameraState {
  position: Vector3;
  target: Vector3;
  fov: number;
}

// ─── Primitive Parameters ─────────────────────────────────────────────────

export interface PrimitiveParams {
  box: { width: number; height: number; depth: number; center: boolean };
  sphere: { radius: number; fn: number };
  cylinder: { height: number; radius: number; fn: number };
  cone: { height: number; radiusBottom: number; radiusTop: number; fn: number };
  torus: { outerRadius: number; tubeRadius: number; fn: number };
  text: { text: string; size: number; font: string; halign: string; valign: string };
  imported: { file: string };
  'code-block': { source: string };
  // Phase 6 — new primitives
  pyramid: { base: number; height: number; sides: number };
  wedge: { width: number; depth: number; height: number };
  tube: { height: number; outerRadius: number; innerRadius: number; fn: number };
  'rounded-box': { width: number; height: number; depth: number; radius: number };
  roof: { width: number; depth: number; height: number };
  'round-roof': { width: number; depth: number; height: number; fn: number };
  'half-sphere': { radius: number; fn: number };
  ring: { outerRadius: number; innerRadius: number; height: number; fn: number };
  polygon: { sides: number; radius: number; height: number };
  icosahedron: { radius: number };
}

// ─── Node Graph ───────────────────────────────────────────────────────────

export type PortType = 'geometry' | 'number' | 'vector2' | 'vector3' | 'string' | 'boolean';

export interface PortDef {
  id: string;
  label: string;
  type: PortType;
  defaultValue?: unknown;
}

export interface NodeDef {
  type: string;
  category: NodeCategory;
  label: string;
  inputs: PortDef[];
  outputs: PortDef[];
}

export type NodeCategory =
  | 'primitives'
  | 'transforms'
  | 'booleans'
  | 'math'
  | 'values'
  | 'logic'
  | 'iteration'
  | 'custom'
  | 'utilities';

export interface NodeInstance {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: Record<string, unknown>; // port values / inline constants
  comment?: string;
}

export interface EdgeInstance {
  id: string;
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
}

export interface NodeGraphState {
  nodes: NodeInstance[];
  edges: EdgeInstance[];
  viewport: { x: number; y: number; zoom: number };
  subGraphs: Record<string, NodeGraphState>; // custom module sub-graphs by name
}

// ─── Commands (Undo/Redo) ─────────────────────────────────────────────────

export interface Command {
  readonly type: string;
  readonly description: string; // human-readable for undo history UI
  execute(): void;
  undo(): void;
}

export interface HistoryState {
  past: Command[];
  future: Command[];
  maxSize: number;
}

// ─── WASM Worker Messages ─────────────────────────────────────────────────

// OpenSCAD Worker — Requests
export type WorkerRequest =
  | { type: 'render'; id: string; source: string }
  | { type: 'parse';  id: string; source: string };

// OpenSCAD Worker — Responses
export type WorkerResponse =
  | { type: 'render-result'; id: string; vertices: Float32Array; faces: Uint32Array; log: string }
  | { type: 'parse-result';  id: string; ast: OpenSCADAst | null; diagnostics: Diagnostic[] }
  | { type: 'error';         id: string; error: string };

// CSG (Manifold) Worker — Requests
export type CSGRequest =
  | { type: 'boolean'; id: string; operation: BooleanOperation; meshA: Mesh; meshB: Mesh };

// CSG Worker — Responses
export type CSGResponse =
  | { type: 'result'; id: string; vertices: Float32Array; faces: Uint32Array }
  | { type: 'error';  id: string; error: string };

// ─── Geometry ─────────────────────────────────────────────────────────────

export interface Mesh {
  vertices: Float32Array; // flat [x0,y0,z0, x1,y1,z1, ...]
  faces: Uint32Array;     // flat [a0,b0,c0, a1,b1,c1, ...]
}

export interface RenderResult {
  mesh: Mesh;
  log: string;
}

// ─── LSP / Diagnostics ───────────────────────────────────────────────────

export interface Diagnostic {
  severity: 'error' | 'warning' | 'info';
  message: string;
  line: number;    // 1-based
  column: number;  // 1-based
  endLine?: number;
  endColumn?: number;
}

// ─── OpenSCAD AST (minimal, extend as needed) ────────────────────────────

export type OpenSCADAst = OpenSCADNode[];

export type OpenSCADNode =
  | { kind: 'module-call'; name: string; args: OpenSCADArg[]; children: OpenSCADNode[] }
  | { kind: 'function-call'; name: string; args: OpenSCADArg[] }
  | { kind: 'variable'; name: string; value: OpenSCADExpr }
  | { kind: 'module-def'; name: string; params: OpenSCADParam[]; body: OpenSCADNode[] }
  | { kind: 'function-def'; name: string; params: OpenSCADParam[]; body: OpenSCADExpr }
  | { kind: 'for'; variable: string; range: OpenSCADExpr; body: OpenSCADNode[] }
  | { kind: 'if'; condition: OpenSCADExpr; then: OpenSCADNode[]; else?: OpenSCADNode[] };

export interface OpenSCADArg {
  name?: string; // named argument, e.g. `r=5`
  value: OpenSCADExpr;
}

export interface OpenSCADParam {
  name: string;
  default?: OpenSCADExpr;
}

export type OpenSCADExpr =
  | { kind: 'number'; value: number }
  | { kind: 'string'; value: string }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'vector'; elements: OpenSCADExpr[] }
  | { kind: 'identifier'; name: string }
  | { kind: 'binary-op'; op: string; left: OpenSCADExpr; right: OpenSCADExpr }
  | { kind: 'unary-op'; op: string; operand: OpenSCADExpr }
  | { kind: 'function-call'; name: string; args: OpenSCADArg[] };

// ─── UI / App State ───────────────────────────────────────────────────────

export type EditorMode = 'visual' | 'graph' | 'code';

export type ViewportMode = 'solid' | 'wireframe' | 'xray';

export interface UIState {
  activeMode: EditorMode;
  viewportMode: ViewportMode;
  leftPaneWidth: number;   // percentage 0–100
  consoleHeight: number;   // pixels
  consoleOpen: boolean;
  theme: 'dark' | 'light';
}

// ─── Project ──────────────────────────────────────────────────────────────

export interface Project {
  name: string;
  source: string;          // main.scad contents
  graphLayout: NodeGraphState | null;
  createdAt: string;       // ISO date
  updatedAt: string;       // ISO date
}

// ─── Utilities ────────────────────────────────────────────────────────────

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Vector2 {
  x: number;
  y: number;
}
