import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SceneObject } from '@openscad-studio/ui';
import { useRenderStore } from '../stores/render-store';
import { useUIStore } from '../stores/ui-store';
import { useSceneStore } from '../stores/scene-store';
import { useHistoryStore } from '../stores/history-store';
import { TransformGizmo, type GizmoSceneRefs } from '../visual-editor/TransformGizmo';
import { ViewportControls } from './ViewportControls';
import { makeDefaultObject } from '../visual-editor/makeDefaultObject';
import {
  makeGeometry,
  applyTransform,
  objectBounds,
  objectMatrix,
} from '../visual-editor/object-geometry';
import { draggedPrimitive, placementPosition } from '../visual-editor/placement';
import { AddObjectCommand } from '../commands/AddObjectCommand';

const GRID_SIZE = 200;

interface SceneRefs extends GizmoSceneRefs {
  meshObject: THREE.Mesh | null;
  sceneMeshes: Map<string, THREE.Mesh>;
  gridHelper: THREE.GridHelper | null;
  frameId: number;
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
  const rulerActiveRef = useRef(false);
  const pointerDraggedRef = useRef(false);
  const pointerDownRef = useRef({ x: 0, y: 0 });
  const ghostRef = useRef<THREE.Mesh | null>(null);
  const [dropPreview, setDropPreview] = useState<string | null>(null);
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

    function onPointerDown(e: PointerEvent) {
      pointerDownRef.current = { x: e.clientX, y: e.clientY };
      pointerDraggedRef.current = false;
    }

    function onPointerMove(e: PointerEvent) {
      if (
        e.buttons &&
        Math.hypot(e.clientX - pointerDownRef.current.x, e.clientY - pointerDownRef.current.y) > 5
      ) {
        pointerDraggedRef.current = true;
      }
    }

    function onClick(e: MouseEvent) {
      if (rulerActiveRef.current || pointerDraggedRef.current) return;
      const dx = e.clientX - pointerDownRef.current.x;
      const dy = e.clientY - pointerDownRef.current.y;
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
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);

