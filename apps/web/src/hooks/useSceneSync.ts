import { useEffect } from 'react';
import { useSourceStore } from '../stores/source-store';
import { useSceneStore } from '../stores/scene-store';
import { parseOpenSCAD } from '../serialization/openscad-parser';
import { codeToVisual } from '../serialization/code-to-visual';

/**
 * Keeps scene-store in sync with source-store regardless of which editor tab is active.
 * Skips re-parsing when the source was written by the visual editor itself (syncOrigin='visual').
 */
export function useSceneSync(): void {
  useEffect(() => {
    function syncFromSource(source: string, syncOrigin: string | null): void {
      if (syncOrigin === 'visual') return;
      const objects = codeToVisual(parseOpenSCAD(source));
      useSceneStore.getState().setObjects(objects);
    }

    const { source, syncOrigin } = useSourceStore.getState();
    syncFromSource(source, syncOrigin);

    return useSourceStore.subscribe((state, prev) => {
      if (state.source === prev.source) return;
      syncFromSource(state.source, state.syncOrigin);
    });
  }, []);
}
