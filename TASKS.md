# TASKS.md — Build Order for Claude Code

## Strategy: Scaffold Everything First, Fill In Per Phase

Claude Code should work in two macro-steps:

1. **Scaffold Pass** — create every file, directory, config, and stub across
   the entire project. Nothing needs to work yet; it just needs to compile.
2. **Implementation Pass** — work through phases top-to-bottom, implementing
   and testing each task before moving on.

This way `pnpm typecheck` passes from day one, imports are never broken, and
all pieces are visible before any of them are real.

---

## How to Use This File

- Complete the **Scaffold Pass** entirely before starting Phase 1.
- Within each phase, work top-to-bottom.
- Mark tasks `[x]` when all acceptance criteria are met.
- Run `pnpm typecheck && pnpm test` before marking any task complete.
- Commit after each completed task using Conventional Commits.

---

## Scaffold Pass — Full Project Skeleton

Create every file listed below as a stub. Stubs must:

- Export the correct named symbols (functions, components, stores, types)
- Have correct TypeScript signatures (no `any`)
- Compile cleanly
- Not necessarily do anything yet (can `return null`, `throw new Error('TODO')`, etc.)

### S1 — Monorepo Root

- [x] `package.json` (already created — verify scripts work)
- [x] `pnpm-workspace.yaml` (already created)
- [x] `tsconfig.base.json` (already created)
- [x] `.eslintrc.cjs`
- [x] `.prettierrc`
- [x] `.gitignore`
- [x] `.husky/pre-commit`
- [x] `vitest.workspace.ts`

### S2 — Package Stubs

Each package needs a `package.json`, `tsconfig.json`, and `src/index.ts`:

- [x] `packages/ui/` — exports all types from `types.ts` + stub components
- [x] `packages/wasm-csg/` — exports `CSGWorkerClient` stub
- [x] `packages/wasm-openscad/` — exports `OpenSCADWorkerClient` stub
- [x] `packages/lsp/` — exports `startLSP` stub

### S3 — App Shell (`apps/web/`)

- [x] `vite.config.ts`
- [x] `tailwind.config.ts`
- [x] `postcss.config.js`
- [x] `tsconfig.json` (extends base)
- [x] `index.html`
- [x] `src/main.tsx`
- [x] `src/App.tsx` — renders mode switcher + placeholder panes
- [x] `src/stores/source-store.ts` — stub
- [x] `src/stores/scene-store.ts` — stub
- [x] `src/stores/graph-store.ts` — stub
- [x] `src/stores/history-store.ts` — stub
- [x] `src/stores/ui-store.ts` — stub

### S4 — Visual Editor Stubs

- [x] `src/visual-editor/VisualEditor.tsx` — renders `<div>Visual Editor TODO</div>`
- [x] `src/visual-editor/PrimitiveLibrary.tsx` — stub
- [x] `src/visual-editor/PropertiesPanel.tsx` — stub
- [x] `src/visual-editor/TransformGizmo.tsx` — stub
- [x] `src/visual-editor/Workplane.tsx` — stub
- [x] `src/visual-editor/SelectionManager.ts` — stub class

### S5 — Node Editor Stubs

- [x] `src/node-editor/NodeEditor.tsx` — renders `<div>Node Graph TODO</div>`
- [x] `src/node-editor/NodeCanvas.tsx` — stub
- [x] `src/node-editor/NodePalette.tsx` — stub
- [x] `src/node-editor/nodeTypes.ts` — empty registry object
- [x] `src/node-editor/nodes/PrimitiveNodes.tsx` — stub sphere/cube/cylinder/cone/torus nodes
- [x] `src/node-editor/nodes/BooleanNodes.tsx` — stub union/difference/intersection nodes
- [x] `src/node-editor/nodes/TransformNodes.tsx` — stub translate/rotate/scale nodes
- [x] `src/node-editor/nodes/MathNodes.tsx` — stub add/subtract/multiply/divide nodes
- [x] `src/node-editor/nodes/ValueNodes.tsx` — stub number/vector/string/boolean nodes
- [x] `src/node-editor/nodes/UtilityNodes.tsx` — stub reroute/comment nodes
- [x] `src/node-editor/layout.ts` — stub `autoLayout()` function

