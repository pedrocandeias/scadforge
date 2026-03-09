# Building / Integrating the OpenSCAD WASM Renderer

The 3-D preview is powered by OpenSCAD compiled to WebAssembly.
This document explains how the current integration works and what it
would take to switch to a custom build.

---

## Current Integration: `openscad-wasm` npm Package

The renderer uses the pre-built [`openscad-wasm`](https://www.npmjs.com/package/openscad-wasm)
package (v0.0.4, GPL-2.0). The WASM binary is embedded as base64 inside
`openscad.js`, so **no separate `.wasm` asset, CDN, or Docker build is
needed**.

### How It Works

```
src/workers/openscad-worker.ts
  └─ import { createOpenSCAD } from 'openscad-wasm'
       └─ instance.renderToStl(source)  →  ASCII STL string
            └─ parseSTLToMesh()         →  { vertices: Float32Array, faces: Uint32Array }
                 └─ posted back to main thread via Transferable
```

- **Initialisation**: `createOpenSCAD()` is called once per Worker lifetime
  and the instance is cached. The first render (~1–3 s) pays the WASM init
  cost; subsequent renders are fast.
- **Errors**: Compilation errors are captured via the `printErr` callback and
  forwarded to the UI as `{ type: 'error' }` worker responses, which are
  surfaced as Monaco markers in the Code editor.
- **Parse**: The `parse` request type still uses our custom recursive-descent
  parser (`openscad-parser.ts`) — faster than a WASM round-trip for AST work.

### Package Size Note

`openscad-wasm` adds ~13 MB to the worker bundle (the WASM binary inlined as
base64). This is excluded from Vite's `optimizeDeps` in `vite.config.ts` to
avoid the optimizer choking on the large file.

---

## Upgrading to a Custom Build (Without Docker)

If you need features not available in the pre-built package (different OpenSCAD
version, custom C++ hooks, parse-mode output, etc.) you can build from source
using a local Emscripten install.

### Prerequisites

```bash
# Install Emscripten SDK
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk && ./emsdk install latest && ./emsdk activate latest
source ./emsdk_env.sh
```

### Build Steps

```bash
# Clone OpenSCAD
git clone https://github.com/openscad/openscad.git
cd openscad
git submodule update --init --recursive

# Configure for WASM target
mkdir build-wasm && cd build-wasm
emcmake cmake .. \
  -DCMAKE_BUILD_TYPE=Release \
  -DENABLE_WASM=ON \
  -DUSE_BUILTIN_OPENCSG=ON \
  -DENABLE_TESTS=OFF

emmake make -j$(nproc)
```

Output: `openscad.wasm` + `openscad.js` (Emscripten glue).

### Emscripten Flags (for custom `emcc` invocations)

| Flag | Purpose |
|---|---|
| `-O3` | Full optimisation |
| `--bind` | Embind for JS↔C++ bindings |
| `-s WASM=1` | Output WASM (not asm.js) |
| `-s ALLOW_MEMORY_GROWTH=1` | Handle large models |
| `-s ENVIRONMENT='web,worker'` | Target browser + Web Worker |
| `-s EXPORT_ES6=1` | ESM output (required for Vite workers) |

### Integrating a Custom Build

1. Place `openscad.wasm` + `openscad.js` in `packages/wasm-openscad/dist/`.
2. Update `vite.config.ts` `assetsInclude` to include `**/*.wasm`.
3. In `openscad-worker.ts`, replace the `openscad-wasm` import with a lazy
   dynamic import of your custom glue module:

```typescript
// TODO: replace openscad-wasm with custom build
const { default: OpenSCADModule } = await import('../../../packages/wasm-openscad/dist/openscad.js');
const module = await OpenSCADModule();
```

4. Write a thin adapter that maps `module.callMain([...args])` + `module.FS`
   file I/O into the same `renderToStl(source): Promise<string>` interface
   that the current worker expects.

---

## Docker Build (Planned, Not Yet Implemented)

A future `pnpm build:wasm` script (`scripts/build-wasm-openscad.sh`) will run
the Emscripten build inside the official `emscripten/emsdk` Docker image so
that no local Emscripten install is required:

```bash
# Not yet implemented — use openscad-wasm npm package for now
pnpm build:wasm
```

When implemented, it will:
1. Pull `emscripten/emsdk:latest`
2. Run the CMake + emmake build inside the container
3. Copy output to `packages/wasm-openscad/dist/`
4. The worker will load from there instead of `openscad-wasm`

**Troubleshooting (once implemented):**

| Problem | Fix |
|---|---|
| Docker permission denied | `sudo usermod -aG docker $USER && newgrp docker` |
| CGAL build failure | `docker pull emscripten/emsdk:latest` to refresh |
| OOM during build | Increase Docker memory to ≥ 4 GB |

---

## Verifying the Renderer Works

Open the app and switch to the **Code** tab. The default source is:

```openscad
difference() {
    cube([20, 20, 20], center = true);
    sphere(r = 12);
}
```

The 3-D viewport should show a **cube with a spherical cavity**, not a plain
cube. If you see the stub cube (with `[STUB]` in the browser console), the
real WASM is not loading — check the DevTools Network tab for import errors.
