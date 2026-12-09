import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { BooleanOperation, EditorMode, Mesh } from '@openscad-studio/ui';
import { ThreeViewport } from './ThreeViewport';
import { useSceneStore } from '../stores/scene-store';
import { useRenderStore } from '../stores/render-store';
import { useUIStore } from '../stores/ui-store';
import { makeBox, makeSphere, makeUnion } from '../test-utils/scene-factories';
import { exportSTL } from '../serialization/export-stl';

const captured = vi.hoisted(() => ({ scenes: [] as import('three').Scene[] }));

// Keep real Three.js geometry and scene objects; replace only browser GPU setup.
vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  return {
    ...actual,
    Scene: class extends actual.Scene {
      constructor() {
        super();
        captured.scenes.push(this);
      }
    },
    WebGLRenderer: class {
      domElement = document.createElement('canvas');
      setPixelRatio() {}
      setSize() {}
      setClearColor() {}
      render() {}
      dispose() {}
    },
  };
});

vi.mock('three/examples/jsm/controls/OrbitControls.js', () => ({
  OrbitControls: class {
    target = new THREE.Vector3();
    update() {}
    dispose() {}
  },
}));
vi.mock('../visual-editor/TransformGizmo', () => ({ TransformGizmo: () => null }));
vi.mock('./ViewportControls', () => ({ ViewportControls: () => null }));

// A worker result deliberately unlike either editing proxy. Boolean evaluation
// itself is covered by the browser tests running the real OpenSCAD worker.
function resultMesh(): Mesh {
  return {
    vertices: new Float32Array([0, 0, 0, 6, 0, 0, 0, 4, 0, 0, 0, 3]),
    faces: new Uint32Array([0, 2, 1, 0, 1, 3, 1, 2, 3, 2, 0, 3]),
  };
}

function sceneMeshes(): THREE.Mesh[] {
  const scene = captured.scenes.at(-1);
  if (!scene) throw new Error('Viewport did not create its scene');
  return scene.children.filter((obj): obj is THREE.Mesh => obj instanceof THREE.Mesh);
}

function proxies(): THREE.Mesh[] {
  return sceneMeshes().filter((obj) => typeof obj.userData['sceneId'] === 'string');
}

function evaluatedMesh(): THREE.Mesh {
  const mesh = sceneMeshes().find(
    (obj) => !obj.userData['sceneId'] && obj.material instanceof THREE.MeshPhongMaterial,
  );
  if (!mesh) throw new Error('Worker geometry is missing from the viewport');
  return mesh;
}