### S6 — Code Editor Stubs

- [x] `src/code-editor/CodeEditor.tsx` — renders Monaco stub
- [x] `src/code-editor/openscad-language.ts` — stub `registerOpenSCADLanguage()`
- [x] `src/code-editor/lsp-client.ts` — stub `createLSPClient()`

### S7 — Viewport Stub

- [x] `src/viewport/ThreeViewport.tsx` — renders `<canvas>` with "Viewport TODO"

### S8 — Serialization Stubs

- [x] `src/serialization/visual-to-code.ts` — stub `visualToCode(scene): string`
- [x] `src/serialization/code-to-visual.ts` — stub `codeToVisual(src): SceneObject[]`
- [x] `src/serialization/graph-to-code.ts` — stub `graphToCode(graph): string`
- [x] `src/serialization/code-to-graph.ts` — stub `codeToGraph(src): NodeGraphState`
- [x] `src/serialization/export-stl.ts` — stub `exportSTL(mesh): ArrayBuffer`
- [x] `src/serialization/export-obj.ts` — stub `exportOBJ(mesh): string`

### S9 — Workers Stubs

- [x] `src/workers/openscad-worker.ts` — stub Web Worker
- [x] `src/workers/csg-worker.ts` — stub Web Worker
- [x] `src/workers/openscad-worker-client.ts` — stub client
- [x] `src/workers/csg-worker-client.ts` — stub client

### S10 — Commands Stubs

- [x] `src/commands/index.ts` — exports all command types
- [x] `src/commands/AddObjectCommand.ts` — stub
- [x] `src/commands/DeleteObjectCommand.ts` — stub
- [x] `src/commands/TransformCommand.ts` — stub
- [x] `src/commands/BooleanGroupCommand.ts` — stub
- [x] `src/commands/ChangeParamCommand.ts` — stub
- [x] `src/commands/CodeEditCommand.ts` — stub

### S11 — Project & Toolbar Stubs

- [x] `src/project/ProjectManager.ts` — stub
- [x] `src/toolbar/Toolbar.tsx` — stub with mode tabs + export button
- [x] `src/console/Console.tsx` — stub

### S12 — Test File Stubs

Create a passing stub test for every serialization file and every store:

- [x] `src/serialization/visual-to-code.test.ts`
- [x] `src/serialization/code-to-visual.test.ts`
- [x] `src/serialization/graph-to-code.test.ts`
- [x] `src/serialization/code-to-graph.test.ts`
- [x] `src/serialization/export-stl.test.ts`
- [x] `src/stores/source-store.test.ts`
- [x] `src/stores/history-store.test.ts`
- [x] `src/workers/openscad-worker-client.test.ts`
- [x] `tests/e2e/visual-editor.spec.ts` — Playwright stub
- [x] `tests/e2e/node-editor.spec.ts` — Playwright stub
- [x] `tests/e2e/code-editor.spec.ts` — Playwright stub

**Scaffold pass complete when:**

- `pnpm install` succeeds
- `pnpm dev` serves the app (mode switcher visible, three placeholder panes)
- `pnpm typecheck` passes with zero errors
- `pnpm test` passes (all stubs return trivially true assertions)
- `pnpm lint` passes

---

## Phase 1 — Shared Infrastructure

### Task 1.1 — Zustand Stores

Implement all stores with correct types and behaviour.

**Stores to implement:**

`source-store.ts`:

```typescript
{ source: string, syncOrigin: 'code'|'visual'|'graph'|null, setSource(src, origin) }
```

`ui-store.ts`:

```typescript
{
  activeMode: (EditorMode, viewportMode, leftPaneWidth, consoleOpen, theme);
}
```

`history-store.ts`:

```typescript
{ execute(cmd), undo(), redo(), canUndo, canRedo, history: Command[] }
```

`scene-store.ts` and `graph-store.ts`: hold derived UI state, reset when
source changes from an external origin.

**Tests to write / fill in:**

- `source-store.test.ts`: setSource updates source; syncOrigin is set correctly
- `history-store.test.ts`: execute/undo/redo; maxSize eviction; canUndo/canRedo flags

**Acceptance Criteria:**

- [x] All stores fully typed, no `any`
- [x] `useSourceStore().setSource('cube(10);', 'visual')` updates source and syncOrigin
- [x] Undo/redo works: execute 3 commands, undo 2, redo 1, state is correct
- [x] All store unit tests pass

---

### Task 1.2 — App Shell Layout

Implement the real layout: resizable split pane, mode tabs, toolbar, console.

**Files:** `App.tsx`, `Toolbar.tsx`, `Console.tsx`

Layout spec:

```
┌─────────────────────────────────────────────────────┐
│  [Visual] [Graph] [Code]          [Export ▾] [⚙]   │  ← Toolbar
├───────────────────────────┬─────────────────────────┤
│                           │                         │
│   Active Editor (left)    │   3D Viewport (right)   │
│                           │                         │
├───────────────────────────┴─────────────────────────┤
│  ▼ Console                                    [×]   │  ← collapsible
└─────────────────────────────────────────────────────┘
```

- Left/right split: draggable divider, min 20% / max 80%
- Console: collapsible, min-height 120px when open
- Active mode tab highlighted; switching mounts different editor component
- `ui-store` persists `activeMode`, `leftPaneWidth`, `consoleOpen`

**Acceptance Criteria:**

- [x] All three modes render their placeholder components
- [x] Dragging the divider resizes panes; persists on reload
- [x] Console collapses/expands with animation
- [x] Toolbar Export button shows a dropdown (STL / OBJ / .scad) — non-functional yet

---

### Task 1.3 — OpenSCAD WASM Worker

Implement the render + parse worker pipeline.

See `IMPLEMENTATION_NOTES.md §1, §2, §3` for WASM/Worker setup details.

If the WASM binary doesn't exist yet, implement a **stub worker** that:

- Returns a hardcoded unit cube mesh for any `render` request
- Returns a minimal AST for any `parse` request
- Logs a clear `[STUB]` console message so it's obvious

The stub must have the exact same message protocol as the real worker so
swapping in the real WASM requires zero changes to consumer code.

**Tests to fill in (`openscad-worker-client.test.ts`):**

- Mock the worker; verify client sends correct message format
- Verify client resolves the promise on `render-result`
- Verify client rejects the promise on `error`
- Verify concurrent requests are matched by `id`

**Acceptance Criteria:**

- [x] Worker loads without errors in the browser
- [x] `client.render('cube(10);')` resolves with `{ vertices, faces, log }`
- [x] `client.render('this is invalid (((')` resolves with an error result (not a rejection/crash)
- [x] Multiple concurrent render requests each resolve correctly
- [x] Worker runs off the main thread (verify in DevTools Performance tab)
- [x] All worker client unit tests pass

---

### Task 1.4 — Three.js Viewport

Implement the shared 3D viewport.

See `IMPLEMENTATION_NOTES.md §11` for Three.js memory management.

**Requirements:**

- Perspective camera, orbit/pan/zoom (use `three/examples/jsm/controls/OrbitControls`)
- Accepts `mesh: Mesh | null` and `error: string | null` as props
- Grid helper on XY plane; axis helper in bottom-left corner
- Solid mode (default) and wireframe toggle (button in viewport corner)
- "Waiting for geometry…" placeholder when `mesh` is null
- Red error banner overlay when `error` is non-null
- Disposes Three.js resources on unmount and on mesh change
- Subscribes to WASM worker renders triggered by `source-store` changes