    return () => {
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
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
      parentMatrix = new THREE.Matrix4(),
      parentColor?: string,
      rootId = obj.id,
    ): void {
      const geo = makeGeometry(obj);
      const isSelected = selectedIds.has(obj.id) && !isChild;

      const worldMatrix = parentMatrix.clone().multiply(objectMatrix(obj));

      // Inherit parent color when child has the default (unset) color.
      const effectiveColor =
        obj.color === DEFAULT_COLOR && parentColor ? parentColor : (obj.color ?? DEFAULT_COLOR);

      const material = new THREE.MeshPhongMaterial({
        color: new THREE.Color(effectiveColor),
        side: THREE.DoubleSide,
      });

      const m = new THREE.Mesh(geo, material);
      // Nested non-uniform scales can introduce shear. Keep the exact matrix
      // rather than decomposing it back into position/rotation/scale.
      m.matrixAutoUpdate = false;
      m.matrix.copy(worldMatrix);
      // Boolean operands select their editable top-level group.
      m.userData['sceneId'] = rootId;
      safeRefs.scene.add(m);
      safeRefs.sceneMeshes.set(obj.id, m);

      // Wireframe overlay for selected objects.
      if (isSelected) {
        const wireMat = new THREE.MeshBasicMaterial({ color: 0x44aaff, wireframe: true });
        const wire = new THREE.Mesh(geo.clone(), wireMat);
        wire.matrixAutoUpdate = false;
        wire.matrix.copy(worldMatrix);
        wire.userData['sceneId'] = obj.id;
        safeRefs.scene.add(wire);
        safeRefs.sceneMeshes.set(`${obj.id}_wire`, wire);
      }

      for (const child of obj.children) {
        addMesh(child, true, worldMatrix, effectiveColor, rootId);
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

  // Raycast the displayed geometry first, then the ground workplane.
  const pickSurface = useCallback((clientX: number, clientY: number) => {
    const refs = refsRef.current;
    if (!refs) return null;
    const rect = refs.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    refs.camera.updateMatrixWorld();
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, refs.camera);
    const surfaces = refs.meshObject?.visible
      ? [refs.meshObject]
      : [...refs.sceneMeshes.entries()]
          .filter(([id, mesh]) => mesh.visible && !id.endsWith('_wire'))
          .map(([, mesh]) => mesh);
    surfaces.forEach((surface) => surface.updateMatrixWorld());
    const hit = raycaster.intersectObjects(surfaces, false)[0];
    if (hit?.face) {
      const normal = hit.face.normal
        .clone()
        .applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld));
      return { point: hit.point, normal };
    }
    const point = new THREE.Vector3();
    const normal = new THREE.Vector3(0, 0, 1);
    return raycaster.ray.intersectPlane(new THREE.Plane(normal, 0), point)
      ? { point, normal }
      : null;
  }, []);

  const clearGhost = useCallback(() => {
    const ghost = ghostRef.current;
    if (ghost) {
      ghost.removeFromParent();
      ghost.geometry.dispose();
      const materials = Array.isArray(ghost.material) ? ghost.material : [ghost.material];
      materials.forEach((material) => material.dispose());
      ghostRef.current = null;
    }
    setDropPreview(null);
  }, []);

  useEffect(() => {
    window.addEventListener('dragend', clearGhost);
    window.addEventListener('drop', clearGhost);
    return () => {
      window.removeEventListener('dragend', clearGhost);
      window.removeEventListener('drop', clearGhost);
      clearGhost();
    };
  }, [clearGhost]);

  const droppedObject = useCallback(
    (e: React.DragEvent) => {
      const type = draggedPrimitive(e.dataTransfer.types, e.dataTransfer.getData('primitive-type'));
      if (!type || useUIStore.getState().activeMode !== 'visual') return null;
      const surface = pickSurface(e.clientX, e.clientY);
      if (!surface) return null;
      const obj = makeDefaultObject(type);
      const position = placementPosition(
        surface.point,
        surface.normal,
        objectBounds(obj),
        useUIStore.getState().gridSettings,
        e.shiftKey,
      );
      obj.transform.position = { x: position.x, y: position.y, z: position.z };
      return obj;
    },
    [pickSurface],
  );

  const onDragOver = useCallback(
    (e: React.DragEvent) => {
      const obj = droppedObject(e);
      if (!obj) {
        clearGhost();
        return;
      }
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      const refs = refsRef.current;
      if (!refs) return;
      if (ghostRef.current?.userData['primitiveType'] !== obj.type) {
        clearGhost();
        const ghost = new THREE.Mesh(
          makeGeometry(obj),
          new THREE.MeshBasicMaterial({
            color: 0x66ccff,
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        ghost.userData['primitiveType'] = obj.type;
        refs.scene.add(ghost);
        ghostRef.current = ghost;
      }
      if (ghostRef.current) applyTransform(ghostRef.current, obj);
      const { x, y, z } = obj.transform.position;
      setDropPreview(`Place ${obj.type}: ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`);
    },
    [clearGhost, droppedObject],
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      const obj = droppedObject(e);
      clearGhost();
      if (!obj) return;
      e.preventDefault();
      useHistoryStore.getState().execute(new AddObjectCommand(obj));
      useSceneStore.getState().setSelected([obj.id]);
    },
    [clearGhost, droppedObject],
  );

  useEffect(() => {
    rulerActiveRef.current = rulerActive;
  }, [rulerActive]);

  // Mark both endpoints and their connecting segment in world coordinates.
  useEffect(() => {
    const refs = refsRef.current;
    if (!refs || !rulerActive || !rulerA) return;
    const points = [rulerA, ...(rulerB ? [rulerB] : [])].map(
      (p) => new THREE.Vector3(p.x, p.y, p.z),
    );
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const markers = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: 0xffdd44,
        size: 9,
        sizeAttenuation: false,
        depthTest: false,
      }),
    );
    const line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({ color: 0xffdd44, depthTest: false }),
    );
    markers.renderOrder = line.renderOrder = 10;
    refs.scene.add(markers, line);
    return () => {
      refs.scene.remove(markers, line);
      geometry.dispose();
      markers.material.dispose();
      line.material.dispose();
    };
  }, [rulerActive, rulerA, rulerB]);

  const onRulerClick = useCallback(
    (e: React.MouseEvent) => {
      const refs = refsRef.current;
      if (
        !rulerActive ||
        !refs ||
        pointerDraggedRef.current ||
        e.target !== refs.renderer.domElement
      )
        return;
      if (
        Math.hypot(e.clientX - pointerDownRef.current.x, e.clientY - pointerDownRef.current.y) > 5
      )
        return;
      const hit = pickSurface(e.clientX, e.clientY);
      if (!hit) return;
      const pt = { x: hit.point.x, y: hit.point.y, z: hit.point.z };
      if (!rulerA || rulerB) {
        setRulerA(pt);
        setRulerB(null);
      } else setRulerB(pt);
    },
    [rulerActive, rulerA, rulerB, pickSurface],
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
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) clearGhost();
      }}
      onClick={rulerActive ? onRulerClick : undefined}
    >
      {/* Three.js renderer appends its canvas as a child of this div */}

      {/* TransformGizmo — null-rendering, manages Three.js TransformControls */}
      {!rulerActive && (
        <TransformGizmo sceneRefs={refsRef as React.RefObject<GizmoSceneRefs | null>} />
      )}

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

      {dropPreview && (
        <div
          data-testid="drop-preview"
          className="pointer-events-none absolute bottom-12 left-2 rounded bg-gray-900/80 px-2 py-1 text-xs text-blue-200"
        >
          {dropPreview}
        </div>
      )}

      {/* Ruler overlay */}
      {rulerActive && (
        <div
          role="status"
          data-testid="ruler-status"
          className="pointer-events-none absolute left-0 right-0 top-0 flex items-center justify-center gap-2 bg-yellow-900/70 px-3 py-1 text-xs text-yellow-200"
        >
          {!rulerA
            ? 'Click point A'
            : !rulerB
              ? `A set — click point B`
              : `Distance: ${dist?.toFixed(2)} units`}
          {rulerA && (
            <span>
              {' '}
              A ({rulerA.x.toFixed(2)}, {rulerA.y.toFixed(2)}, {rulerA.z.toFixed(2)})
            </span>
          )}
          {rulerB && (
            <span>
              {' '}
              B ({rulerB.x.toFixed(2)}, {rulerB.y.toFixed(2)}, {rulerB.z.toFixed(2)})
            </span>
          )}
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
          aria-label="Ruler"
          aria-pressed={rulerActive}
          onClick={(e) => {
            e.stopPropagation();
            setRulerActive((v) => !v);
            setRulerA(null);
            setRulerB(null);
          }}
          className={`rounded px-2 py-1 text-xs ${rulerActive ? 'bg-yellow-600/90 text-white' : 'bg-gray-800/80 text-gray-300 hover:bg-gray-700'}`}
        >
          Ruler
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
