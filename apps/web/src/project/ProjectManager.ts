import type { NodeGraphState } from '@openscad-studio/ui';
import { useSourceStore } from '../stores/source-store';

// ── File System Access API shim ───────────────────────────────────────────
// showDirectoryPicker is not yet in all TypeScript DOM libs; declare it here.
declare global {
  interface Window {
    showDirectoryPicker(options?: {
      mode?: 'read' | 'readwrite';
      id?: string;
      startIn?: string;
    }): Promise<FileSystemDirectoryHandle>;
  }
}
import { useGraphStore } from '../stores/graph-store';
import { useSceneStore } from '../stores/scene-store';
import { useHistoryStore } from '../stores/history-store';
import { useUIStore } from '../stores/ui-store';

// ── Recent projects ───────────────────────────────────────────────────────

const RECENT_KEY  = 'openscad-studio-recent';
const MAX_RECENT  = 5;

export interface RecentEntry {
  name:     string;
  openedAt: string; // ISO 8601
}

function loadRecents(): RecentEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as RecentEntry[];
  } catch {
    return [];
  }
}

function saveRecents(entries: RecentEntry[]): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(entries));
  } catch {
    // localStorage unavailable (e.g. in tests without stub) — ignore
  }
}

// ── ProjectManager ────────────────────────────────────────────────────────

/**
 * Manages opening and saving projects via the File System Access API.
 * Holds the active directory handle for quick Ctrl+S saves.
 *
 * Export the singleton `projectManager` — do not instantiate this class
 * directly in application code.
 */
export class ProjectManager {
  private dirHandle: FileSystemDirectoryHandle | null = null;

  // ── Recents ───────────────────────────────────────────────────────────

  getRecentProjects(): RecentEntry[] {
    return loadRecents();
  }

  private pushRecent(name: string): void {
    const filtered = loadRecents().filter((e) => e.name !== name);
    filtered.unshift({ name, openedAt: new Date().toISOString() });
    saveRecents(filtered.slice(0, MAX_RECENT));
  }

  // ── Project info ──────────────────────────────────────────────────────

  getProjectName(): string | null {
    return this.dirHandle?.name ?? null;
  }

  hasOpenDirectory(): boolean {
    return this.dirHandle !== null;
  }

  // ── File helpers ──────────────────────────────────────────────────────

  private async readText(filename: string): Promise<string | null> {
    if (!this.dirHandle) return null;
    try {
      const fh   = await this.dirHandle.getFileHandle(filename);
      const file = await fh.getFile();
      return file.text();
    } catch {
      return null;
    }
  }

  private async writeText(filename: string, content: string): Promise<void> {
    if (!this.dirHandle) throw new Error('No project directory open');
    const fh       = await this.dirHandle.getFileHandle(filename, { create: true });
    const writable  = await fh.createWritable();
    await writable.write(content);
    await writable.close();
  }

  // ── Populate stores from directory ───────────────────────────────────

  private async loadFromDirectory(): Promise<void> {
    // main.scad
    const source = (await this.readText('main.scad')) ?? '';
    useSourceStore.getState().setSource(source, 'external');

    // graph.json
    const graphRaw = await this.readText('graph.json');
    if (graphRaw) {
      try {
        const graph = JSON.parse(graphRaw) as NodeGraphState;
        useGraphStore.getState().setGraph(graph);
      } catch {
        useGraphStore.getState().reset();
      }
    } else {
      useGraphStore.getState().reset();
    }

    // Always reset derived/transient state
    useSceneStore.getState().reset();
    useHistoryStore.getState().reset();
  }

  // ── Write project files ───────────────────────────────────────────────

  private async writeProjectFiles(): Promise<void> {
    const source = useSourceStore.getState().source;
    const graph  = useGraphStore.getState().graph;
    await this.writeText('main.scad', source);
    await this.writeText('graph.json', JSON.stringify(graph, null, 2));
  }

  // ── Public API ────────────────────────────────────────────────────────

  /** Returns true if the File System Access API (directory picker) is available. */
  static isSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
  }

  /**
   * Open a project directory. Reads main.scad and graph.json (if present)
   * and populates the application stores. Throws AbortError if user cancels.
   */
  async openProject(): Promise<void> {
    if (!ProjectManager.isSupported()) {
      throw new Error('File System Access API is not supported in this browser. Use Chrome or Edge.');
    }
    const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
    this.dirHandle  = dirHandle;

    await this.loadFromDirectory();

    useUIStore.getState().setProjectName(dirHandle.name);
    this.pushRecent(dirHandle.name);
  }

  /**
   * Save the current source and graph layout into the open directory.
   * Falls back to saveProjectAs() if no directory is currently open.
   */
  async saveProject(): Promise<void> {
    if (!this.dirHandle) {
      await this.saveProjectAs();
      return;
    }
    await this.writeProjectFiles();
  }

  /**
   * Pick a new directory and save the project there. Updates the stored
   * handle so subsequent Ctrl+S calls write to this directory.
   * Throws AbortError if user cancels.
   */
  async saveProjectAs(): Promise<void> {
    if (!ProjectManager.isSupported()) {
      throw new Error('File System Access API is not supported in this browser. Use Chrome or Edge.');
    }
    const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
    this.dirHandle  = dirHandle;

    await this.writeProjectFiles();

    useUIStore.getState().setProjectName(dirHandle.name);
    this.pushRecent(dirHandle.name);
  }

  /**
   * Clears all stores and the stored directory handle, returning to a blank
   * new-project state.
   */
  newProject(): void {
    this.dirHandle = null;
    useSourceStore.getState().setSource('', 'external');
    useGraphStore.getState().reset();
    useSceneStore.getState().reset();
    useHistoryStore.getState().reset();
    useUIStore.getState().setProjectName(null);
  }
}

// Singleton — import this, not the class, in application code.
export const projectManager = new ProjectManager();