**Acceptance Criteria:**

- [x] Renders the stub cube from Task 1.3 correctly
- [x] Orbit, pan, zoom all work with mouse
- [x] Wireframe toggle works
- [x] No geometry leak: add 10 objects, check Three.js memory in DevTools
- [x] Error banner appears when WASM returns an error
- [x] Resizes correctly when browser window is resized

---

## Phase 2 — Visual Editor

### Task 2.1 — Serialization: Visual ↔ Code

See `IMPLEMENTATION_NOTES.md §7` for sync loop prevention.

**`visual-to-code.ts`** — implement for all primitive types + booleans + transforms.
Output must be idiomatic, human-readable OpenSCAD.

**`code-to-visual.ts`** — best-effort. Use WASM parse result AST where possible.
Unknown constructs → `{ type: 'code-block', params: { source } }`.

**Tests to fill in (`visual-to-code.test.ts`, `code-to-visual.test.ts`):**

```typescript
// visual-to-code tests
it('serializes a sphere', ...)
it('serializes a cube with transforms', ...)
it('serializes a nested difference()', ...)
it('serializes all 6 primitive types', ...)
it('produces valid OpenSCAD (no syntax errors via WASM)', ...)

// code-to-visual tests
it('parses sphere(r=10) into a sphere SceneObject', ...)
it('parses difference() into a boolean group', ...)
it('unknown constructs become code-block objects', ...)
it('never throws on invalid source', ...)

// round-trip test
it('round-trips: codeToVisual(visualToCode(scene)) ≅ scene', ...)
```

**Acceptance Criteria:**

- [x] All unit tests pass
- [x] Round-trip test passes for all 6 primitive types
- [x] Round-trip test passes for nested booleans (difference inside union)
- [x] Invalid/empty source returns empty array, no throw

---

### Task 2.2 — Primitive Library + Scene Add

Implement the sidebar and the add-object flow.

**Files:** `PrimitiveLibrary.tsx`, `AddObjectCommand.ts`, `scene-store.ts`

- Clicking a primitive dispatches `AddObjectCommand`
- Command adds to `scene-store`, then calls `visualToCode` and `setSource`
- Default positions: place at `(0, 0, 0)` with sensible default params

**Acceptance Criteria:**

- [x] Clicking Box adds a box; code view updates to `cube([20,20,20])`
- [x] All 6 primitives add correctly
- [x] Undo removes the added object

---

### Task 2.3 — Selection, Properties Panel & Transform Gizmo

**Files:** `SelectionManager.ts`, `PropertiesPanel.tsx`, `TransformGizmo.tsx`

See `IMPLEMENTATION_NOTES.md` — use Three.js `TransformControls`.

**Acceptance Criteria:**

- [x] Click selects; Shift+click multi-selects; click empty deselects
- [x] Bounding box renders on selected object
- [x] Editing position/rotation/scale in panel dispatches `TransformCommand`
- [x] Transform gizmo drag updates panel values in real time
- [x] `G` / `R` / `S` hotkeys switch gizmo mode
- [x] Changes propagate to code editor (source updates, viewport re-renders)
- [x] Undo/redo works for transform changes

---

### Task 2.4 — Snap & Workplane

**Files:** `Workplane.tsx`, `GridSettings` in `ui-store`

**Acceptance Criteria:**

- [x] Objects snap to configured grid increment on move
- [x] Snap increment selector in toolbar works
- [x] Holding Shift disables snap temporarily
- [x] Grid visually matches snap increment

---

### Task 2.5 — Boolean Operations

**Files:** `BooleanGroupCommand.ts`, boolean toolbar buttons

**Acceptance Criteria:**

- [x] Select 2 objects → Union → renders `union()` in code
- [x] Select 2 objects → Subtract → renders `difference()`
- [x] Manifold CSG worker previews the boolean in the viewport
- [x] Hole shortcut marks object red and auto-subtracts from parent
- [x] Undo reverses the grouping

