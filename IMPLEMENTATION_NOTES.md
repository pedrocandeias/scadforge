# IMPLEMENTATION_NOTES.md — Tricky Parts & Gotchas

This file documents known hard problems, recommended approaches, and pitfalls
to avoid. Read the relevant section before starting each task. Updated for 0.3.1
(2026-12-09); see [ARCHITECTURE.md](ARCHITECTURE.md) for the current system and
[TESTING.md](TESTING.md) for required checks. Examples below are focused sketches,
not replacements for the referenced implementation.

---

## 1. WASM Loading in a Vite Project

### Problem

Vite doesn't automatically handle `.wasm` files from packages in
`node_modules`. Emscripten-generated modules also have specific initialization
patterns that need to be handled correctly.

### Solution

In `vite.config.ts`:

```typescript
import { defineConfig } from 'vite';

export default defineConfig({
  optimizeDeps: {
    exclude: ['openscad-wasm', '@openscad-studio/wasm-csg'],
  },
  worker: {
    format: 'es',
  },
  assetsInclude: ['**/*.wasm'],
});
```

The `openscad-wasm` npm package (v0.0.4) ships the complete OpenSCAD WASM
binary inlined as base64 — self-contained, no CDN, no separate .wasm asset,
works in Web Workers. Load it lazily and cache the initialization promise:

```typescript
// apps/web/src/workers/openscad-worker.ts
import type { OpenSCADInstance } from 'openscad-wasm';

let instancePromise: Promise<OpenSCADInstance> | null = null;

function getModule(): Promise<OpenSCADInstance> {
  instancePromise ??= import('openscad-wasm').then(({ createOpenSCAD }) => createOpenSCAD());
  return instancePromise;
}
```

---

## 2. Web Worker with Vite

### Problem

Vite handles worker instantiation differently from plain browser APIs. Workers
must be imported with the `?worker` suffix or constructed from a URL.

### Solution

```typescript
// In the main thread client:
import OpenSCADWorker from './openscad-worker?worker';

const worker = new OpenSCADWorker();
```

Workers must be ES modules (set `worker.format: 'es'` in vite.config.ts).

---

## 3. Transferable Buffers

### Problem

Passing large Float32Array / Uint32Array between the worker and main thread
via `postMessage` copies the data by default — this is slow for large meshes.

### Solution

Always use `Transferable` objects. After transfer, the original buffer becomes
detached and unusable — clone it first if you still need it.

```typescript
// In worker — transfer the buffer, don't copy it:
const vertices = new Float32Array(rawData);
const faces = new Uint32Array(rawIndices);

self.postMessage(
  { type: 'render-result', id, vertices, faces, log },
  [vertices.buffer, faces.buffer], // ← transfer list
);
```

---

## 4. React Flow Typed Ports

### Problem

React Flow doesn't enforce port types natively — any connection between any
two handles is allowed by default.

### Solution

Use the `isValidConnection` prop on `<ReactFlow>` to enforce type checking:

```typescript
const isValidConnection = useCallback(
  (connection: Connection): boolean => {
    const sourceNode = nodes.find((n) => n.id === connection.source);
    const targetNode = nodes.find((n) => n.id === connection.target);
    if (!sourceNode || !targetNode) return false;
    const sourceDef = getNodeDef(sourceNode.type);
    const targetDef = getNodeDef(targetNode.type);
    const sourcePort = sourceDef.outputs.find((p) => p.id === connection.sourceHandle);
    const targetPort = targetDef.inputs.find((p) => p.id === connection.targetHandle);
    if (!sourcePort || !targetPort) return false;
    return sourcePort.type === targetPort.type;
  },
  [nodes],
);
```

---

## 5. Monaco Editor in Vite

### Problem

Monaco Editor is large (~5MB) and has web workers of its own. These conflict
with Vite's worker handling.

### Solution

Use the official `@monaco-editor/react` package:

```typescript
import Editor, { loader } from '@monaco-editor/react';
import * as monacoEditor from 'monaco-editor';

loader.config({ monaco: monacoEditor });
```

In `vite.config.ts`, exclude Monaco from optimization:

```typescript
optimizeDeps: {
  exclude: ['monaco-editor'],
}
```

---

## 6. Registering OpenSCAD Language in Monaco

### Problem

Monaco has no built-in OpenSCAD support.

### Solution

