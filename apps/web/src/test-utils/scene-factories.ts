import type { Command, SceneModel, SceneObject, Transform, BooleanOperation } from '@openscad-studio/ui';
import { vi } from 'vitest';

function defaultTransform(): Transform {
  return {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

export function makeSphere(overrides?: { radius?: number; fn?: number }): SceneObject {
  return {
    id: crypto.randomUUID(),
    type: 'sphere',
    transform: defaultTransform(),
    params: { radius: overrides?.radius ?? 10, fn: overrides?.fn ?? 32 },
    operation: 'union',
    children: [],
    color: '#aaaaaa',
    visible: true,
    isHole: false,
  };
}

export function makeBox(overrides?: {
  width?: number;
  height?: number;
  depth?: number;
}): SceneObject {
  return {
    id: crypto.randomUUID(),
    type: 'box',
    transform: defaultTransform(),
    params: {
      width: overrides?.width ?? 20,
      height: overrides?.height ?? 20,
      depth: overrides?.depth ?? 20,
      center: true,
    },
    operation: 'union',
    children: [],
    color: '#aaaaaa',
    visible: true,
    isHole: false,
  };
}

export function makeDifference(base: SceneObject, tool: SceneObject): SceneObject {
  return {
    ...base,
    id: crypto.randomUUID(),
    type: 'box',
    operation: 'difference',
    children: [tool],
  };
}

export function makeScene(objects: SceneObject[]): SceneModel {
  return {
    objects,
    selected: [],
    workplane: { position: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
    grid: { enabled: true, snapIncrement: 1, visible: true },
    camera: { position: { x: 0, y: -50, z: 50 }, target: { x: 0, y: 0, z: 0 }, fov: 45 },
  };
}

export function makeCylinder(overrides?: {
  height?: number;
  radius?: number;
  fn?: number;
}): SceneObject {
  return {
    id: crypto.randomUUID(),
    type: 'cylinder',
    transform: defaultTransform(),
    params: {
      height: overrides?.height ?? 20,
      radius: overrides?.radius ?? 5,
      fn:     overrides?.fn     ?? 32,
    },
    operation: 'union',
    children:  [],
    color:     '#aaaaaa',
    visible:   true,
    isHole:    false,
  };
}

export function makeCone(overrides?: {
  height?: number;
  radiusBottom?: number;
  radiusTop?: number;
  fn?: number;
}): SceneObject {
  return {
    id: crypto.randomUUID(),
    type: 'cone',
    transform: defaultTransform(),
    params: {
      height:       overrides?.height       ?? 20,
      radiusBottom: overrides?.radiusBottom ?? 10,
      radiusTop:    overrides?.radiusTop    ?? 0,
      fn:           overrides?.fn           ?? 32,
    },
    operation: 'union',
    children:  [],
    color:     '#aaaaaa',
    visible:   true,
    isHole:    false,
  };
}

export function makeTorus(overrides?: {
  outerRadius?: number;
  tubeRadius?: number;
  fn?: number;
}): SceneObject {
  return {
    id: crypto.randomUUID(),
    type: 'torus',
    transform: defaultTransform(),
    params: {
      outerRadius: overrides?.outerRadius ?? 10,
      tubeRadius:  overrides?.tubeRadius  ?? 3,
      fn:          overrides?.fn          ?? 32,
    },
    operation: 'union',
    children:  [],
    color:     '#aaaaaa',
    visible:   true,
    isHole:    false,
  };
}

export function makeText(overrides?: {
  text?: string;
  size?: number;
  font?: string;
  halign?: string;
  valign?: string;
}): SceneObject {
  return {
    id: crypto.randomUUID(),
    type: 'text',
    transform: defaultTransform(),
    params: {
      text:   overrides?.text   ?? 'Hello',
      size:   overrides?.size   ?? 10,
      font:   overrides?.font   ?? 'Liberation Sans',
      halign: overrides?.halign ?? 'left',
      valign: overrides?.valign ?? 'baseline',
    },
    operation: 'union',
    children:  [],
    color:     '#aaaaaa',
    visible:   true,
    isHole:    false,
  };
}

export function makeUnion(operation: BooleanOperation, ...objects: SceneObject[]): SceneObject {
  const [first, ...rest] = objects;
  if (!first) throw new Error('makeUnion requires at least one object');
  return { ...first, id: crypto.randomUUID(), operation, children: rest };
}

export function makeTransformed(
  obj: SceneObject,
  transform: Partial<Transform>,
): SceneObject {
  return {
    ...obj,
    id: crypto.randomUUID(),
    transform: { ...obj.transform, ...transform },
  };
}

export function makeMockCommand(): Command {
  return {
    type: 'mock',
    description: 'Mock command',
    execute: vi.fn(),
    undo: vi.fn(),
  };
}
