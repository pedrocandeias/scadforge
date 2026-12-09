import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { PrimitiveType, SceneObject, PrimitiveParams } from '@openscad-studio/ui';
import { useRenderStore } from '../stores/render-store';
import { useUIStore } from '../stores/ui-store';
import { useSceneStore } from '../stores/scene-store';
import { useHistoryStore } from '../stores/history-store';
import { TransformGizmo, type GizmoSceneRefs } from '../visual-editor/TransformGizmo';
import { ViewportControls } from './ViewportControls';
import { makeDefaultObject } from '../visual-editor/makeDefaultObject';
import { AddObjectCommand } from '../commands/AddObjectCommand';

const GRID_SIZE = 200;

interface SceneRefs extends GizmoSceneRefs {
  meshObject: THREE.Mesh | null;
  sceneMeshes: Map<string, THREE.Mesh>;
  gridHelper: THREE.GridHelper | null;
  frameId: number;
}

/** Build a Three.js geometry for a scene object. */
function makeGeometry(obj: SceneObject): THREE.BufferGeometry {
  switch (obj.type) {
    case 'box': {
      const p = obj.params as PrimitiveParams['box'];
      return new THREE.BoxGeometry(p.width, p.depth, p.height);
    }
    case 'sphere': {
      const p = obj.params as PrimitiveParams['sphere'];
      return new THREE.SphereGeometry(p.radius, 32, 32);
    }
    case 'cylinder': {
      const p = obj.params as PrimitiveParams['cylinder'];
      const geo = new THREE.CylinderGeometry(p.radius, p.radius, p.height, p.fn);
      geo.rotateX(Math.PI / 2);
      return geo;
    }
    case 'cone': {
      const p = obj.params as PrimitiveParams['cone'];
      const geo = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, p.fn);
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
      const r = p.width / 2;
      const shape = new THREE.Shape();
      shape.moveTo(-r, 0);
      shape.absarc(0, 0, r, Math.PI, 0, true);
      shape.lineTo(-r, 0);
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: p.depth,
        bevelEnabled: false,
        curveSegments: p.fn,
      });
      geo.center();
      geo.rotateX(-Math.PI / 2);
      return geo;
    }
    case 'half-sphere': {
      const p = obj.params as PrimitiveParams['half-sphere'];
      return new THREE.SphereGeometry(
        p.radius,
        p.fn,
        Math.ceil(p.fn / 2),
        0,
        Math.PI * 2,
        0,
        Math.PI / 2,
      );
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
function applyTransform(mesh: THREE.Object3D, obj: SceneObject): void {
  const t = obj.transform;
  mesh.position.set(t.position.x, t.position.y, t.position.z);
  mesh.rotation.set(
    THREE.MathUtils.degToRad(t.rotation.x),
    THREE.MathUtils.degToRad(t.rotation.y),
    THREE.MathUtils.degToRad(t.rotation.z),
  );
  mesh.scale.set(t.scale.x, t.scale.y, t.scale.z);
}

function disposeGridHelper(grid: THREE.GridHelper): void {
  grid.geometry.dispose();
  const mat = grid.material;
  if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
  else mat.dispose();
}

interface RulerPoint {
  x: number;
  y: number;
  z: number;
}

export function ThreeViewport() {
  const containerRef = useRef<HTMLDivElement>(null);
  const refsRef = useRef<SceneRefs | null>(null);
  // Stable ref to the sceneMeshes Map so ViewportControls can always read it
  const sceneMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());

  const { mesh, error, isRendering } = useRenderStore();
  const { viewportMode, activeMode, gridSettings, theme, setViewportMode } = useUIStore();
  const { scene: sceneModel } = useSceneStore();
  // Object meshes are editing previews, not evaluated boolean geometry. Code
  // and graph modes must also show the full source, including unparsed parts.
  const useRenderedMesh =
    activeMode !== 'visual' ||
    sceneModel.objects.length === 0 ||
    sceneModel.objects.some((obj) => obj.children.length > 0);

  // ── Ruler state ──────────────────────────────────────────────────────────
  const [rulerActive, setRulerActive] = useState(false);
  const [rulerA, setRulerA] = useState<RulerPoint | null>(null);
  const [rulerB, setRulerB] = useState<RulerPoint | null>(null);

  // ── Initialize Three.js scene ────────────────────────────────────────────
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x1a1a2e);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      10000,
    );
    camera.up.set(0, 0, 1);
    camera.position.set(50, -70, 50);
    camera.lookAt(0, 0, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;

    // Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(50, 50, 100);
    scene.add(dir);

    // Initial grid (will be replaced reactively)
    const { gridSettings: gs } = useUIStore.getState();
    const initDivisions = Math.round(GRID_SIZE / gs.snapIncrement);
    const grid = new THREE.GridHelper(GRID_SIZE, initDivisions, 0x444444, 0x333333);
    grid.rotation.x = Math.PI / 2;
    if (gs.visible) scene.add(grid);

    // Workplane: faint semi-transparent XY plane at z=0
    const wpGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE);
    const wpMat = new THREE.MeshBasicMaterial({
      color: 0x3366aa,
      transparent: true,
      opacity: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const workplane = new THREE.Mesh(wpGeo, wpMat);
    workplane.rotation.x = Math.PI / 2; // XY plane (Z-up)
    scene.add(workplane);

    scene.add(new THREE.AxesHelper(20));

    const refs: SceneRefs = {
      renderer,
      scene,
      camera,
      controls,
      meshObject: null,
      sceneMeshes: new Map(),
      gridHelper: gs.visible ? grid : null,
      frameId: 0,
    };
    refsRef.current = refs;
    sceneMeshesRef.current = refs.sceneMeshes;

    const animate = () => {
      refs.frameId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    refs.frameId = requestAnimationFrame(animate);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // ── Click-to-deselect ────────────────────────────────────────────────────
    let pointerDownPos = { x: 0, y: 0 };

    function onPointerDown(e: PointerEvent) {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    }

    function onClick(e: MouseEvent) {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 25) return;

      const currentRefs = refsRef.current;
      if (!currentRefs) return;

      const { activeMode: mode } = useUIStore.getState();
      if (mode !== 'visual') return;

      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );

      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, currentRefs.camera);

      const meshList = Array.from(currentRefs.sceneMeshes.values());
      const hits = raycaster.intersectObjects(meshList, false);

      if (hits.length === 0) {
        useSceneStore.getState().setSelected([]);
      } else {
        const sceneId = hits[0]?.object.userData['sceneId'] as string | undefined;
        if (sceneId) {
          const { scene: s } = useSceneStore.getState();
          if (e.shiftKey) {
            // Toggle in multi-selection
            const next = s.selected.includes(sceneId)
              ? s.selected.filter((id) => id !== sceneId)
              : [...s.selected, sceneId];
            useSceneStore.getState().setSelected(next);
          } else {
            useSceneStore.getState().setSelected([sceneId]);
          }
        }
      }
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('click', onClick);

    return () => {
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('click', onClick);
      cancelAnimationFrame(refs.frameId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      refsRef.current = null;
    };
  }, []);

  // ── Theme: background colour ─────────────────────────────────────────────
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;
    refs.renderer.setClearColor(theme === 'dark' ? 0x1a1a2e : 0xf0f0f0);
  }, [theme]);

  // ── Reactive grid helper ─────────────────────────────────────────────────
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;

    if (refs.gridHelper) {
      refs.scene.remove(refs.gridHelper);
      disposeGridHelper(refs.gridHelper);
      refs.gridHelper = null;
    }

    if (gridSettings.visible) {
      const divisions = Math.round(GRID_SIZE / gridSettings.snapIncrement);
      const grid = new THREE.GridHelper(GRID_SIZE, divisions, 0x444444, 0x333333);
      grid.rotation.x = Math.PI / 2;
      refs.scene.add(grid);
      refs.gridHelper = grid;
    }
  }, [gridSettings.snapIncrement, gridSettings.visible]);

  // ── Visual mode: rebuild per-object Three.js meshes ──────────────────────
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;

    for (const m of refs.sceneMeshes.values()) {
      refs.scene.remove(m);
      m.geometry.dispose();
      const mat = m.material;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat.dispose();
    }
    refs.sceneMeshes.clear();

    // Keep object proxies for visual selection and transforms even when the
    // evaluated mesh is displayed. The visibility effect hides their surfaces.
    if (sceneModel.objects.length === 0) return;

    const selectedIds = new Set(sceneModel.selected);
    // Create a non-null alias so TypeScript preserves the narrowing inside the closure
    const safeRefs = refs;

    const DEFAULT_COLOR = '#4a90d9';

    function addMesh(
      obj: SceneObject,
      isChild: boolean,
      parentPos?: { x: number; y: number; z: number },
      parentColor?: string,
      rootId = obj.id,
    ): void {
      const geo = makeGeometry(obj);
      const isSelected = selectedIds.has(obj.id) && !isChild;

      // Children store positions relative to the parent group; add parent offset.
      const absPos = parentPos
        ? {
            x: obj.transform.position.x + parentPos.x,
            y: obj.transform.position.y + parentPos.y,
            z: obj.transform.position.z + parentPos.z,
          }
        : obj.transform.position;

      // Inherit parent color when child has the default (unset) color.
      const effectiveColor =
        obj.color === DEFAULT_COLOR && parentColor ? parentColor : (obj.color ?? DEFAULT_COLOR);

      const material = new THREE.MeshPhongMaterial({
        color: new THREE.Color(effectiveColor),
        side: THREE.DoubleSide,
      });

      const effectiveObj: SceneObject = {
        ...obj,
        transform: { ...obj.transform, position: absPos },
      };

      const m = new THREE.Mesh(geo, material);
      applyTransform(m, effectiveObj);
      // Boolean operands select their editable top-level group.
      m.userData['sceneId'] = rootId;
      safeRefs.scene.add(m);
      safeRefs.sceneMeshes.set(obj.id, m);

      // Wireframe overlay for selected objects.
      if (isSelected) {
        const wireMat = new THREE.MeshBasicMaterial({ color: 0x44aaff, wireframe: true });
        const wire = new THREE.Mesh(geo.clone(), wireMat);
        applyTransform(wire, effectiveObj);
        wire.userData['sceneId'] = obj.id;
        safeRefs.scene.add(wire);
        safeRefs.sceneMeshes.set(`${obj.id}_wire`, wire);
      }

      for (const child of obj.children) {
        addMesh(child, true, absPos, effectiveColor, rootId);
      }
    }

    for (const obj of sceneModel.objects) {
      addMesh(obj, false);
    }
  }, [sceneModel]);

  // ── Evaluated geometry shared with STL/OBJ export ───────────────────────
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;

    // Dispose previous WASM mesh
    if (refs.meshObject) {
      refs.scene.remove(refs.meshObject);
      refs.meshObject.geometry.dispose();
      const mat = refs.meshObject.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
      refs.meshObject = null;
    }

    if (!mesh || mesh.faces.length === 0) return;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(mesh.vertices.slice(), 3));
    geometry.setIndex(new THREE.BufferAttribute(mesh.faces.slice(), 1));
    geometry.computeVertexNormals();

    const material = new THREE.MeshPhongMaterial({
      color: 0x4a90d9,
      side: THREE.DoubleSide,
      wireframe: viewportMode === 'wireframe',
    });

    const obj = new THREE.Mesh(geometry, material);
    obj.visible = false; // Updated by the presentation effect below.
    refs.scene.add(obj);
    refs.meshObject = obj;
  }, [mesh]); // eslint-disable-line react-hooks/exhaustive-deps

  // Never draw the original operands over a boolean result, including an empty
  // result. While rendering, show the progress overlay instead of false geometry.
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs) return;
    for (const obj of refs.sceneMeshes.values()) obj.visible = !useRenderedMesh;
    if (refs.meshObject) refs.meshObject.visible = useRenderedMesh && !isRendering;
  }, [mesh, isRendering, useRenderedMesh, sceneModel]);

  // ── Toggle wireframe on WASM mesh without rebuilding geometry ────────────
  useEffect(() => {
    const obj = refsRef.current?.meshObject;
    if (!obj) return;
    const mat = obj.material;
    if (!Array.isArray(mat) && mat instanceof THREE.MeshPhongMaterial) {
      mat.wireframe = viewportMode === 'wireframe';
      mat.needsUpdate = true;
    }
  }, [viewportMode]);

  // ── Drag-and-drop: place primitive at Z=0 workplane ─────────────────────
  const onDragOver = useCallback((e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes('primitive-type')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    const primitiveType = e.dataTransfer.getData('primitive-type') as PrimitiveType;
    if (!primitiveType) return;
    e.preventDefault();

    const refs = refsRef.current;
    if (!refs) return;

    // Raycast against the Z=0 workplane
    const rect = refs.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, refs.camera);

    const workplane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); // Z=0 plane
    const hit = new THREE.Vector3();
    const intersects = raycaster.ray.intersectPlane(workplane, hit);
    if (!intersects) return;

    // Snap to grid
    const { gridSettings: gs } = useUIStore.getState();
    const snap = gs.snapIncrement;
    const x = Math.round(hit.x / snap) * snap;
    const y = Math.round(hit.y / snap) * snap;

    const obj = makeDefaultObject(primitiveType, { x, y, z: 0 });
    useHistoryStore.getState().execute(new AddObjectCommand(obj));
    useSceneStore.getState().setSelected([obj.id]);
  }, []);

  // ── Ruler click handler ──────────────────────────────────────────────────
  const onRulerClick = useCallback(
    (e: React.MouseEvent) => {
      if (!rulerActive) return;
      const refs = refsRef.current;
      if (!refs) return;

      const rect = refs.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      const raycaster = new THREE.Raycaster();
      raycaster.setFromCamera(ndc, refs.camera);
      const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const hit = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(plane, hit)) return;
      const pt = { x: hit.x, y: hit.y, z: hit.z };

      if (!rulerA) {
        setRulerA(pt);
        setRulerB(null);
      } else {
        setRulerB(pt);
      }
    },
    [rulerActive, rulerA],
  );

  function rulerDist(): number | null {
    if (!rulerA || !rulerB) return null;
    const dx = rulerB.x - rulerA.x;
    const dy = rulerB.y - rulerA.y;
    const dz = rulerB.z - rulerA.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  const showWaiting = !mesh && !error && !isRendering;
  const dist = rulerDist();

  return (
    <div
      ref={containerRef}
      data-testid="three-viewport"
      data-geometry-source={useRenderedMesh ? 'rendered' : 'objects'}
      aria-busy={isRendering}
      className={`relative h-full w-full${rulerActive ? ' cursor-crosshair' : ''}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={rulerActive ? onRulerClick : undefined}
    >
      {/* Three.js renderer appends its canvas as a child of this div */}

      {/* TransformGizmo — null-rendering, manages Three.js TransformControls */}
      <TransformGizmo sceneRefs={refsRef as React.RefObject<GizmoSceneRefs | null>} />

      {/* Orientation cube + zoom/home/fit buttons */}
      <ViewportControls sceneRefs={refsRef} sceneMeshes={sceneMeshesRef} />

      {showWaiting && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-500">
          Waiting for geometry…
        </div>
      )}

      {isRendering && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-gray-400">
          Rendering…
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="pointer-events-none absolute left-0 right-0 top-0 bg-red-900/80 px-3 py-2 text-xs text-red-200"
        >
          {error}
        </div>
      )}

      {/* Ruler overlay */}
      {rulerActive && (
        <div className="pointer-events-none absolute left-0 right-0 top-0 flex items-center justify-center gap-2 bg-yellow-900/70 px-3 py-1 text-xs text-yellow-200">
          {!rulerA
            ? 'Click point A'
            : !rulerB
              ? `A set — click point B`
              : `Distance: ${dist?.toFixed(2)} units`}
          {rulerB && (
            <button
              className="pointer-events-auto ml-2 rounded bg-yellow-700/60 px-1.5 py-0.5 hover:bg-yellow-600/80"
              onClick={(e) => {
                e.stopPropagation();
                setRulerA(null);
                setRulerB(null);
              }}
            >
              Reset
            </button>
          )}
        </div>
      )}

      <div className="absolute bottom-2 right-2 flex gap-1">
        <button
          onClick={() => {
            setRulerActive((v) => !v);
            setRulerA(null);
            setRulerB(null);
          }}
          className={`rounded px-2 py-1 text-xs ${rulerActive ? 'bg-yellow-600/90 text-white' : 'bg-gray-800/80 text-gray-300 hover:bg-gray-700'}`}
        >
          📏 Ruler
        </button>
        <button
          onClick={() => setViewportMode(viewportMode === 'wireframe' ? 'solid' : 'wireframe')}
          className="rounded bg-gray-800/80 px-2 py-1 text-xs text-gray-300 hover:bg-gray-700"
        >
          {viewportMode === 'wireframe' ? 'Solid' : 'Wireframe'}
        </button>
      </div>
    </div>
  );
}
