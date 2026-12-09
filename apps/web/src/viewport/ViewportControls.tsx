import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { GizmoSceneRefs } from '../visual-editor/TransformGizmo';

interface Props {
  sceneRefs: React.RefObject<(GizmoSceneRefs & { meshObject: THREE.Mesh | null }) | null>;
  sceneMeshes: React.RefObject<Map<string, THREE.Mesh>>;
}

// ── Camera animation helper ───────────────────────────────────────────────

function animateTo(
  camera: THREE.PerspectiveCamera,
  controls: { target: THREE.Vector3; update: () => void },
  endPos: THREE.Vector3,
  endTarget: THREE.Vector3,
  duration = 350,
) {
  const startPos = camera.position.clone();
  const startTarget = controls.target.clone();
  const t0 = performance.now();

  function step(now: number) {
    const raw = Math.min((now - t0) / duration, 1);
    const ease = raw < 0.5 ? 2 * raw * raw : -1 + (4 - 2 * raw) * raw;
    camera.position.lerpVectors(startPos, endPos, ease);
    controls.target.lerpVectors(startTarget, endTarget, ease);
    controls.update();
    if (raw < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ── View presets ─────────────────────────────────────────────────────────

const HOME_POS = new THREE.Vector3(50, -70, 50);
const HOME_TARGET = new THREE.Vector3(0, 0, 0);
const DIST = 120;

type ViewKey = 'top' | 'front' | 'right' | 'back' | 'left' | 'bottom';

const VIEWS: Record<ViewKey, THREE.Vector3> = {
  top: new THREE.Vector3(0, 0.001, DIST),
  front: new THREE.Vector3(0, -DIST, 5),
  right: new THREE.Vector3(DIST, 0, 5),
  back: new THREE.Vector3(0, DIST, 5),
  left: new THREE.Vector3(-DIST, 0, 5),
  bottom: new THREE.Vector3(0, 0.001, -DIST),
};

// ── Shared button class ───────────────────────────────────────────────────

const iconBtn =
  'flex items-center justify-center rounded bg-gray-900/70 text-gray-200 hover:bg-blue-600/80 hover:text-white transition-colors backdrop-blur-sm border border-gray-700/50';

// ── Component ─────────────────────────────────────────────────────────────

export function ViewportControls({ sceneRefs, sceneMeshes }: Props) {
  // ── View preset ──────────────────────────────────────────────────────────
  const goTo = useCallback(
    (key: ViewKey) => {
      const refs = sceneRefs.current;
      if (!refs) return;
      animateTo(refs.camera, refs.controls, VIEWS[key], HOME_TARGET);
    },
    [sceneRefs],
  );

  // ── Zoom ─────────────────────────────────────────────────────────────────
  const zoom = useCallback(
    (factor: number) => {
      const refs = sceneRefs.current;
      if (!refs) return;
      const dir = new THREE.Vector3()
        .subVectors(refs.camera.position, refs.controls.target)
        .multiplyScalar(factor);
      const endPos = new THREE.Vector3().addVectors(refs.controls.target, dir);
      animateTo(refs.camera, refs.controls, endPos, refs.controls.target.clone(), 200);
    },
    [sceneRefs],
  );

  // ── Home ─────────────────────────────────────────────────────────────────
  const goHome = useCallback(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    animateTo(refs.camera, refs.controls, HOME_POS, HOME_TARGET);
  }, [sceneRefs]);

  // ── Fit all ──────────────────────────────────────────────────────────────
  const fitAll = useCallback(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const meshes = sceneMeshes.current;
    const box = new THREE.Box3();
    if (refs.meshObject?.visible) {
      box.expandByObject(refs.meshObject);
    } else if (meshes) {
      for (const m of meshes.values()) {
        if (m.visible) box.expandByObject(m);
      }
    }
    if (box.isEmpty()) {
      goHome();
      return;
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = refs.camera.fov * (Math.PI / 180);
    const dist = (maxDim / 2 / Math.tan(fov / 2)) * 1.6;
    const dir = new THREE.Vector3()
      .subVectors(refs.camera.position, refs.controls.target)
      .normalize()
      .multiplyScalar(dist);
    animateTo(refs.camera, refs.controls, new THREE.Vector3().addVectors(center, dir), center);
  }, [sceneRefs, sceneMeshes, goHome]);

  // ── Orientation cube — live camera tracking ───────────────────────────────
  const cubeRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    function update() {
      rafRef.current = requestAnimationFrame(update);
      const refs = sceneRefs.current;
      const cube = cubeRef.current;
      if (!refs || !cube) return;
      const q = refs.camera.quaternion.clone().invert();
      const mat = new THREE.Matrix4().makeRotationFromQuaternion(q);
      const e = mat.elements;
      cube.style.transform =
        `matrix3d(${e[0]},${e[1]},${e[2]},0,` +
        `${e[4]},${e[5]},${e[6]},0,` +
        `${e[8]},${e[9]},${e[10]},0,` +
        `0,0,0,1)`;
    }
    rafRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafRef.current);
  }, [sceneRefs]);

  // ── Drag on cube → orbit camera ──────────────────────────────────────────
  const dragRef = useRef<{
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  const onCubePointerDown = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { lastX: e.clientX, lastY: e.clientY, moved: false };
  }, []);

  const onCubePointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const refs = sceneRefs.current;
      if (!refs) return;

      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;

      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      drag.moved = true;

      const speed = 0.012;
      const offset = new THREE.Vector3().subVectors(refs.camera.position, refs.controls.target);

      // Horizontal drag → rotate around world Z (azimuth, Z-up scene)
      const rotZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -dx * speed);

      // Vertical drag → rotate around camera's right axis (elevation)
      const camDir = new THREE.Vector3()
        .subVectors(refs.controls.target, refs.camera.position)
        .normalize();
      const right = new THREE.Vector3()
        .crossVectors(camDir, new THREE.Vector3(0, 0, 1))
        .normalize();
      const rotEl = new THREE.Quaternion().setFromAxisAngle(right, -dy * speed);

      offset.applyQuaternion(rotZ).applyQuaternion(rotEl);

      // Prevent flipping past the poles
      const newUp = new THREE.Vector3(0, 0, 1);
      if (Math.abs(offset.clone().normalize().dot(newUp)) > 0.99) {
        offset.applyQuaternion(rotEl.invert()); // undo elevation if too close to pole
      }

      refs.camera.position.copy(refs.controls.target).add(offset);
      refs.camera.lookAt(refs.controls.target);
      refs.controls.update();
    },
    [sceneRefs],
  );

  const onCubePointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  return (
    <div id="viewport-controls" className="pointer-events-none absolute inset-0">
      {/* ── Orientation cube — top-right, drag to orbit ────────────────── */}
      <div
        className="pointer-events-auto absolute right-3 top-3 select-none"
        style={{ width: 72, height: 72, cursor: 'grab' }}
        onPointerDown={onCubePointerDown}
        onPointerMove={onCubePointerMove}
        onPointerUp={onCubePointerUp}
      >
        <div style={{ perspective: 200, width: 72, height: 72 }}>
          <div
            ref={cubeRef}
            style={{
              width: 40,
              height: 40,
              position: 'relative',
              transformStyle: 'preserve-3d',
              margin: 16,
              transformOrigin: '50% 50%',
            }}
          >
            {(
              [
                ['front', 'Front', 'translateZ(20px)'],
                ['back', 'Back', 'rotateY(180deg) translateZ(20px)'],
                ['right', 'Right', 'rotateY(90deg)  translateZ(20px)'],
                ['left', 'Left', 'rotateY(-90deg) translateZ(20px)'],
                ['top', 'Top', 'rotateX(-90deg) translateZ(20px)'],
                ['bottom', 'Btm', 'rotateX(90deg)  translateZ(20px)'],
              ] as [ViewKey, string, string][]
            ).map(([key, label, transform]) => (
              <button
                key={key}
                title={`${label} view`}
                onClick={() => {
                  if (!dragRef.current?.moved) goTo(key);
                }}
                style={{
                  position: 'absolute',
                  width: 40,
                  height: 40,
                  transform,
                  backfaceVisibility: 'hidden',
                  cursor: 'pointer',
                }}
                className="flex items-center justify-center border border-blue-400/40
                           bg-blue-900/55 text-[9px] font-bold uppercase tracking-wider
                           text-blue-200 backdrop-blur-sm hover:bg-blue-600/70
                           hover:text-white transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Camera control buttons — bottom-left ───────────────────────── */}
      <div
        id="viewport-nav-buttons"
        className="pointer-events-auto absolute bottom-10 left-2 flex flex-col gap-1"
      >
        <button title="Zoom in" onClick={() => zoom(0.7)} className={`${iconBtn} h-7 w-7`}>
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <circle cx="7" cy="7" r="5" />
            <line x1="7" y1="4.5" x2="7" y2="9.5" />
            <line x1="4.5" y1="7" x2="9.5" y2="7" />
            <line x1="11" y1="11" x2="14" y2="14" />
          </svg>
        </button>
        <button title="Zoom out" onClick={() => zoom(1.43)} className={`${iconBtn} h-7 w-7`}>
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <circle cx="7" cy="7" r="5" />
            <line x1="4.5" y1="7" x2="9.5" y2="7" />
            <line x1="11" y1="11" x2="14" y2="14" />
          </svg>
        </button>
        <button title="Home view" onClick={goHome} className={`${iconBtn} h-7 w-7`}>
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
            <path d="M8 1.5 L1 7h2v7h4v-4h2v4h4V7h2L8 1.5z" />
          </svg>
        </button>
        <button title="Fit all in view" onClick={fitAll} className={`${iconBtn} h-7 w-7`}>
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <rect x="4" y="4" width="8" height="8" rx="0.5" />
            <path d="M1 4V1h3" />
            <path d="M12 1h3v3" />
            <path d="M15 12v3h-3" />
            <path d="M4 15H1v-3" />
          </svg>
        </button>
      </div>
    </div>
  );
}
