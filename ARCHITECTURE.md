# Architecture — OpenSCAD Studio

This document describes the checked-in implementation of the Scadforge repository,
whose application and packages are named OpenSCAD Studio. Planned work is tracked in
[TODO.md](TODO.md), [ROADMAP.md](ROADMAP.md), and [TASKS.md](TASKS.md).

## System overview

The application is a React 18 and TypeScript browser application built with Vite
and Tailwind CSS. It offers visual modelling, a React Flow node editor, a Monaco
code editor, and an AI assistant. Zustand stores coordinate the editors. Three.js
displays geometry, and a Web Worker runs the npm `openscad-wasm` renderer.

There is no application backend or account system. Project files use browser file
APIs. Optional AI requests go directly from the browser to Anthropic or OpenAI.

```mermaid
flowchart TD
  Visual[Visual editor] --> Commands[Commands and history]
  Code[Monaco editor] --> Commands
  AI[AI panel] --> Commands
  Commands --> Source[OpenSCAD source store]
  Graph[React Flow graph] --> Serializer[Graph serializer]
  Serializer --> Source
  Source --> Parser[TypeScript parser and converters]
  Parser --> Scene[Derived scene objects]
  Parser --> Graph
  Source --> Pipeline[Render pipeline]
  Pipeline --> Worker[OpenSCAD WASM worker]
  Worker --> Render[Mesh and render status store]
  Scene --> Viewport[Three.js viewport]
  Render --> Viewport
  AI <--> Provider[External AI provider]
```

The diagram shows logical flows. Graph reconstruction currently occurs on editor
initialization; it is not a continuous subscription equivalent to scene sync.
Some graph updates also bypass the command history. These are follow-up items,
not guarantees of complete synchronization or undo coverage.

## Repository boundaries

| Location                      | Responsibility                                                         |
| ----------------------------- | ---------------------------------------------------------------------- |
| `apps/web/src/App.tsx`        | Shell, active editors, shared viewport, top-level hooks                |
| `apps/web/src/visual-editor/` | Primitive library, properties, tools, selection and transforms         |
| `apps/web/src/node-editor/`   | React Flow canvas, definitions, node components, dagre layout          |
| `apps/web/src/code-editor/`   | Monaco language registration, completions, hover and diagnostics       |
| `apps/web/src/viewport/`      | Three.js scene, object previews, rendered mesh, camera and interaction |
| `apps/web/src/serialization/` | Parser, source/scene/graph conversions, mesh and file exports          |
| `apps/web/src/stores/`        | Canonical source, derived models, history, render and UI state         |
| `apps/web/src/commands/`      | Undoable model and layout changes                                      |
| `apps/web/src/hooks/`         | Render pipeline, scene synchronization and undo shortcuts              |
| `apps/web/src/workers/`       | Worker implementations and request/response clients                    |
| `apps/web/src/ai/`            | Provider streaming, settings, chat, generation and explanation UI      |
| `apps/web/src/project/`       | Local project directories and recent-project metadata                  |
| `packages/ui/`                | Shared types for models, commands, ports, meshes and worker messages   |
| `packages/wasm-openscad/`     | OpenSCAD worker API types; runtime implementation lives in the app     |
| `packages/wasm-csg/`          | CSG worker API types; runtime worker remains a stub                    |
| `packages/lsp/`               | Placeholder language-server entry point                                |
| `apps/web/tests/e2e/`         | Playwright browser tests                                               |

Workspace packages export TypeScript source directly. They are not independently
built services. `packages/ui` currently exports shared types rather than a library
of reusable React components.

## State and editing

The canonical model is the OpenSCAD source string in `source-store.ts`. Other
stores contain editor representations or transient application state:

| Store           | Contents                                                 |
| --------------- | -------------------------------------------------------- |
| `source-store`  | Source text and the origin of its latest update          |
| `scene-store`   | Visual objects, selection, workplane and grid settings   |
| `graph-store`   | Nodes, edges, graph viewport and subgraph data           |
| `history-store` | Past/future command stacks, capped at 200 past commands  |
| `render-store`  | Rendered mesh, errors, logs, timing and rendering status |
| `ui-store`      | Active editor, theme, panels and project display state   |
| `ai-store`      | AI panel/tab state, chat and generation state            |

`setSource` updates text and origin; it does not create an undo entry. Commands
implement `execute()` and `undo()` and run through `history-store.execute()`.
`CodeEditCommand` stores before/after source. Visual commands update scene data
and use `serialization/sync-source.ts` to regenerate the source.

Valid sync origins are `code`, `visual`, `graph`, `external`, and `null`.
Origin guards prevent an editor from rebuilding its own representation from the
source it just produced. AI-generated edits currently use `CodeEditCommand` with
origin `code`; there is no separate `ai` origin.

`useSceneSync` subscribes to source changes at the app level and refreshes the
scene unless the origin is `visual`. `NodeEditor` parses source when it mounts,
except when the source already belongs to the graph. Graph edits serialize through
`graph-to-code.ts`; layout and other editor metadata also live in graph state.

## Parsing and serialization

All editor conversion logic lives under `apps/web/src/serialization/`:

- `openscad-parser.ts` is a TypeScript recursive-descent parser. It is not the
  OpenSCAD WASM compiler's AST interface.
- `visual-to-code.ts` serializes scene objects, transformations, colors and boolean
  grouping; `code-to-visual.ts` reconstructs supported patterns from the parsed AST.