Register a custom Monarch tokenizer once (with an idempotency guard) in the
`beforeMount` callback of the Monaco React component. See
`apps/web/src/code-editor/openscad-language.ts` for the full implementation covering
keywords, built-ins, comments, strings, numbers, and the `openscad-dark` theme.

---

## 7. Two-Way Sync Without Infinite Loops

### Problem

Visual editor changes → update source store → code editor detects change →
tries to parse → updates visual editor → infinite loop.

### Solution

Use `syncOrigin` in the source store. Each editor only re-parses if the
origin is NOT itself:

```typescript
// source-store.ts
interface SourceStore {
  source: string;
  syncOrigin: 'code' | 'visual' | 'graph' | 'external' | null;
  setSource: (source: string, origin: SourceStore['syncOrigin']) => void;
}
```

The AI panel currently applies code through `CodeEditCommand` with origin `code`.
Calling `setSource` alone does not record undo history. `useSceneSync` subscribes
at app level and skips visual-origin updates; graph reconstruction currently
happens when `NodeEditor` initializes. Continuous graph synchronization and
complete graph command coverage remain follow-up work in [TODO.md](TODO.md).

---

## 8. OpenSCAD AST → Node Graph (code-to-graph)

### Problem

Writing a full OpenSCAD parser is a large undertaking.

### Solution

Use the custom recursive-descent parser in
`apps/web/src/serialization/openscad-parser.ts`. It handles module calls,
named/positional arguments, simple expressions, inline/block children and
comments. Malformed input returns a partial AST or an empty array.

Walk the AST and map recognised module calls to node types. Unknown nodes
can become CodeBlock nodes containing reconstructed source for that subtree.
The parser does not preserve every unsupported construct, so do not assume
lossless round trips or full OpenSCAD expression support.

---

## 9. STL Binary Writer

No library needed — binary STL is simple:

```typescript
export function exportSTL(mesh: Mesh): ArrayBuffer {
  const numTriangles = mesh.faces.length / 3;
  const buffer = new ArrayBuffer(84 + numTriangles * 50);
  const view = new DataView(buffer);
  // 80-byte header, 4-byte count at offset 80
  view.setUint32(80, numTriangles, true);
  // 50 bytes per triangle: 12 normal + 36 vertices + 2 attribute
  // ...
  return buffer;
}
```

---

## 10. File System Access API Fallback

`showSaveFilePicker` is not supported in Firefox. Always provide a fallback:

```typescript
export async function saveFile(data, filename, mimeType) {
  if ('showSaveFilePicker' in window) {
    const handle = await window.showSaveFilePicker({ suggestedName: filename });
    const writable = await handle.createWritable();
    await writable.write(data);
    await writable.close();
  } else {
    // Fallback: trigger a download
    const blob = new Blob([data], { type: mimeType });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
  }
}
```

---

## 11. Three.js Memory Management

Always dispose of geometries, materials, and textures when objects are removed
or the component unmounts. Failing to do this causes memory leaks in long
editing sessions.

```typescript
useEffect(() => {
  return () => {
    geometry.dispose();
    material.dispose();
    renderer.dispose();
  };
}, []);
```

A geometry cache keyed by object ID and parameters could reduce rebuilding, but
no `GeometryCache` is implemented. Current object previews rebuild when scene
state changes; verify ownership and disposal before introducing caching.

---

## 12. pnpm Workspace Package Names

All internal packages use the `@openscad-studio/` scope:

| Package directory        | Package name                     |
| ------------------------ | -------------------------------- |
| `packages/ui`            | `@openscad-studio/ui`            |
| `packages/wasm-csg`      | `@openscad-studio/wasm-csg`      |
| `packages/wasm-openscad` | `@openscad-studio/wasm-openscad` |
| `packages/lsp`           | `@openscad-studio/lsp`           |

---

## 13. AI Direct Browser API Calls

### Problem

The Anthropic API normally rejects requests from browsers due to CORS. OpenAI
allows browser calls but the Anthropic API requires an explicit opt-in header.

### Solution

For **Claude (Anthropic)**:

```typescript
const response = await fetch('https://api.anthropic.com/v1/messages', {
  method: 'POST',
  headers: {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true', // ← required
    'content-type': 'application/json',
  },
  body: JSON.stringify({ model, max_tokens, messages, stream: true }),
});
```

For **OpenAI**:

```typescript
const response = await fetch('https://api.openai.com/v1/chat/completions', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ model, messages, stream: true }),
});
```

