# Contributing to OpenSCAD Studio

Thanks for your interest! This guide covers everything you need to get started.

---

## Code of Conduct

Be respectful and constructive. We follow the
[Contributor Covenant](https://www.contributor-covenant.org/).

---

## How to Contribute

### Reporting Bugs

1. Search [existing issues](../../issues) first.
2. Use the **Bug Report** template.
3. Include: browser, OS, which editor mode (visual / graph / code), steps to
   reproduce, and any `.scad` file that triggers the bug.

### Suggesting Features

Use the **Feature Request** template. Describe the use case, not just the
implementation.

### Submitting Code

1. Fork and create a branch:
   ```bash
   git checkout -b feat/sphere-node
   ```
2. Follow conventions in [`CLAUDE.md`](CLAUDE.md).
3. Add tests for new logic.
4. Run checks:
   ```bash
   pnpm lint && pnpm test
   ```
5. Commit with [Conventional Commits](https://www.conventionalcommits.org/):
   ```
   feat(node-graph): add sphere primitive node
   fix(visual): correct snap grid offset on workplane move
   docs: update node type port colour guide
   ```
6. Open a PR against `main` with a linked issue.

---

## Development Setup

```bash
pnpm install
pnpm dev          # → http://localhost:5173
pnpm test         # unit tests
pnpm test:e2e     # Playwright e2e
pnpm typecheck
```

The pre-built WASM binaries are committed. You only need Docker if you're
modifying the WASM builds — see [`docs/wasm-build.md`](docs/wasm-build.md).

---

## Package & Directory Responsibilities

| Directory | Owns |
|---|---|
| `apps/web/src/visual-editor/` | TinkerCAD-style viewport, gizmos, drag & drop, snap |
| `apps/web/src/node-editor/` | React Flow canvas, node components, port wiring |
| `apps/web/src/code-editor/` | Monaco setup, LSP client |
| `apps/web/src/viewport/` | Shared Three.js 3D viewport (read-only geometry consumer) |
| `apps/web/src/serialization/` | ALL mode↔mode conversion (no conversion logic elsewhere) |
| `apps/web/src/stores/` | Zustand state — never mutate directly, use commands |
| `apps/web/src/commands/` | Undo/redo command objects |
| `packages/wasm-csg/` | Manifold WASM build, CSG Web Worker |
| `packages/wasm-openscad/` | OpenSCAD WASM build, render/parse Web Worker |
| `packages/lsp/` | OpenSCAD language server |
| `packages/ui/` | Shared React components |

---

## Adding a New Node Type

1. Create a component in `apps/web/src/node-editor/nodes/MyNode.tsx`.
2. Register it in `apps/web/src/node-editor/nodeTypes.ts`.
3. Add code generation for it in `serialization/graph-to-code.ts`.
4. Add best-effort parsing for it in `serialization/code-to-graph.ts`.
5. Add unit tests in `*.test.ts` alongside the serialization files.
6. Add it to the node palette in `NodePalette.tsx`.

---

## Adding a New Visual Primitive

1. Add the type to the `SceneObject` union in `stores/scene-store.ts`.
2. Add serialization in `serialization/visual-to-code.ts`.
3. Add parsing in `serialization/code-to-visual.ts`.
4. Add the Three.js geometry in `visual-editor/primitives/`.
5. Add it to the sidebar in `visual-editor/PrimitiveLibrary.tsx`.
6. Add the corresponding node type (see above).

---

## Testing Guidelines

- Unit tests live alongside source as `*.test.ts`.
- E2E tests live in `tests/e2e/` using Playwright.
- Prioritize testing serialization logic — it's the most critical and easiest
  to unit test.

---

## PR Guidelines

- One concern per PR.
- Link every PR to an issue (`Closes #123`).
- One reviewer approval required.
- Squash merge into `main`.
