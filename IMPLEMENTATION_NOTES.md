# IMPLEMENTATION_NOTES.md — Tricky Parts & Gotchas

This file documents known hard problems, recommended approaches, and pitfalls
to avoid. Read the relevant section before starting each task.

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
works in Web Workers. Load it lazily and cache the instance:

```typescript
// openscad-worker.ts
let wasmModule: OpenSCADModule | null = null;

async function getModule() {
  if (!wasmModule) {
    const OpenSCAD = await import('openscad-wasm');
    wasmModule = await OpenSCAD.default();
  }
  return wasmModule;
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
  [vertices.buffer, faces.buffer]  // ← transfer list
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
    const sourceNode = nodes.find(n => n.id === connection.source);
    const targetNode = nodes.find(n => n.id === connection.target);
    if (!sourceNode || !targetNode) return false;
    const sourceDef = getNodeDef(sourceNode.type);
    const targetDef = getNodeDef(targetNode.type);
    const sourcePort = sourceDef.outputs.find(p => p.id === connection.sourceHandle);
    const targetPort = targetDef.inputs.find(p => p.id === connection.targetHandle);
    if (!sourcePort || !targetPort) return false;
    return sourcePort.type === targetPort.type;
  },
  [nodes]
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
`src/code-editor/openscad-language.ts` for the full implementation covering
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
  syncOrigin: 'code' | 'visual' | 'graph' | 'ai' | 'external' | null;
  setSource: (source: string, origin: SourceStore['syncOrigin']) => void;
}
```

The AI panel uses `'ai'` as origin — all three editors treat it like
`'external'` and re-parse.

---

## 8. OpenSCAD AST → Node Graph (code-to-graph)

### Problem
Writing a full OpenSCAD parser is a large undertaking.

### Solution
Use the custom recursive-descent parser in `src/workers/openscad-parser.ts`
(~200 lines). It handles module calls, named/positional args, expressions,
inline + block children, and comments. Never throws.

Walk the AST and map recognised module calls to node types. Unknown nodes
become CodeBlock nodes containing the raw source for that subtree.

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

Use a `GeometryCache` keyed by object ID + params hash to avoid recreating
Three.js geometry on every render.

---

## 12. pnpm Workspace Package Names

All internal packages use the `@openscad-studio/` scope:

| Package directory | Package name |
|---|---|
| `packages/ui` | `@openscad-studio/ui` |
| `packages/wasm-csg` | `@openscad-studio/wasm-csg` |
| `packages/wasm-openscad` | `@openscad-studio/wasm-openscad` |
| `packages/lsp` | `@openscad-studio/lsp` |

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
    'anthropic-dangerous-direct-browser-access': 'true',  // ← required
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
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ model, messages, stream: true }),
});
```

### SSE Streaming

Both providers return Server-Sent Events when `stream: true`. Parse them
with a `ReadableStream` reader:

```typescript
const reader = response.body!.getReader();
const decoder = new TextDecoder();

while (true) {
  const { done, value } = await reader.read();
  if (done) break;

  const chunk = decoder.decode(value);
  for (const line of chunk.split('\n')) {
    if (!line.startsWith('data: ')) continue;
    const data = line.slice(6);
    if (data === '[DONE]') return;

    const parsed = JSON.parse(data);
    // Claude: parsed.delta?.text
    // OpenAI: parsed.choices?.[0]?.delta?.content
    const text = extractText(parsed);
    if (text) onChunk(text);
  }
}
```

### Error Handling

Always handle these cases explicitly:
- **401 Unauthorized** → clear stored key, open AISettingsModal
- **429 Too Many Requests** → show "Rate limit reached, please wait"
- **Network error** → show "Could not reach AI provider"
- **AbortError** → user cancelled generation, no message needed

### Cancellation

Use `AbortController` so the user can stop mid-stream:

```typescript
const controller = new AbortController();
// Store controller in ai-store so the Stop button can call controller.abort()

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

```typescript
export function extractCodeBlock(text: string): string | null {
  // Match ```openscad ... ``` or ``` ... ``` blocks
  const match = text.match(/```(?:openscad)?\n([\s\S]*?)```/);
  return match ? match[1].trim() : null;
}
```

If no fenced block is found and the response looks like raw OpenSCAD (starts
with a comment, module call, or built-in), treat the whole response as code.

Show "Apply to editor" only when a valid code block is detected. Show
"Insert at cursor" as an alternative that inserts at Monaco's current cursor
position rather than replacing the whole source.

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

This pattern is used in both `VisualEditor.tsx` and `NodeEditor.tsx`.