### SSE Streaming

`apps/web/src/ai/ai-client.ts` consumes response bodies with a `ReadableStream`
reader and `TextDecoder` in streaming mode. It buffers incomplete lines between
network chunks before processing `data:` events. Do not split each incoming chunk
and parse it independently: JSON and UTF-8 characters can span chunk boundaries.
Provider-specific handlers extract Claude text deltas or OpenAI choice deltas.

### Error Handling and Key Storage

The current client reports non-success HTTP responses through a generic provider
error callback. Dedicated 401/429 recovery and streaming edge-case tests remain
open work. Cancellation uses `AbortSignal` and suppresses `AbortError` messages.
Keys are stored in browser localStorage and sent to the selected provider for
authentication; prompts can include model source or errors. There is no backend
proxy. Never claim that keys remain exclusively on the user's device.

### Cancellation

Use `AbortController` so the user can stop mid-stream:

```typescript
const controller = new AbortController();
// Keep the controller in a ref so the Stop button can call controller.abort()

const response = await fetch(url, {
  signal: controller.signal,
  // ...
});
```

---

## 14. AI Code Extraction from Responses

### Problem

AI responses contain prose and code blocks mixed together. The "Apply" button
should only apply the code, not the explanation.

### Solution

Parse the response for fenced code blocks:

````typescript
export function extractCodeBlock(text: string): string | null {
  // Match ```openscad ... ``` or ``` ... ``` blocks
  const match = text.match(/```(?:openscad)?\n([\s\S]*?)```/);
  return match ? match[1].trim() : null;
}
````

The chat renderer in `apps/web/src/ai/MessageRenderer.tsx` splits fenced code
blocks from prose and offers Apply for OpenSCAD or unlabeled blocks. Generation
and explanation use `extractOpenSCADCode` in `ai-client.ts`. Applying code replaces
the source through `CodeEditCommand`, so it is undoable. Insertion at the Monaco
cursor is a planned interaction, not an implemented alternative.

---

## 15. useState Initializer Side Effects (React 18)

### Problem

Calling Zustand store setters inside `useState` initializers causes React 18
to warn: "Cannot update a component while rendering a different component."
This happens because React 18 synchronously runs `useState` initializers
during the render phase.

### Solution

Never call store setters in `useState` initializers. Use `useEffect` instead:

```typescript
// WRONG
const [scene] = useState(() => {
  useSceneStore.getState().setObjects([]); // ← setter during render!
  return computeInitialScene();
});

// RIGHT — pure computation in useState, side effects in useEffect
const [scene] = useState(() => computeInitialScene()); // pure

useEffect(() => {
  useSceneStore.getState().setObjects(scene.objects); // after render
}, []);
```

See `apps/web/src/node-editor/NodeEditor.tsx`: initial graph computation is pure,
and the effect persists it after render. Hooks must also run unconditionally;
`ColorNode` now calls `useSetNodeData` before its early return.

---

## 16. Evaluated Geometry vs. Editing Proxies

The Three.js primitive meshes are editing approximations. Drawing both operands
of `difference()` does not show the subtraction, and drawing them over the worker
mesh obscures the evaluated result.

`ThreeViewport.tsx` now uses the mesh in `render-store` for code and graph modes
and for visual groups with children. This is the same geometry used by STL/OBJ
export. Ungrouped visual primitives retain colored object previews. The evaluated
STL mesh has one display color; it does not carry per-object color information.

Keep operand proxies available for raycasting and transforms, but hide their
surfaces and selection wireframes when displaying the evaluated result. Child
proxies select their top-level group. An empty boolean result must remain empty;
never fall back to showing operands. While a new result is rendering, hide the
evaluated mesh behind the progress state. Fit All uses the displayed mesh bounds.

`viewport/ThreeViewport.test.tsx` tests real Three.js scenes and geometry with GPU
setup mocked. Compare exported bytes as `Uint8Array` values, and distinguish the
model mesh from the workplane; both can have the same number of vertices. The
browser suite runs the actual WASM worker and verifies overlapping-cube volumes:
union 1500, difference 500 and intersection 500 cubic units.

## 17. Monaco Diagnostic Bounds and Browser Input

OpenSCAD can report an EOF error on a line beyond the document, and an older
render can refer to a longer version of the source. `getLineMaxColumn()` throws
for invalid line numbers, which previously unmounted the application.