---

## Phase 3 — Node Graph Editor

### Task 3.1 — Serialization: Graph ↔ Code

See `IMPLEMENTATION_NOTES.md §8` for the best-effort AST → graph approach.

**Tests to fill in (`graph-to-code.test.ts`, `code-to-graph.test.ts`):**

```typescript
// graph-to-code
it('generates sphere(r=10) from a sphere node with r=10', ...)
it('generates difference() from a boolean node with two geometry inputs', ...)
it('exposes unconnected number inputs as module parameters', ...)
it('handles deeply nested graphs', ...)

// code-to-graph
it('parses sphere(r=10) into a sphere node', ...)
it('unknown code becomes a CodeBlock node', ...)
it('never throws on invalid source', ...)

// round-trip
it('round-trips primitive + boolean + transform graph', ...)
```

**Acceptance Criteria:**

- [x] All unit tests pass
- [x] Round-trip for primitive + boolean + transform nodes
- [x] Unconnected number ports → module parameters in generated code
- [x] Unknown OpenSCAD → CodeBlock node, not a crash

---

### Task 3.2 — React Flow Canvas

Implement the node canvas with typed port validation.

See `IMPLEMENTATION_NOTES.md §4` for typed port connection enforcement.

**Node components to implement:**
Each node shows: title bar (coloured by category), input port handles (left),
output port handles (right), inline value editors for unconnected inputs.

Port colours:

- Geometry `#4A90D9`, Number `#7ED321`, Vector `#9B59B6`, String `#F39C12`, Boolean `#E74C3C`

**Acceptance Criteria:**

- [x] Canvas renders nodes draggably with minimap
- [x] All node types from S5 render with correct ports
- [x] Mismatched port connection shows red indicator, does not connect
- [x] Node positions saved to `graph-store` and persist on mode switch
- [x] Connecting two sphere outputs to a union node generates correct code

---

### Task 3.3 — Node Palette, Search & Auto-Layout ✅

**Files:** `NodePalette.tsx`, `layout.ts`

**Acceptance Criteria:**

- [x] Spacebar / right-click opens searchable palette
- [x] Typing filters by name and category
- [x] Enter or click adds node at cursor position
- [x] Auto-layout button produces readable left-to-right DAG
- [x] Auto-layout undo works

---

## Phase 4 — Code Editor ✅

### Task 4.1 — Monaco + OpenSCAD Syntax ✅

See `IMPLEMENTATION_NOTES.md §5, §6` for Monaco Vite setup and language registration.

**Acceptance Criteria:**

- [x] Keywords (`module`, `for`, `if`) highlighted in blue
- [x] Built-ins (`cube`, `sphere`, `union`) highlighted in teal
- [x] Comments, strings, numbers highlighted correctly
- [x] Typing updates source store with `syncOrigin: 'code'`
- [x] WASM render errors appear as red Monaco markers (squiggles)
- [x] Debounce: viewport updates 500ms after last keystroke

---

### Task 4.2 — LSP Completions & Hover ✅

**File:** `lsp-client.ts`

Minimum viable: completions + hover for all built-in OpenSCAD functions.
Implement as a Monaco completion/hover provider (no full LSP needed for Phase 4).

**Built-in reference data** to include (at minimum):
`cube`, `sphere`, `cylinder`, `cone`, `polyhedron`, `union`, `difference`,
`intersection`, `translate`, `rotate`, `scale`, `mirror`, `color`,
`linear_extrude`, `rotate_extrude`, `hull`, `minkowski`, `import`, `text`,
`echo`, `assert`, `for`, `let`, `each`, `$fn`, `$fs`, `$fa`

**Acceptance Criteria:**

- [x] Typing `sph` in the editor suggests `sphere` with signature
- [x] Hovering `cube` shows: signature, parameter descriptions
- [x] Completions trigger on `.`, `(`, and after identifiers

