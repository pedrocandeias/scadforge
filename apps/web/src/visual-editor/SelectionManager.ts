import { useSceneStore } from '../stores/scene-store';

/**
 * Thin wrapper around scene-store selection.
 * Use select() / toggle() / clear() in event handlers.
 */
export class SelectionManager {
  /** Replace selection with a single object. */
  select(id: string): void {
    useSceneStore.getState().setSelected([id]);
  }

  /**
   * Toggle `id` in/out of selection.
   * Pass `multi = true` for Shift+click style multi-select.
   */
  toggle(id: string, multi: boolean): void {
    const { scene, setSelected } = useSceneStore.getState();
    if (multi) {
      const current = scene.selected;
      const next = current.includes(id)
        ? current.filter((s) => s !== id)
        : [...current, id];
      setSelected(next);
    } else {
      setSelected([id]);
    }
  }

  /** Deselect everything. */
  clear(): void {
    useSceneStore.getState().setSelected([]);
  }

  isSelected(id: string): boolean {
    return useSceneStore.getState().scene.selected.includes(id);
  }

  getSelected(): string[] {
    return useSceneStore.getState().scene.selected;
  }
}
