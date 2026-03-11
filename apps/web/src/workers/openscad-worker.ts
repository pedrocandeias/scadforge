/**
 * OpenSCAD Web Worker — real WASM renderer via the `openscad-wasm` package.
 *
 * The WASM binary is embedded as base64 inside openscad-wasm/openscad.js, so
 * this worker is fully self-contained: no CDN or separate .wasm asset needed.
 *
 * Architecture:
 *   - The OpenSCAD instance is created once and cached across render requests.
 *   - render → renderToStl() → ASCII STL → parsed into {vertices, faces} typed arrays.
 *   - parse  → our custom recursive-descent parser (no WASM round-trip needed).
 */

import type { WorkerRequest, WorkerResponse } from '@openscad-studio/ui';
import type { OpenSCADInstance } from 'openscad-wasm';
import { parseOpenSCAD } from '../serialization/openscad-parser';

// ── WASM singleton ─────────────────────────────────────────────────────────

/**
 * Lines printed to stderr by OpenSCAD during the current render.
 * Cleared before each render call so output is per-request.
 */
const stderrLines: string[] = [];

let _instancePromise: Promise<OpenSCADInstance> | null = null;

function getOrCreateInstance(): Promise<OpenSCADInstance> {
  if (!_instancePromise) {
    _instancePromise = import('openscad-wasm').then(({ createOpenSCAD }) =>
      createOpenSCAD({
        printErr: (text: string) => stderrLines.push(text),
      }),
    );
  }
  return _instancePromise;
}

// ── ASCII STL → Mesh ───────────────────────────────────────────────────────

/**
 * Parses an ASCII STL string produced by OpenSCAD into flat vertex / face
 * typed arrays.
 *
 * Each triangle has three unique vertex entries (no deduplication).
 * Face indices are therefore simply 0, 1, 2, 3, 4, 5, …
 *
 * ASCII STL structure:
 *   solid <name>
 *     facet normal nx ny nz
 *       outer loop
 *         vertex x y z
 *         vertex x y z
 *         vertex x y z
 *       endloop
 *     endfacet
 *     ...
 *   endsolid <name>
 */
function parseSTLToMesh(stl: string): { vertices: Float32Array; faces: Uint32Array } {
  const coords: number[] = [];

  for (const line of stl.split('\n')) {
    const t = line.trim();
    if (!t.startsWith('vertex ')) continue;

    const parts = t.split(/\s+/);
    coords.push(
      parseFloat(parts[1] ?? '0'),
      parseFloat(parts[2] ?? '0'),
      parseFloat(parts[3] ?? '0'),
    );
  }

  const numVertices = coords.length / 3;
  const faces = new Uint32Array(numVertices);
  for (let i = 0; i < numVertices; i++) faces[i] = i;

  return {
    vertices: new Float32Array(coords),
    faces,
  };
}

// ── Message handler ────────────────────────────────────────────────────────

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;

  // ── Render ────────────────────────────────────────────────────────────
  if (req.type === 'render') {
    stderrLines.length = 0; // clear log for this request

    // openscad-wasm 0.0.4 throws a C++ exception (numeric pointer) on the
    // second callMain() invocation on the same WASM instance.  We detect
    // this by catching any numeric throw, resetting the instance, and
    // retrying once with a fresh WASM module.
    const doRender = async (): Promise<{ vertices: Float32Array; faces: Uint32Array; log: string }> => {
      const openscad = await getOrCreateInstance();
      const stl = await openscad.renderToStl(req.source);
      const { vertices, faces } = parseSTLToMesh(stl);
      const log = stderrLines.join('\n');
      stderrLines.length = 0;
      return { vertices, faces, log };
    };

    try {
      let result: { vertices: Float32Array; faces: Uint32Array; log: string };
      try {
        result = await doRender();
      } catch (firstErr) {
        // Numeric throw = WASM instance is corrupted (C++ exception or bad exit).
        // Reset and retry once with a fresh instance.
        const isCorrupted = typeof firstErr === 'number'
          || (firstErr instanceof Error && /^\d+$/.test(firstErr.message));
        if (isCorrupted) {
          stderrLines.length = 0;
          _instancePromise = null;
          result = await doRender(); // retry — throws again on real syntax errors
        } else {
          throw firstErr;
        }
      }

      const response: WorkerResponse = {
        type: 'render-result',
        id:   req.id,
        vertices: result.vertices,
        faces:    result.faces,
        log:      result.log,
      };
      self.postMessage(response, { transfer: [result.vertices.buffer, result.faces.buffer] });

    } catch (err) {
      const errLog = stderrLines.join('\n');
      stderrLines.length = 0;

      // Emscripten throws the numeric exit code when OpenSCAD calls exit().
      // exit(0) = success with no top-level geometry (empty scene).
      // exit(non-zero) = real failure — instance is corrupted, reset it.
      const exitCode = typeof err === 'number' ? err
        : (err instanceof Error && /^\d+$/.test(err.message)) ? parseInt(err.message, 10)
        : null;

      if (exitCode !== null && exitCode !== 0) {
        _instancePromise = null;
      }

      // exit(0) with no stderr = valid code but nothing to render.
      if (exitCode === 0 && !errLog) {
        const response: WorkerResponse = {
          type:     'render-result',
          id:       req.id,
          vertices: new Float32Array(0),
          faces:    new Uint32Array(0),
          log:      '',
        };
        self.postMessage(response);
        return;
      }

      // Prefer stderr (human-readable OpenSCAD diagnostics). Fall back to a
      // readable message instead of a raw exit-code number (BUG 4).
      const message = errLog || (
        exitCode !== null
          ? 'OpenSCAD render failed. Check your code for syntax errors.'
          : (err instanceof Error ? err.message : String(err))
      );

      const response: WorkerResponse = {
        type:  'error',
        id:    req.id,
        error: message,
      };
      self.postMessage(response);
    }
    return;
  }

  // ── Parse (AST) ───────────────────────────────────────────────────────
  // Uses our custom recursive-descent parser — fast and no WASM overhead.
  if (req.type === 'parse') {
    const ast = parseOpenSCAD(req.source);
    const response: WorkerResponse = {
      type:        'parse-result',
      id:          req.id,
      ast,
      diagnostics: [],
    };
    self.postMessage(response);
    return;
  }
};
