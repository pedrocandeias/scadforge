import { useEffect } from 'react';
import OpenSCADWorkerConstructor from '../workers/openscad-worker?worker';
import { OpenSCADWorkerClient } from '../workers/openscad-worker-client';
import { useSourceStore } from '../stores/source-store';
import { useRenderStore } from '../stores/render-store';

/** Debounce for code/graph editor changes (typing generates many rapid events). */
const CODE_DEBOUNCE_MS = 500;

/**
 * openscad-wasm 0.0.4 throws a C++ exception when it encounters color().
 * Since color() has no effect on STL geometry, strip it before sending to
 * the WASM renderer. The source store (and code editor) keep the full code.
 */
function stripColorCalls(source: string): string {
  // Matches: color(<anything without nested parens>)\s*
  // Covers color([r,g,b]), color("name"), color([r,g,b],a), etc.
  return source.replace(/\bcolor\s*\([^)]*\)\s*/g, '');
}

async function triggerRender(client: OpenSCADWorkerClient, source: string): Promise<void> {
  const { setRenderResult, setRenderError, setRendering } = useRenderStore.getState();
  const wasmSource = stripColorCalls(source);
  if (!wasmSource.trim()) {
    setRenderResult({ vertices: new Float32Array(0), faces: new Uint32Array(0) }, '', null);
    return;
  }
  setRendering(true);
  const startMs = Date.now();
  try {
    const result = await client.render(wasmSource);
    const renderTime = (Date.now() - startMs) / 1000;
    setRenderResult(result.mesh, result.log, renderTime);
  } catch (e) {
    setRenderError(e instanceof Error ? e.message : String(e));
  }
}

/**
 * Wires the OpenSCAD source store to the WASM worker render pipeline.
 * Creates the worker, renders the initial source immediately, then
 * re-renders on every subsequent source change:
 *   - Visual editor changes: render immediately (each command is atomic)
 *   - Code/graph editor changes: debounced 500ms (typing is continuous)
 * Call once at the top of App.
 */
export function useRenderPipeline(): void {
  useEffect(() => {
    const worker = new OpenSCADWorkerConstructor();
    const client = new OpenSCADWorkerClient(worker);

    // Render the current source immediately on mount.
    void triggerRender(client, useSourceStore.getState().source);

    let timerId: ReturnType<typeof setTimeout> | null = null;

    const unsub = useSourceStore.subscribe((state, prev) => {
      if (state.source === prev.source) return;

      // Signal "rendering" immediately so the UI updates before the debounce fires.
      if (state.source.trim()) {
        useRenderStore.getState().setRendering(true);
      }

      if (timerId !== null) clearTimeout(timerId);

      // Visual editor commits whole commands — no need to debounce.
      // Code/graph editors produce rapid partial edits — debounce them.
      const delay = state.syncOrigin === 'visual' ? 0 : CODE_DEBOUNCE_MS;

      timerId = setTimeout(() => {
        void triggerRender(client, state.source);
      }, delay);
    });

    return () => {
      if (timerId !== null) clearTimeout(timerId);
      unsub();
      client.dispose();
    };
  }, []);
}
