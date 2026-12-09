import { beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { useSceneStore } from '../stores/scene-store';
import { useSourceStore } from '../stores/source-store';
import { useHistoryStore } from '../stores/history-store';
import { makeDefaultObject } from '../visual-editor/makeDefaultObject';
import { objectBounds, objectMatrix } from '../visual-editor/object-geometry';
import { makeBox, makeUnion } from '../test-utils/scene-factories';
import { DuplicateCommand } from './DuplicateCommand';
import { MirrorCommand } from './MirrorCommand';
import { AlignCommand, type AlignType } from './AlignCommand';
import { SetColorCommand } from './SetColorCommand';

beforeEach(() => {
  useSceneStore.getState().reset();
  useHistoryStore.getState().reset();
});

it('keeps duplicate IDs through redo so subsequent edits still target the copy', () => {
  const original = makeUnion('union', makeBox(), makeDefaultObject('sphere'));
  useSceneStore.getState().setObjects([original]);
  const history = useHistoryStore.getState();
  history.execute(new DuplicateCommand([original.id]));
  const copy = useSceneStore.getState().scene.objects[1]!;
  expect(copy.id).not.toBe(original.id);
  expect(copy.children[0]!.id).not.toBe(original.children[0]!.id);
  expect(copy.transform.position).toEqual({ x: 10, y: 10, z: 0 });
  expect(copy.children[0]!.transform.position).toEqual(original.children[0]!.transform.position);
  history.execute(new SetColorCommand([copy.id], '#ff0000'));
  history.undo();
  history.undo();
  history.redo();
  history.redo();
  const objects = useSceneStore.getState().scene.objects;
  expect(objects[0]).toEqual(original);
  expect(objects[1]!.id).toBe(copy.id);
  expect(objects[1]!.children[0]!.id).toBe(copy.children[0]!.id);
  expect(objects[1]!.color).toBe('#ff0000');
});

describe.each(['x', 'y', 'z'] as const)('mirror %s', (axis) => {
  it('creates a reflected copy in world coordinates with nested transforms and stable redo IDs', () => {
    const child = makeDefaultObject('wedge');
    child.transform.position = { x: 2, y: 3, z: 4 };
    const original = makeUnion('union', makeBox(), child);
    original.transform = {
      position: { x: 20, y: -7, z: 4 },
      rotation: { x: 30, y: 40, z: -25 },
      scale: { x: 2, y: -1, z: 3 },
    };
    useSceneStore.getState().setObjects([original]);
    useSceneStore.getState().setSelected([original.id]);
    const history = useHistoryStore.getState();
    history.execute(new MirrorCommand([original.id], axis));
    const copy = useSceneStore.getState().scene.objects[1]!;
    expect(useSceneStore.getState().scene.objects[0]).toEqual(original);
    const point = new Vector3(3, 5, 9);
    const expected = point
      .clone()
      .applyMatrix4(objectMatrix(child))
      .applyMatrix4(objectMatrix(original));
    expected[axis] *= -1;
    const actual = point
      .clone()
      .applyMatrix4(objectMatrix(copy.children[0]!))
      .applyMatrix4(objectMatrix(copy));
    expect(actual.distanceTo(expected)).toBeLessThan(1e-10);
    history.undo();
    expect(useSceneStore.getState().scene.objects).toEqual([original]);
    expect(useSceneStore.getState().scene.selected).toEqual([original.id]);
    history.redo();
    expect(useSceneStore.getState().scene.objects[1]).toEqual(copy);
    expect(useSourceStore.getState().source).toContain('scale(');
  });
});

it.each<[AlignType, 'x' | 'y' | 'z', 'min' | 'max']>([
  ['left', 'x', 'min'],
  ['right', 'x', 'max'],
  ['front', 'y', 'min'],
  ['back', 'y', 'max'],
  ['bottom', 'z', 'min'],
  ['top', 'z', 'max'],
])(
  'aligns %s edges of different sized, transformed objects and undoes exactly',
  (type, axis, edge) => {
    const a = makeBox({ width: 10, height: 20, depth: 30 });
    a.transform.position = { x: 11, y: -7, z: 24 };
    a.transform.rotation = { x: 0, y: 0, z: 90 };
    a.transform.scale = { x: 2, y: 1, z: -1 };
    const b = makeBox({ width: 6, height: 8, depth: 4 });
    b.transform.position = { x: -33, y: 30, z: -12 };
    const untouched = makeBox();
    useSceneStore.getState().setObjects([a, b, untouched]);
    const history = useHistoryStore.getState();
    history.execute(new AlignCommand([a.id, b.id], type));
    const objects = useSceneStore.getState().scene.objects;
    expect(objectBounds(objects[0]!)![edge][axis]).toBeCloseTo(
      objectBounds(objects[1]!)![edge][axis],
    );
    expect(objects[2]).toBe(untouched);
    history.undo();
    expect(useSceneStore.getState().scene.objects).toEqual([a, b, untouched]);
    history.redo();
    expect(useSceneStore.getState().scene.objects).toEqual(objects);
  },
);

it('centers a non-centered primitive using its extent instead of its origin', () => {
  const a = makeBox({ width: 10 });
  const b = makeBox({ width: 20 });
  b.params = { ...b.params, center: false };
  b.transform.position.x = 30;
  useSceneStore.getState().setObjects([a, b]);
  useHistoryStore.getState().execute(new AlignCommand([a.id, b.id], 'centerX'));
  const objects = useSceneStore.getState().scene.objects;
  expect(objects[0]!.transform.position.x).toBe(22.5);
  expect(objects[1]!.transform.position.x).toBe(12.5);
});

it('includes transformed union children in alignment bounds', () => {
  const child = makeBox({ width: 10 });
  child.transform.position.x = 30;
  const group = makeUnion('union', makeBox(), child);
  group.transform.rotation.z = 90;
  const other = makeBox();
  other.transform.position.y = 70;
  useSceneStore.getState().setObjects([group, other]);
  useHistoryStore.getState().execute(new AlignCommand([group.id, other.id], 'back'));
  const objects = useSceneStore.getState().scene.objects;
  expect(objects[0]!.transform.position.y).toBeCloseTo(45);
  expect(objects[1]!.transform.position.y).toBe(70);
});

it('changes only selected colors, preserves unsupported source, and supports undo/redo', () => {
  const a = makeDefaultObject('box');
  const b = makeDefaultObject('sphere');
  const source = {
    ...makeDefaultObject('box'),
    type: 'code-block' as const,
    params: { source: 'custom_shape(42);' },
  };
  useSceneStore.getState().setObjects([a, b, source]);
  const history = useHistoryStore.getState();
  history.execute(new SetColorCommand([a.id], '#ff8000'));
  expect(useSceneStore.getState().scene.objects.map((obj) => obj.color)).toEqual([
    '#ff8000',
    b.color,
    source.color,
  ]);
  expect(useSourceStore.getState().source).toContain('color([1.000, 0.502, 0.000])');
  expect(useSourceStore.getState().source).toContain('custom_shape(42);');
  history.undo();
  expect(useSceneStore.getState().scene.objects).toEqual([a, b, source]);
  history.redo();
  expect(useSceneStore.getState().scene.objects[0]!.color).toBe('#ff8000');
});
