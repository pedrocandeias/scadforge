import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OpenSCADWorkerClient } from './openscad-worker-client';
import type { WorkerResponse } from '@openscad-studio/ui';

function makeMockWorker() {
  const worker = {
    onmessage: null as ((e: MessageEvent) => void) | null,
    postMessage: vi.fn(),
    terminate: vi.fn(),
  };
  return worker;
}

describe('OpenSCADWorkerClient', () => {
  let mockWorker: ReturnType<typeof makeMockWorker>;
  let client: OpenSCADWorkerClient;

  beforeEach(() => {
    mockWorker = makeMockWorker();
    client = new OpenSCADWorkerClient(mockWorker as unknown as Worker);
  });

  it('sends a render message with correct format', () => {
    void client.render('cube(10);');
    expect(mockWorker.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'render', source: 'cube(10);' }),
    );
  });

  it('resolves render promise on render-result message', async () => {
    const promise = client.render('cube(10);');
    const id = (mockWorker.postMessage.mock.calls[0]?.[0] as { id: string }).id;
    const vertices = new Float32Array([0, 0, 0]);
    const faces = new Uint32Array([0]);
    const response: WorkerResponse = { type: 'render-result', id, vertices, faces, log: '' };
    mockWorker.onmessage?.({ data: response } as MessageEvent);
    const result = await promise;
    expect(result.mesh.vertices).toBe(vertices);
  });

  it('rejects render promise on error message', async () => {
    const promise = client.render('invalid');
    const id = (mockWorker.postMessage.mock.calls[0]?.[0] as { id: string }).id;
    const response: WorkerResponse = { type: 'error', id, error: 'parse error' };
    mockWorker.onmessage?.({ data: response } as MessageEvent);
    await expect(promise).rejects.toThrow('parse error');
  });

  it('matches concurrent requests by id', async () => {
    const p1 = client.render('cube(10);');
    const p2 = client.render('sphere(5);');
    const id1 = (mockWorker.postMessage.mock.calls[0]?.[0] as { id: string }).id;
    const id2 = (mockWorker.postMessage.mock.calls[1]?.[0] as { id: string }).id;

    const v1 = new Float32Array([1]);
    const v2 = new Float32Array([2]);

    mockWorker.onmessage?.({
      data: { type: 'render-result', id: id2, vertices: v2, faces: new Uint32Array([0]), log: '' },
    } as MessageEvent);
    mockWorker.onmessage?.({
      data: { type: 'render-result', id: id1, vertices: v1, faces: new Uint32Array([0]), log: '' },
    } as MessageEvent);

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.mesh.vertices).toBe(v1);
    expect(r2.mesh.vertices).toBe(v2);
  });
});