beforeEach(() => {
  captured.scenes.length = 0;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  useSceneStore.getState().reset();
  useRenderStore.getState().setRenderResult(resultMesh(), '', 0.1);
  useUIStore.getState().setActiveMode('visual');
  useUIStore.getState().setViewportMode('solid');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe.each<BooleanOperation>(['union', 'difference', 'intersection'])('%s preview', (op) => {
  it.each<EditorMode>(['visual', 'graph', 'code'])('uses export geometry in %s mode', (mode) => {
    const group = makeUnion(op, makeBox(), makeSphere());
    useSceneStore.getState().setObjects([group]);
    useSceneStore.getState().setSelected([group.id]);
    useUIStore.getState().setActiveMode(mode);
    render(<ThreeViewport />);

    const rendered = evaluatedMesh();
    expect(rendered.visible).toBe(true);
    expect(proxies().length).toBeGreaterThan(0);
    expect(proxies().every((obj) => !obj.visible)).toBe(true);
    expect(proxies().every((obj) => obj.userData['sceneId'] === group.id)).toBe(true);

    const positions = rendered.geometry.getAttribute('position');
    const indices = rendered.geometry.getIndex();
    const displayed: Mesh = {
      vertices: new Float32Array(positions.array),
      faces: new Uint32Array(indices?.array ?? []),
    };
    expect(new Uint8Array(exportSTL(displayed))).toEqual(new Uint8Array(exportSTL(resultMesh())));
  });

  it('does not resurrect operands when the result is empty', () => {
    useSceneStore.getState().setObjects([makeUnion(op, makeBox(), makeSphere())]);
    useRenderStore.getState().setRenderResult(
      {
        vertices: new Float32Array(0),
        faces: new Uint32Array(0),
      },
      '',
      0.1,
    );
    render(<ThreeViewport />);
    expect(proxies().every((obj) => !obj.visible)).toBe(true);
    // The workplane is the only visible mesh; there is no model geometry.
    expect(sceneMeshes().filter((obj) => obj.visible)).toHaveLength(1);
  });
});

it('keeps new operands hidden through rendering, selection changes and mode switches', async () => {
  const group = makeUnion('difference', makeBox(), makeSphere());
  useSceneStore.getState().setObjects([group]);
  render(<ThreeViewport />);

  await act(async () => useRenderStore.getState().setRendering(true));
  expect(evaluatedMesh().visible).toBe(false);
  expect(proxies().every((obj) => !obj.visible)).toBe(true);

  await act(async () => {
    useSceneStore.getState().setSelected([group.id]);
    useRenderStore.getState().setRenderResult(resultMesh(), '', 0.1);
    useUIStore.getState().setActiveMode('graph');
  });
  expect(evaluatedMesh().visible).toBe(true);
  expect(proxies().every((obj) => !obj.visible)).toBe(true);

  await act(async () => useUIStore.getState().setActiveMode('visual'));
  expect(evaluatedMesh().visible).toBe(true);
  expect(proxies().every((obj) => !obj.visible)).toBe(true);
});

it('restores colored editing previews when a group is ungrouped', async () => {
  const box = { ...makeBox(), color: '#ff0000' };
  useSceneStore.getState().setObjects([makeUnion('union', box, makeSphere())]);
  render(<ThreeViewport />);
  await act(async () => useSceneStore.getState().setObjects([box]));
  expect(evaluatedMesh().visible).toBe(false);
  expect(proxies()).toHaveLength(1);
  expect(proxies()[0]?.visible).toBe(true);
  const material = proxies()[0]?.material as THREE.MeshPhongMaterial;
  expect(material.color.getHexString()).toBe('ff0000');
});

it.each<EditorMode>(['code', 'graph'])(
  'uses full rendered source despite partial parsing in %s',
  (mode) => {
    useSceneStore.getState().setObjects([makeBox()]);
    useUIStore.getState().setActiveMode(mode);
    render(<ThreeViewport />);
    expect(evaluatedMesh().visible).toBe(true);
    expect(proxies().every((obj) => !obj.visible)).toBe(true);
  },
);

it('updates wireframe on newly arrived worker geometry', async () => {
  useUIStore.getState().setActiveMode('code');
  render(<ThreeViewport />);
  await act(async () => useUIStore.getState().setViewportMode('wireframe'));
  await act(async () => useRenderStore.getState().setRenderResult(resultMesh(), '', 0.1));
  expect((evaluatedMesh().material as THREE.MeshPhongMaterial).wireframe).toBe(true);
});

it('keeps exact nested transforms for selection proxies with rotated, non-uniform scale', () => {
  const child = makeBox();
  child.transform.position = { x: 3, y: 4, z: 0 };
  child.transform.rotation.z = 45;
  const group = makeUnion('union', makeBox(), child);
  group.transform.position = { x: 10, y: 20, z: 5 };
  group.transform.rotation.z = 90;
  group.transform.scale = { x: 2, y: 1, z: 1 };
  useSceneStore.getState().setObjects([group]);
  render(<ThreeViewport />);
  const childProxy = proxies()[1]!;
  childProxy.updateMatrixWorld(true);
  const point = new THREE.Vector3(1, 0, 0).applyMatrix4(childProxy.matrixWorld);
  expect(point.x).toBeCloseTo(6 - Math.SQRT1_2);
  expect(point.y).toBeCloseTo(26 + Math.SQRT2);
  expect(point.z).toBeCloseTo(5);
});