---

## Phase 5 — Export & Projects ✅

### Task 5.1 — STL + OBJ Export ✅

See `IMPLEMENTATION_NOTES.md §9, §10`.

**Tests (`export-stl.test.ts`):**

```typescript
it('produces a valid 84 + n*50 byte binary STL', ...)
it('triangle count in header matches actual triangles', ...)
it('normals are non-zero', ...)
```

**Acceptance Criteria:**

- [x] Unit tests pass
- [x] Exported STL opens in PrusaSlicer without errors
- [x] Exported OBJ opens in Blender without errors
- [x] Works in both Chrome and Firefox (fallback download for Firefox)

---

### Task 5.2 — Project Open/Save ✅

**File:** `ProjectManager.ts`

Reads/writes `main.scad` + `graph.json` via File System Access API.

**Acceptance Criteria:**

- [x] "Open project folder" reads `main.scad`, populates all three editor modes
- [x] "Save" writes current source to `main.scad`
- [x] "Save" writes graph layout to `graph.json`
- [x] Round-trip: open → edit → save → reopen = same state
- [x] Works with existing OpenSCAD project folders (no `graph.json` required)

---

### Task 5.3 — UI Polish ✅

**Acceptance Criteria:**

- [x] Dark/light theme toggle (persisted to localStorage)
- [x] Keyboard shortcuts panel (`?` button / key)
- [x] Delete primitive (Delete/Backspace key + × button in scene list)
- [x] Object rename (double-click label in scene list → inline input)
- [x] Console improvements: render time display, log line classification (ECHO/WARNING/ERROR), clear button

---

### Task 5.4 — Real WASM Renderer ✅

**Acceptance Criteria:**

- [x] OpenSCAD WASM worker renders real geometry (not stub cube)
- [x] Render errors show in console without clearing last good geometry
- [x] Render time shown in console header
- [x] Monaco worker configured (no main-thread fallback warning)
- [x] File System Access API feature-detected (Chrome/Edge only; graceful error in Firefox/Safari)

---

## E2E Tests (fill in throughout)

Fill in Playwright stubs as features land. Each spec should test the
**user-visible behaviour**, not implementation details:

**`visual-editor.spec.ts`**

```typescript
test('add a sphere, see it in the viewport and code editor', ...)
test('subtract one shape from another, code shows difference()', ...)
test('undo removes last added shape', ...)
```

**`node-editor.spec.ts`**

```typescript
test('add a sphere node, connect to output, viewport renders sphere', ...)
test('connect a number node to sphere radius, change value, viewport updates', ...)
```

**`code-editor.spec.ts`**

```typescript
test('type cube(20); and see a cube in the viewport', ...)
test('syntax error shows red underline', ...)
test('autocomplete suggests sphere when typing sph', ...)
```

---

## Phase 6 — Visual Editor Expansion (IN PROGRESS)

### Task 6.1 — New Primitives ✅

**Files:** `apps/web/src/visual-editor/PrimitiveLibrary.tsx`, `apps/web/src/viewport/ThreeViewport.tsx`, `packages/ui/src/types.ts`

Add 10 new shape types to the visual editor sidebar and viewport renderer:

| Shape       | OpenSCAD mapping                                 |
| ----------- | ------------------------------------------------ |
| Pyramid     | `linear_extrude(h) polygon(...)`                 |
| Wedge       | `linear_extrude(h) polygon(...)`                 |
| Tube        | `difference() { cylinder(...); cylinder(...); }` |
| Rounded Box | `minkowski() { cube(...); sphere(r); }`          |
| Roof        | triangular prism via `polyhedron`                |
| Round Roof  | `rotate_extrude` arc                             |
| Half Sphere | `intersection() { sphere(r); cube([2r,2r,r]); }` |
| Ring        | `rotate_extrude(360) translate([R,0]) circle(r)` |
| Polygon     | `linear_extrude(h) polygon(points)`              |
| Icosahedron | `polyhedron(points, faces)`                      |

