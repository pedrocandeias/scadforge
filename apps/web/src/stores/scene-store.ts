import { create } from 'zustand';
import type { SceneModel, SceneObject, Workplane, GridSettings, CameraState } from '@openscad-studio/ui';

const defaultWorkplane: Workplane = {
  position: { x: 0, y: 0, z: 0 },
  normal: { x: 0, y: 0, z: 1 },
};

const defaultGrid: GridSettings = {
  enabled: true,
  snapIncrement: 1,
  visible: true,
};

const defaultCamera: CameraState = {
  position: { x: 0, y: -50, z: 50 },
  target: { x: 0, y: 0, z: 0 },
  fov: 45,
};

interface SceneStore {
  scene: SceneModel;
  setObjects: (objects: SceneObject[]) => void;
  setSelected: (ids: string[]) => void;
  reset: () => void;
}

const defaultScene: SceneModel = {
  objects: [],
  selected: [],
  workplane: defaultWorkplane,
  grid: defaultGrid,
  camera: defaultCamera,
};

export const useSceneStore = create<SceneStore>((set) => ({
  scene: defaultScene,
  setObjects: (objects) => set((s) => ({ scene: { ...s.scene, objects } })),
  setSelected: (ids) => set((s) => ({ scene: { ...s.scene, selected: ids } })),
  reset: () => set({ scene: defaultScene }),
}));
