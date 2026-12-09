import * as THREE from 'three';
import type { SceneObject, PrimitiveParams } from '@openscad-studio/ui';

/** Build a Three.js geometry for a scene object. */
export function makeGeometry(obj: SceneObject): THREE.BufferGeometry {
  switch (obj.type) {
    case 'box': {
      const p = obj.params as PrimitiveParams['box'];
      const geo = new THREE.BoxGeometry(p.width, p.height, p.depth);
      if (!p.center) geo.translate(p.width / 2, p.height / 2, p.depth / 2);
      return geo;
    }
    case 'sphere': {
      const p = obj.params as PrimitiveParams['sphere'];
      return new THREE.SphereGeometry(p.radius, 32, 32);
    }
    case 'cylinder': {
      const p = obj.params as PrimitiveParams['cylinder'];
      const geo = new THREE.CylinderGeometry(p.radius, p.radius, p.height, p.fn);
      geo.translate(0, p.height / 2, 0);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'cone': {
      const p = obj.params as PrimitiveParams['cone'];
      const geo = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, p.fn);
      geo.translate(0, p.height / 2, 0);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'torus': {
      const p = obj.params as PrimitiveParams['torus'];
      return new THREE.TorusGeometry(p.outerRadius, p.tubeRadius, 16, 64);
    }
    case 'pyramid': {
      const p = obj.params as PrimitiveParams['pyramid'];
      // Base at Z=0, apex at Z=height — matches linear_extrude(scale=0) circle($fn=sides)
      const geo = new THREE.CylinderGeometry(0, p.base / 2, p.height, p.sides);
      geo.translate(0, p.height / 2, 0);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'wedge': {
      const p = obj.params as PrimitiveParams['wedge'];
      // Match OpenSCAD: linear_extrude(height=depth) polygon([[0,0],[width,0],[0,height]])
      // Triangle in XY plane, extruded along Z.
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(p.width, 0);
      shape.lineTo(0, p.height);
      shape.closePath();
      return new THREE.ExtrudeGeometry(shape, { depth: p.depth, bevelEnabled: false });
    }
    case 'tube': {
      const p = obj.params as PrimitiveParams['tube'];
      const pts = [
        new THREE.Vector2(p.innerRadius, 0),
        new THREE.Vector2(p.outerRadius, 0),
        new THREE.Vector2(p.outerRadius, p.height),
        new THREE.Vector2(p.innerRadius, p.height),
        new THREE.Vector2(p.innerRadius, 0),
      ];
      const geo = new THREE.LatheGeometry(pts, p.fn);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'rounded-box': {
      const p = obj.params as PrimitiveParams['rounded-box'];
      // Viewport shows a regular box (rounding handled in OpenSCAD output)
      return new THREE.BoxGeometry(p.width, p.depth, p.height);
    }
    case 'roof': {
      const p = obj.params as PrimitiveParams['roof'];
      // Match OpenSCAD: linear_extrude(height=depth) polygon([[-w/2,0],[w/2,0],[0,height]])
      // Triangle in XY plane, extruded along Z.
      const shape = new THREE.Shape();
      shape.moveTo(-p.width / 2, 0);
      shape.lineTo(p.width / 2, 0);
      shape.lineTo(0, p.height);
      shape.closePath();
      return new THREE.ExtrudeGeometry(shape, { depth: p.depth, bevelEnabled: false });
    }
    case 'round-roof': {
      const p = obj.params as PrimitiveParams['round-roof'];
      // Match the source cylinder along Y, clipped to 0 <= Z <= height.
      const r = p.width / 2;
      const height = Math.min(r, Math.max(0, p.height));
      const shape = new THREE.Shape();
      shape.moveTo(r, 0);
      const segments = Math.max(4, p.fn);
      for (let i = 1; i <= segments; i++) {
        const angle = (i / segments) * Math.PI;
        shape.lineTo(r * Math.cos(angle), Math.min(height, r * Math.sin(angle)));
      }
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: p.depth, bevelEnabled: false });
      geo.rotateX(Math.PI / 2);
      geo.translate(0, p.depth / 2, 0);
      return geo;
    }
    case 'half-sphere': {
      const p = obj.params as PrimitiveParams['half-sphere'];
      // The existing source clips a centered sphere to -r/2 <= Z <= r/2.
      // Keep that source intact and make the editing bounds match it.
      const pts = [new THREE.Vector2(0, -p.radius / 2)];
      const segments = Math.max(4, Math.ceil(p.fn / 2));
      for (let i = 0; i <= segments; i++) {
        const z = -p.radius / 2 + (p.radius * i) / segments;
        pts.push(new THREE.Vector2(Math.sqrt(p.radius ** 2 - z ** 2), z));
      }
      pts.push(new THREE.Vector2(0, p.radius / 2));
      const geo = new THREE.LatheGeometry(pts, p.fn);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'ring': {
      const p = obj.params as PrimitiveParams['ring'];
      const pts = [
        new THREE.Vector2(p.innerRadius, 0),
        new THREE.Vector2(p.outerRadius, 0),
        new THREE.Vector2(p.outerRadius, p.height),
        new THREE.Vector2(p.innerRadius, p.height),
        new THREE.Vector2(p.innerRadius, 0),
      ];
      const geo = new THREE.LatheGeometry(pts, p.fn);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'polygon': {
      const p = obj.params as PrimitiveParams['polygon'];
      // Base at Z=0, top at Z=height — matches linear_extrude(height) circle($fn=sides)
      const geo = new THREE.CylinderGeometry(p.radius, p.radius, p.height, p.sides);
      geo.translate(0, p.height / 2, 0);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'icosahedron': {
      const p = obj.params as PrimitiveParams['icosahedron'];
      return new THREE.IcosahedronGeometry(p.radius, 0);
    }
    default:
      return new THREE.BoxGeometry(10, 10, 10);
  }
}

/** Apply a SceneObject's transform to a Three.js Object3D (Z-up convention). */
export function applyTransform(mesh: THREE.Object3D, obj: SceneObject): void {
  const t = obj.transform;
  mesh.position.set(t.position.x, t.position.y, t.position.z);
  mesh.rotation.set(
    THREE.MathUtils.degToRad(t.rotation.x),
    THREE.MathUtils.degToRad(t.rotation.y),
    THREE.MathUtils.degToRad(t.rotation.z),
    'ZYX', // OpenSCAD applies X, then Y, then Z.
  );
  mesh.scale.set(t.scale.x, t.scale.y, t.scale.z);
}

/** World transform in the same order as OpenSCAD translate/rotate/scale. */
export function objectMatrix(obj: SceneObject): THREE.Matrix4 {
  const node = new THREE.Object3D();
  applyTransform(node, obj);
  node.updateMatrix();
  return node.matrix;
}

/** Bounds of editable geometry. Unsupported source has no reliable preview bounds. */
export function objectBounds(obj: SceneObject, parent = new THREE.Matrix4()): THREE.Box3 | null {
  if (obj.type === 'text' || obj.type === 'code-block') return null;
  const matrix = parent.clone().multiply(objectMatrix(obj));
  const geometry = makeGeometry(obj);
  geometry.applyMatrix4(matrix);
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox?.clone() ?? null;
  geometry.dispose();
  if (!bounds) return null;
  for (const child of obj.children) {
    const childBounds = objectBounds(child, matrix);
    if (!childBounds) return null;
    // Difference cannot extend the base's bounds. Intersections use the common
    // operand bounds; these remain conservative for curved boolean surfaces.
    if (obj.operation === 'intersection') bounds.intersect(childBounds);
    else if (obj.operation === 'union') bounds.union(childBounds);
  }
  return bounds.isEmpty() ? null : bounds;
}
