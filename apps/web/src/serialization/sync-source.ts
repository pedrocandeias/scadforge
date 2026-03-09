import { useSceneStore } from '../stores/scene-store';
import { useSourceStore } from '../stores/source-store';
import { visualToCode } from './visual-to-code';

/** Regenerates OpenSCAD source from the current scene and pushes it to source-store. */
export function syncSource(): void {
  const { scene } = useSceneStore.getState();
  const code = visualToCode(scene);
  useSourceStore.getState().setSource(code, 'visual');
}