Clamp a reported line to `1..model.getLineCount()` before requesting its column
or creating the marker. Keep the original error text. The browser regression
enters malformed code, checks the error message, then verifies a successful
render after correction in both Chromium and Firefox.

For browser input, focus Monaco's accessible textbox (`OpenSCAD source`) and use
keyboard input. Clicking its internal textarea can fail because Monaco's visual
text layer intercepts pointer events. Wait for `aria-busy` to clear and assert
that the viewport has no error alert; avoid fixed rendering delays.

## 18. Required Checks and Supported Test Environment

Use Node.js 24 from `.nvmrc` and pnpm 9.15.9 from `packageManager`. The initial
Node.js 25 run exposed incompatible localStorage behavior in project tests;
keep local runs aligned with the CI runtime.

CI pins `ubuntu-24.04`. The first workflow used `ubuntu-latest`, which selected
Ubuntu 26.04 and failed during browser installation: the locked Playwright 1.58.2
does not support that OS. Keep the runner image compatible with the locked
browser tooling; validate OS changes explicitly rather than relying on a moving
runner label. This failure occurred before `pnpm check` started.

Firefox also needs a display for software WebGL on GPU-less Linux runners. CI
runs the gate under `xvfb-run` with `LIBGL_ALWAYS_SOFTWARE=1`, and the Firefox
project enables `webgl.force-enabled` only in CI. Without this setup the viewport
throws during startup (`AllowWebgl2:false`) and all Firefox tests time out at
their first interaction, even while Chromium passes.

Run `pnpm check` after implementation changes. It runs type checking (including
browser tests), lint, unit/component tests, the production build and both
Playwright browser projects. The GitHub workflow runs the same command on pushes
and pull requests, rejects focused tests, and uploads browser failure artifacts.
The staged-file check also runs ESLint and Prettier; review its changes before
committing. Do not bypass a failing test or disable a rule to pass the gate.

The local 0.2.1 verification passed 233 unit/component tests and 22 browser tests,
with no skipped tests in the full run. Type checking, lint and the build passed.
Tests use the development server; production assets are built separately. This
is not proof of AI-provider compatibility, complete parser fidelity, or remote CI
success. [TODO.md](TODO.md) tracks remaining gaps.

## 19. Local Files and Git Ignore Rules

The root agent instruction files and `scadforge.code-workspace` are local-only.
Previously tracked copies are removed from the Git index while the local files
remain on disk. Shared contributor guidance lives in [CONTRIBUTING.md](CONTRIBUTING.md).
Adding an ignore rule alone does not untrack a file already in Git.

Environment files, tool logs, TypeScript build metadata and a local pnpm store are
ignored. `.env.example` is explicitly allowed, and `pnpm-lock.yaml` stays tracked
for reproducible installs. Put placeholder values, not real credentials, in any
committed environment example.

## 20. Visual Tool Geometry and History

The visual tools share preview geometry and OpenSCAD's X-then-Y-then-Z
rotation order in `visual-editor/object-geometry.ts`. Alignment uses transformed
geometry bounds, including union children, rather than object origins. Preview
bounds remain conservative for curved boolean results; text and code-block objects
disable alignment because their bounds are unknown. This is not exact CGAL surface
alignment. The existing half-sphere serializer produces a centered spherical band;
its preview preserves that geometry rather than changing saved models silently.

Sidebar drag types remain readable during protected `dragover` events. A temporary
mesh previews placement against the visible model or workplane. Placement offsets
the new object's bounding box against the picked face, honors the snap setting, and
allows Shift to bypass snapping. Workplane ray hits explicitly set Z to zero:
ray/plane arithmetic can leave a tiny residue (for example 7e-15), which otherwise
appears in position fields and ruler coordinates even after snapping. Object-face
hits retain their actual heights. Ghost geometry and materials are disposed on drop,
drag exit, cancellation, and viewport cleanup.

Duplicate and mirror commands retain recursively cloned IDs across redo so later
commands still target the same copies. Mirror creates a copy reflected across the
world-origin X, Y, or Z plane and preserves the original. Model edits continue through
history commands and the central visual serializer.

The ruler raycasts displayed surfaces before falling back to the workplane. Its
endpoints, connecting line, coordinates and distance are transient UI state. Camera
drags and control clicks do not set endpoints, selection remains unchanged, and the
transform gizmo is disabled during measurement. Exit or reset clears the measurement;
the ruler does not add model history entries.
