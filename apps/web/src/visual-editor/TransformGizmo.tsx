import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useSceneStore } from '../stores/scene-store';
import { useHistoryStore } from '../stores/history-store';
import { useUIStore } from '../stores/ui-store';
import { TransformCommand } from '../commands/TransformCommand';

/** Minimal interface TransformGizmo needs from the Three.js scene. */
export interface GizmoSceneRefs {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
}

interface Props {
  /** Populated by ThreeViewport after scene initialisation. */
  sceneRefs: React.RefObject<GizmoSceneRefs | null>;
}

type GizmoMode = 'translate' | 'rotate' | 'scale';

function snapValue(value: number, increment: number): number {
  return Math.round(value / increment) * increment;
}

/**
 * Attaches Three.js TransformControls to a proxy object that represents the
 * currently selected scene-store object. Null-rendering (Three.js side-effects only).
 *
 * Keyboard shortcuts: G = translate, R = rotate, S = scale.
 * Hold Shift while dragging in translate mode to temporarily disable snap.
 */
export function TransformGizmo({ sceneRefs }: Props) {
  const { scene: sceneModel } = useSceneStore();
  const { execute } = useHistoryStore();
  const { activeMode } = useUIStore();

  // Exactly one selected object → show gizmo
  const selectedId = sceneModel.selected.length === 1 ? (sceneModel.selected[0] ?? null) : null;
  const selectedObj = selectedId
    ? (sceneModel.objects.find((o) => o.id === selectedId) ?? null)
    : null;

  const tcRef = useRef<TransformControls | null>(null);
  const modeRef = useRef<GizmoMode>('translate');
  const shiftHeldRef = useRef(false);

  // ── Track Shift key state ─────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      shiftHeldRef.current = e.shiftKey;
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('keyup', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKey);
    };
  }, []);

  // ── Keyboard mode switching ───────────────────────────────────────────────
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tc = tcRef.current;
      if (!tc) return;
      // Don't hijack shortcuts when an input field is focused
      if (document.activeElement instanceof HTMLInputElement) return;
      if (e.key === 'g') {
        tc.setMode('translate');
        modeRef.current = 'translate';
      }
      if (e.key === 'r') {
        tc.setMode('rotate');
        modeRef.current = 'rotate';
      }
      if (e.key === 's') {
        tc.setMode('scale');
        modeRef.current = 'scale';
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // ── Create / destroy TransformControls when selection changes ─────────────
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !selectedId || !selectedObj || activeMode !== 'visual') return;

    const { renderer, scene, camera, controls } = refs;

    // Create a proxy Object3D positioned at the selected object's transform.
    const proxy = new THREE.Object3D();
    const t = selectedObj.transform;
    proxy.position.set(t.position.x, t.position.y, t.position.z);
    proxy.rotation.set(
      THREE.MathUtils.degToRad(t.rotation.x),
      THREE.MathUtils.degToRad(t.rotation.y),
      THREE.MathUtils.degToRad(t.rotation.z),
      'ZYX',
    );
    proxy.scale.set(t.scale.x, t.scale.y, t.scale.z);
    scene.add(proxy);

    // Create TransformControls and attach to proxy.
    const tc = new TransformControls(camera, renderer.domElement);
    tc.setMode(modeRef.current);
    tc.attach(proxy);
    scene.add(tc);
    tcRef.current = tc;

    // Snapshot "before" transform at the start of each drag.
    let beforeTransform = { ...selectedObj.transform };
    let dragging = false;

    tc.addEventListener('dragging-changed', (event) => {
      const isDragging = (event as THREE.Event & { value: boolean }).value;
      // Disable orbit while gizmo is active
      controls.enabled = !isDragging;

      if (isDragging) {
        // Capture before-state when drag starts
        const current = useSceneStore.getState().scene.objects.find((o) => o.id === selectedId);
        if (current) beforeTransform = { ...current.transform };
        dragging = true;
      } else if (dragging) {
        dragging = false;

        // Compute raw after-transform from proxy
        let px = proxy.position.x;
        let py = proxy.position.y;
        let pz = proxy.position.z;

        // Snap position to grid increment (translate mode only, unless Shift held)
        const { gridSettings } = useUIStore.getState();
        if (gridSettings.enabled && !shiftHeldRef.current && modeRef.current === 'translate') {
          const inc = gridSettings.snapIncrement;
          px = snapValue(px, inc);
          py = snapValue(py, inc);
          pz = snapValue(pz, inc);
          // Move proxy to snapped position so it stays visually in sync
          proxy.position.set(px, py, pz);
        }

        const afterTransform = {
          position: { x: px, y: py, z: pz },
          rotation: {
            x: THREE.MathUtils.radToDeg(proxy.rotation.x),
            y: THREE.MathUtils.radToDeg(proxy.rotation.y),
            z: THREE.MathUtils.radToDeg(proxy.rotation.z),
          },
          scale: {
            x: proxy.scale.x,
            y: proxy.scale.y,
            z: proxy.scale.z,
          },
        };
        execute(new TransformCommand(selectedId, beforeTransform, afterTransform));
      }
    });

    return () => {
      tc.detach();
      scene.remove(tc);
      scene.remove(proxy);
      tc.dispose();
      tcRef.current = null;
      controls.enabled = true;
    };
    // Re-run when selected object changes identity or mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, activeMode]);

  return null;
}
