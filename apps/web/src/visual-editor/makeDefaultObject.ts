import type { PrimitiveType, SceneObject } from '@openscad-studio/ui';

export function makeDefaultObject(type: PrimitiveType, position = { x: 0, y: 0, z: 0 }): SceneObject {
  const id = crypto.randomUUID();
  const transform = {
    position,
    rotation: { x: 0, y: 0, z: 0 },
    scale:    { x: 1, y: 1, z: 1 },
  };
  const base = {
    id, type, transform,
    operation: 'union' as const,
    children:  [] as SceneObject[],
    color:     '#4a90d9',
    visible:   true,
    isHole:    false,
  };

  switch (type) {
    case 'box':
      return { ...base, params: { width: 20, height: 20, depth: 20, center: true } };
    case 'sphere':
      return { ...base, params: { radius: 10, fn: 32 } };
    case 'cylinder':
      return { ...base, params: { height: 20, radius: 10, fn: 32 } };
    case 'cone':
      return { ...base, params: { height: 20, radiusBottom: 10, radiusTop: 0, fn: 32 } };
    case 'torus':
      return { ...base, params: { outerRadius: 15, tubeRadius: 5, fn: 32 } };
    case 'text':
      return { ...base, params: { text: 'Text', size: 10, font: 'Liberation Sans', halign: 'left', valign: 'baseline' } };
    case 'pyramid':
      return { ...base, params: { base: 20, height: 20, sides: 4 } };
    case 'wedge':
      return { ...base, params: { width: 20, depth: 20, height: 20 } };
    case 'tube':
      return { ...base, params: { height: 30, outerRadius: 10, innerRadius: 7, fn: 32 } };
    case 'rounded-box':
      return { ...base, params: { width: 20, height: 20, depth: 20, radius: 3 } };
    case 'roof':
      return { ...base, params: { width: 30, depth: 20, height: 15 } };
    case 'round-roof':
      return { ...base, params: { width: 30, depth: 20, height: 15, fn: 32 } };
    case 'half-sphere':
      return { ...base, params: { radius: 10, fn: 32 } };
    case 'ring':
      return { ...base, params: { outerRadius: 15, innerRadius: 10, height: 3, fn: 32 } };
    case 'polygon':
      return { ...base, params: { sides: 6, radius: 10, height: 5 } };
    case 'icosahedron':
      return { ...base, params: { radius: 10 } };
    default:
      return { ...base, type: 'box', params: { width: 20, height: 20, depth: 20, center: true } };
  }
}
