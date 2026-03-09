import type { CSGRequest, CSGResponse } from '@openscad-studio/ui';

// Stub CSG (Manifold) Web Worker.
// Returns the first mesh unchanged for any boolean request.

self.onmessage = (e: MessageEvent<CSGRequest>) => {
  const req = e.data;

  if (req.type === 'boolean') {
    console.log('[STUB] CSG worker: boolean', req.operation);
    const vertices = req.meshA.vertices.slice();
    const faces = req.meshA.faces.slice();
    const response: CSGResponse = {
      type: 'result',
      id: req.id,
      vertices,
      faces,
    };
    self.postMessage(response, { transfer: [vertices.buffer, faces.buffer] });
  }
};