**Acceptance Criteria:**

- [x] All 10 shapes appear in the sidebar under appropriate categories
- [x] Each shape renders correctly in the Three.js viewport
- [x] Each shape generates valid OpenSCAD code via `visual-to-code.ts`
- [x] `pnpm typecheck && pnpm test` pass

---

### Task 6.2 — Drag & Drop from Sidebar ✅

**Files:** `PrimitiveLibrary.tsx`, `ThreeViewport.tsx`, `placement.ts`, `object-geometry.ts`

**Acceptance Criteria:**

- [x] Drag a shape from the sidebar into the 3D viewport to place it
- [x] Ghost preview follows the picked workplane or object face
- [x] Drop honors grid snapping and Shift bypass
- [x] Geometry rests on the picked surface using preview bounds; a centered 20-unit
      box rests on the workplane with origin z=10, while a non-centered cylinder has
      origin z=0. Curved/boolean bounds remain approximate.

---

### Task 6.3 — TinkerCAD Tools ✅

**Files:** `VisualEditor.tsx`, new command files

| Tool          | Description                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------- |
| Duplicate     | Copy selected object(s); place at +10,+10 offset; retain IDs through redo                    |
| Mirror        | Create copies reflected across world-origin X, Y, or Z planes                                |
| Color Picker  | Set per-object colour (stored in `SceneObject.color`)                                        |
| Group/Ungroup | Nest selected objects under a `union()` parent / flatten                                     |
| Align         | Align preview bounds along X/Y/Z edges or centers; even-spacing distribution remains planned |
| Ruler         | Pick two surface/workplane points; show markers, coordinates and distance                    |

**Acceptance Criteria:**

- [x] All 6 tools accessible from toolbar or right-click context menu
- [x] All mutating tools go through Command system (undo/redo works)
- [x] `pnpm typecheck && pnpm test` pass

### Task 7

- [ ] Wireframe view not working;
- [ ] When using hole, union, etc, 3d not rendering changes;
- [ ] When opening a file the error pops up: Open failed: File System Access API is not supported in this browser. Use Chrome or Edge. This should work in every browser.
- [ ] When saving a file the error pops up: Open failed: File System Access API is not supported in this browser. Use Chrome or Edge. This should work in every browser.
- [ ] When pasting the file inside model/model.scad in code tab visualization is not correct and there no customization panel with options

---

## Phase 7 — PWA & Distribution

### Task 7.1 — PWA Support

**Files:** `apps/web/public/manifest.json`, `apps/web/src/sw.ts`, `vite.config.ts`

**Acceptance Criteria:**

- [ ] `manifest.json` with name, icons, display: standalone
- [ ] Service worker caches app shell for offline use
- [ ] Lighthouse PWA score ≥ 90
- [ ] "Install" prompt appears in Chrome
- [ ] `pnpm build` produces valid PWA (Lighthouse CI passes)

---

## General Rules for Claude Code

1. **Scaffold first, implement after.** Never skip ahead to Phase 2 before
   Phase 1 tasks are marked complete.
2. **`pnpm typecheck` must pass at every commit.** Zero TypeScript errors always.
3. **`pnpm test` must pass at every commit.** Failing tests are not allowed to
   accumulate.
4. **No `any` types** — use `unknown` + narrowing, or define a proper interface.
5. **All WASM/CPU work in Web Workers** — never on the main thread.
6. **All state mutations via Commands** — never mutate Zustand stores directly.
7. **All serialization in `src/serialization/`** — no ad-hoc OpenSCAD string
   building in components.
8. **Three.js viewport owns no model state** — it only renders what it's given.
9. **Sync origin discipline** — always pass `syncOrigin` when calling
   `setSource`. See `IMPLEMENTATION_NOTES.md §7`.
10. **Commit after each completed task** with a Conventional Commit message.
