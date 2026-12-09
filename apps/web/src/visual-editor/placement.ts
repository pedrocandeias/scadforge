import { Box3, Plane, Ray, Vector3 } from 'three';
import type { GridSettings, PrimitiveType } from '@openscad-studio/ui';

const DRAG_PREFIX = 'application/x-openscad-primitive-';
const TYPES: readonly PrimitiveType[] = [
  'box',
  'sphere',
  'cylinder',
  'cone',
  'torus',
  'text',
  'pyramid',
  'wedge',
  'tube',
  'rounded-box',
  'roof',
  'round-roof',
  'half-sphere',
  'ring',
  'polygon',
  'icosahedron',
];

export function primitiveDragType(type: PrimitiveType): string {
  return `${DRAG_PREFIX}${type}`;
}

/** Drag data is protected during dragover, but MIME types remain readable. */
export function draggedPrimitive(types: readonly string[], value = ''): PrimitiveType | null {
  return TYPES.find((type) => types.includes(primitiveDragType(type)) || type === value) ?? null;
}

/** Pick the fixed Z=0 workplane for placement and measurements. */
export function intersectWorkplane(ray: Ray): Vector3 | null {
  const point = ray.intersectPlane(new Plane(new Vector3(0, 0, 1), 0), new Vector3());
  // Ray arithmetic can leave a tiny Z residue. The workplane height is exact;
  // keep it exact before surface placement or ruler coordinates consume it.
  if (point) point.z = 0;
  return point;
}

/** Place the object's bounding box against the picked face without sinking it. */
export function placementPosition(
  point: Vector3,
  normal: Vector3,
  bounds: Box3 | null,
  grid: GridSettings,
  bypassSnap = false,
): Vector3 {
  const position = point.clone();
  if (
    grid.enabled &&
    !bypassSnap &&
    Number.isFinite(grid.snapIncrement) &&
    grid.snapIncrement > 0
  ) {
    position.divideScalar(grid.snapIncrement).round().multiplyScalar(grid.snapIncrement);
    // Keep snapped positions on the picked surface, including sloped faces.
    position.addScaledVector(normal, point.clone().sub(position).dot(normal));
  }
  if (bounds) {
    const support = new Vector3(
      normal.x >= 0 ? bounds.min.x : bounds.max.x,
      normal.y >= 0 ? bounds.min.y : bounds.max.y,
      normal.z >= 0 ? bounds.min.z : bounds.max.z,
    );
    position.addScaledVector(normal, -support.dot(normal));
  }
  return position;
}
