import type { CSGRequest, CSGResponse, BooleanOperation, Mesh } from '@openscad-studio/ui';

type Pending = { resolve: (mesh: Mesh) => void; reject: (e: Error) => void };

export class CSGWorkerClient {
  private worker: Worker;
  private pending = new Map<string, Pending>();
  private nextId = 0;

  constructor(worker: Worker) {
    this.worker = worker;
    this.worker.onmessage = (e: MessageEvent<CSGResponse>) => this.handleMessage(e.data);
  }

  boolean(operation: BooleanOperation, meshA: Mesh, meshB: Mesh): Promise<Mesh> {
    const id = String(this.nextId++);
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const req: CSGRequest = { type: 'boolean', id, operation, meshA, meshB };
      this.worker.postMessage(req, [
        meshA.vertices.buffer,
        meshA.faces.buffer,
        meshB.vertices.buffer,
        meshB.faces.buffer,
      ]);
    });
  }

  private handleMessage(msg: CSGResponse): void {
    const pending = this.pending.get(msg.id);
    if (!pending) return;
    this.pending.delete(msg.id);

    if (msg.type === 'result') {
      pending.resolve({ vertices: msg.vertices, faces: msg.faces });
    } else {
      pending.reject(new Error(msg.error));
    }
  }

  dispose(): void {
    this.worker.terminate();
  }
}
