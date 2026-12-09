import type { GridSettings } from '@openscad-studio/ui';
import { describe, expect, it } from 'vitest';
import { Box3, Ray, Vector3 } from 'three';
import {
  draggedPrimitive,
  intersectWorkplane,
  placementPosition,
  primitiveDragType,
} from './placement';
import { objectBounds } from './object-geometry';
import { makeDefaultObject } from './makeDefaultObject';

const grid: GridSettings = { enabled: true, snapIncrement: 5, visible: true };
const up = new Vector3(0, 0, 1);
const box = new Box3(new Vector3(-10, -10, -10), new Vector3(10, 10, 10));

it('keeps workplane height exact after an oblique ray intersection', () => {
  const ray = new Ray(new Vector3(80, 80, 60), new Vector3(-0.2, -0.3, -0.02).normalize());
  const point = intersectWorkplane(ray)!;
  expect(point.x).toBeCloseTo(-520);
  expect(point.y).toBeCloseTo(-820);
  expect(point.z).toBe(0);
  expect(placementPosition(point, up, box, grid).z).toBe(10);
  expect(placementPosition(point, up, box, { ...grid, enabled: false }).z).toBe(10);
});

it('does not place objects when the ray misses the workplane', () => {
  expect(intersectWorkplane(new Ray(new Vector3(0, 0, 60), new Vector3(1, 0, 0)))).toBeNull();
  expect(intersectWorkplane(new Ray(new Vector3(0, 0, 60), new Vector3(0, 0, 1)))).toBeNull();
});

it('recognizes sidebar drags while data is protected and rejects arbitrary payloads', () => {
  expect(draggedPrimitive([primitiveDragType('box')])).toBe('box');
  expect(draggedPrimitive(['text/plain'], 'unexpected-shape')).toBeNull();
  expect(draggedPrimitive(['primitive-type'], 'sphere')).toBe('sphere');
});

it('snaps the contact point and rests a centered box on the workplane', () => {
  expect(placementPosition(new Vector3(13.2, -7.8, 0), up, box, grid).toArray()).toEqual([
    15, -10, 10,
  ]);
});

it('honors disabled snapping and temporary Shift bypass', () => {
  const point = new Vector3(13.2, -7.8, 0);
  expect(placementPosition(point, up, box, { ...grid, enabled: false }).toArray()).toEqual([
    13.2, -7.8, 10,
  ]);
  expect(placementPosition(point, up, box, grid, true).toArray()).toEqual([13.2, -7.8, 10]);
});

it('places against top and side faces without sinking the object', () => {
  expect(placementPosition(new Vector3(0, 0, 30), up, box, grid).z).toBe(40);
  expect(placementPosition(new Vector3(-20, 0, 0), new Vector3(-1, 0, 0), box, grid).x).toBe(-30);
});

it('keeps the support corner on a sloped face after snapping', () => {
  const normal = new Vector3(1, 0, 1).normalize();
  const point = new Vector3(8, 2, 4);
  const position = placementPosition(point, normal, box, grid);
  const support = position.clone().add(box.min);
  expect(support.sub(point).dot(normal)).toBeCloseTo(0);
});

describe('primitive bounds', () => {
  it('uses the same box axes and center flag as generated OpenSCAD', () => {
    const obj = makeDefaultObject('box');
    obj.params = { width: 10, height: 20, depth: 30, center: false };
    const bounds = objectBounds(obj)!;
    expect(bounds.min.toArray()).toEqual([0, 0, 0]);
    expect(bounds.max.toArray()).toEqual([10, 20, 30]);
  });
  it.each(['cylinder', 'cone', 'polygon', 'pyramid'] as const)('rests %s at z=0', (type) => {
    const bounds = objectBounds(makeDefaultObject(type))!;
    expect(bounds.min.z).toBeCloseTo(0);
    expect(bounds.max.z).toBe(type === 'polygon' ? 5 : 20);
  });
});

it('bounds asymmetric rounded boxes in source width/depth/height axes', () => {
  const obj = makeDefaultObject('rounded-box');
  obj.params = { width: 10, depth: 20, height: 30, radius: 2 };
  expect(objectBounds(obj)!.getSize(new Vector3()).toArray()).toEqual([10, 20, 30]);
  obj.transform.rotation.z = 90;
  const size = objectBounds(obj)!.getSize(new Vector3());
  expect(size.x).toBeCloseTo(20);
  expect(size.y).toBeCloseTo(10);
});

it('bounds round roofs above the workplane with the source height clipping', () => {
  const obj = makeDefaultObject('round-roof');
  obj.params = { width: 30, depth: 8, height: 4, fn: 32 };
  const bounds = objectBounds(obj)!;
  expect(bounds.min.toArray()).toEqual([-15, -4, 0]);
  expect(bounds.max.toArray()).toEqual([15, 4, 4]);
});

it('matches the existing half-sphere source centered clipping volume', () => {
  const bounds = objectBounds(makeDefaultObject('half-sphere'))!;
  expect(bounds.min.z).toBeCloseTo(-5);
  expect(bounds.max.z).toBeCloseTo(5);
});
