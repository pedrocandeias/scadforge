import type { WorkerRequest, WorkerResponse, Mesh, Diagnostic, OpenSCADAst } from '@openscad-studio/ui';

export interface RenderOutput {
  mesh: Mesh;
  log: string;
}

export interface ParseOutput {
  ast: OpenSCADAst | null;
  diagnostics: Diagnostic[];
}

type PendingRender = { resolve: (r: RenderOutput) => void; reject: (e: Error) => void };
type PendingParse = { resolve: (r: ParseOutput) => void; reject: (e: Error) => void };

export class OpenSCADWorkerClient {
  private worker: Worker;
  private pendingRender = new Map<string, PendingRender>();
  private pendingParse = new Map<string, PendingParse>();
  private nextId = 0;

  constructor(worker: Worker) {
    this.worker = worker;
    this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => this.handleMessage(e.data);
    this.worker.onerror = (e: ErrorEvent) => {
      const msg = e.message ?? 'Worker error';
      // Reject all pending promises so callers don't hang
      for (const [, pending] of this.pendingRender) pending.reject(new Error(msg));
      for (const [, pending] of this.pendingParse) pending.reject(new Error(msg));
      this.pendingRender.clear();
      this.pendingParse.clear();
    };
  }

  render(source: string): Promise<RenderOutput> {
    const id = String(this.nextId++);
    return new Promise((resolve, reject) => {
      this.pendingRender.set(id, { resolve, reject });
      const req: WorkerRequest = { type: 'render', id, source };
      this.worker.postMessage(req);
    });
  }

  parse(source: string): Promise<ParseOutput> {
    const id = String(this.nextId++);
    return new Promise((resolve, reject) => {
      this.pendingParse.set(id, { resolve, reject });
      const req: WorkerRequest = { type: 'parse', id, source };
      this.worker.postMessage(req);
    });
  }

  private handleMessage(msg: WorkerResponse): void {
    if (msg.type === 'render-result') {
      const pending = this.pendingRender.get(msg.id);
      if (pending) {
        this.pendingRender.delete(msg.id);
        pending.resolve({ mesh: { vertices: msg.vertices, faces: msg.faces }, log: msg.log });
      }
      return;
    }

    if (msg.type === 'parse-result') {
      const pending = this.pendingParse.get(msg.id);
      if (pending) {
        this.pendingParse.delete(msg.id);
        pending.resolve({ ast: msg.ast, diagnostics: msg.diagnostics });
      }
      return;
    }

    if (msg.type === 'error') {
      const renderPending = this.pendingRender.get(msg.id);
      if (renderPending) {
        this.pendingRender.delete(msg.id);
        renderPending.reject(new Error(msg.error));
        return;
      }
      const parsePending = this.pendingParse.get(msg.id);
      if (parsePending) {
        this.pendingParse.delete(msg.id);
        parsePending.reject(new Error(msg.error));
      }
    }
  }

  dispose(): void {
    this.worker.terminate();
  }
}