- `graph-to-code.ts` serializes graph nodes and connections; `code-to-graph.ts`
  creates supported nodes and code-block representations.
- `export-stl.ts` and `export-obj.ts` serialize mesh data. `save-file.ts` handles
  saving exported output.

Conversion back into editable objects or nodes is best-effort. The parser and
converters cover a subset of OpenSCAD; unsupported constructs may not appear in
the visual scene. The full source remains available to the renderer, but an edit
that regenerates source from a partial representation can lose information.
Round-trip fidelity for arbitrary OpenSCAD programs is not guaranteed.

## Rendering and viewport

`useRenderPipeline` creates the OpenSCAD worker, renders initial source, and
subscribes to source changes. Visual updates are scheduled with no debounce;
other origins wait 500 ms. Empty source clears the mesh. Before rendering, the
hook strips `color()` calls with a regex to work around the renderer's color
handling; the source store retains the original text.

`workers/openscad-worker.ts` lazily initializes `openscad-wasm`, calls
`renderToStl()`, parses ASCII STL into `Float32Array` vertices and `Uint32Array`
indices, and transfers the buffers back to the main thread. Responses carry the
request ID and logs or errors. The worker retries once with a fresh WASM instance
on numeric exceptions and handles empty output separately. Its parse request uses
the same TypeScript parser as the editors.

The renderer module includes its WASM binary. The current path does not depend on
a custom Docker build or separate committed WASM assets. The root `build:wasm`
script refers to absent build scripts and is not a functioning build path.

`ThreeViewport` remains mounted across editor switches and has two geometry paths:

1. Per-object Three.js meshes reconstructed from scene data, with colors,
   selection, gizmos and interaction.
2. The worker-generated mesh, used in code and graph modes and for visual boolean
   groups. Ungrouped visual primitives retain colored object previews. The model
   is hidden while rendering, and an empty result never falls back to operands.

Boolean results use the same mesh data as STL/OBJ exports. Operand proxies remain
available for visual selection and transforms but are not drawn over the result.
The STL-based renderer does not preserve per-object colors in evaluated meshes.
Ungrouped primitive previews remain approximations; they are not export geometry.

`visual-editor/object-geometry.ts` supplies preview geometry, transforms and bounds
for the viewport, placement and alignment tools. Sidebar drag previews and ruler
measurements raycast displayed surfaces, with a workplane fallback. Their temporary
geometry stays outside model history. Drop, color, duplicate, mirror and align
edits use commands; copy commands preserve IDs across undo/redo. Alignment uses
preview bounds, which can be conservative for boolean results, and is unavailable
for text or unsupported code blocks.

The separate `csg-worker.ts` is a placeholder that copies the first input mesh for
any boolean request. Manifold acceleration is not implemented. Actual OpenSCAD
boolean evaluation occurs through the OpenSCAD renderer.

## Code editor and language support

Monaco uses `openscad-language.ts` for language/tokenizer setup and
`lsp-client.ts` for built-in completion snippets and hover documentation. Render
errors feed editor diagnostics. Despite its filename, the current client is not
connected to a full language server. `packages/lsp/src/index.ts` exports a
`startLSP()` function that throws an unimplemented error.

## AI integration and data flow

The AI panel provides chat, generation and error explanation components.
`ai-client.ts` selects a provider, makes a streaming `fetch` request, parses SSE
data, and supports cancellation through `AbortSignal`. HTTP errors currently
surface through a generic provider error callback.

Provider selection and API keys are stored in browser localStorage by
`api-key-store.ts`. Requests transmit the chosen key to its provider for
authentication, along with prompts and any included source or error context.
There is no application-owned proxy or server-side key store.

Applying generated code or a fix uses `CodeEditCommand`, making the source
replacement undoable and triggering the normal parsing and render pipeline.
AI components exist in source; their presence does not establish live-provider
compatibility or end-to-end coverage. Automated tests should mock provider traffic.

## Persistence and export

The `projectManager` singleton uses `showDirectoryPicker` and the File System
Access API. A project directory contains:

```text
project/
  main.scad    # canonical source
  graph.json   # graph data and editor layout
```

The current directory handle is held in memory. Up to five recent project names
and timestamps are stored in localStorage; these are not persisted directory
handles. Opening a project loads source and optional graph data and resets scene
and history state. New Project clears the model and directory association.
Directory workflows require browser API support, checked by `isSupported()`.

Exports include binary STL, Wavefront OBJ and OpenSCAD source. Browser downloads
and file APIs are the persistence boundary; there is no implemented cloud storage,
OPFS project store, service worker or offline installation flow.

## Validation and development

Use Node.js 24 (see `.nvmrc`) and pnpm 9.15.9 (see `packageManager`). Root scripts delegate to the workspace packages:
`pnpm dev`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, and
`pnpm test:e2e`. Run `pnpm check` for the complete required gate, also executed by
`.github/workflows/check.yml` on pushes and pull requests. See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidance.

Vitest runs colocated `src/**/*.test.ts` and `*.test.tsx` files in jsdom, with
worker mocks from `test-setup.ts`. Playwright tests live in
`apps/web/tests/e2e/`, launch or reuse Vite at localhost:5173, and define Chromium
and Firefox projects. Unit coverage includes serializers, source/history stores,
worker-client behavior, STL export and project management; mocked workers do not
prove that the actual WASM runtime works in a browser.

Keep implementation gaps separate from future product plans. The highest-value
follow-ups are tracked in [TODO.md](TODO.md), including geometry fidelity,
synchronization/history coverage, worker reliability and documentation drift.
