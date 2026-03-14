# CLAUDE.md — AI Assistant Guide for OpenSCAD Studio

This file gives Claude (and other AI assistants) context about this project so
contributions are consistent, well-reasoned, and aligned with the architecture.

---

## Project Summary

**OpenSCAD Studio** is a browser-based, open-source 3D modelling tool with
**three integrated editing modes** that stay in sync, plus an **AI Assistant**
panel for text-to-3D generation, chat, and error explanation:

| Mode | Inspiration | User type |
|---|---|---|
| **Visual Editor** | TinkerCAD | Beginners, quick shapes |
| **Node Graph** | OpenSCAD Graph Editor / Blender Nodes | Parametric / procedural |
| **Code Editor** | Monaco + LSP | Power users, full OpenSCAD |
| **AI Assistant** | GitHub Copilot / ChatGPT | All users |

The canonical shared state is an **OpenSCAD source string**. All three editors
and the AI assistant read from and write to that string. No backend, no
accounts. Runs entirely in the browser.

---

## Tech Stack

| Layer | Technology |
|---|---|
| UI | React 18 + Tailwind CSS |
| Node graph canvas | React Flow |
| 3D viewport | Three.js |
| Code editor | Monaco Editor |
| CSG booleans | Manifold (WASM) |
| OpenSCAD render/parse | openscad-wasm npm package |
| Graph layout | dagre.js |
| State | Zustand |
| Build | Vite |
| Tests | Vitest (unit), Playwright (e2e) |
| Language | TypeScript strict |
| Packages | pnpm workspaces monorepo |
| AI providers | Anthropic Claude API, OpenAI API |

---

## Repository Layout

```
openscad-studio/
├── apps/
│   └── web/
│       └── src/
│           ├── visual-editor/     # TinkerCAD drag & drop
│           ├── node-editor/       # React Flow node graph
│           ├── code-editor/       # Monaco + LSP client
│           ├── viewport/          # Shared Three.js 3D view
│           ├── ai/                # AI assistant panel
│           ├── stores/            # Zustand stores
│           └── serialization/     # All mode↔mode conversion logic
├── packages/
│   ├── wasm-csg/              # Manifold WASM + CSG Worker
│   ├── wasm-openscad/         # OpenSCAD WASM + render/parse Worker
│   ├── lsp/                   # OpenSCAD language server
│   └── ui/                    # Shared React components
└── [root docs]
```

---

## Critical Conventions

### The Golden Rule: OpenSCAD Source is Canonical
The source string in `stores/source-store.ts` is the single source of truth.
All three editors AND the AI assistant write to it, and all three read from it.
Never let a mode hold private model state that isn't reflected in the source string.

### Zustand Stores

| Store | Owns |
|---|---|
| `source-store.ts` | The OpenSCAD source string — the canonical model |
| `scene-store.ts` | Visual editor object tree (derived from source) |
| `graph-store.ts` | Node graph layout & UI positions (derived + persisted) |
| `history-store.ts` | Undo/redo command stack |
| `ui-store.ts` | UI state: theme, pane sizes, active mode, project name |
| `ai-store.ts` | AI panel state: open/closed, active tab, chat history, generating flag |

**Never mutate stores directly.** Always dispatch a `Command` object so
undo/redo works. This applies to AI-generated changes too — AI applies
code via `setSource(code, 'ai')` which is tracked in history.

### syncOrigin for AI
When the AI writes to source-store, use `'ai'` as the syncOrigin:
```typescript
setSource(generatedCode, 'ai')
```
All three editors treat `'ai'` as an external update and re-parse accordingly
(same as `'external'`). This prevents infinite loops.

### AI API calls
- All AI API calls are made **directly from the browser** — no proxy, no backend.
- Claude API requires the `anthropic-dangerous-direct-browser-access: true` header.
- API keys are stored in localStorage only, never logged or sent anywhere else.
- Always handle 401 (re-prompt for key) and 429 (rate limit message) explicitly.
- Use SSE streaming for all completions — never poll for results.

### WASM Workers
- All CSG (Manifold) and OpenSCAD rendering happens in **Web Workers**.
- Never block the main thread with geometry computation.
- Worker APIs are narrow and typed.
- Transfer geometry as `Transferable` (`Float32Array`, `Uint32Array`).

### Node Graph (React Flow)
- Each node type lives in `apps/web/src/node-editor/nodes/` as its own React component.
- Typed ports: geometry (blue), number (green), string (orange), vector (purple).
- Graph → OpenSCAD code generation is in `serialization/graph-to-code.ts`.
- Code → Graph parsing is in `serialization/code-to-graph.ts` (best-effort).

### Serialization
All mode↔mode conversion lives **only** in `apps/web/src/serialization/`:

| File | Does |
|---|---|
| `visual-to-code.ts` | Visual object tree → OpenSCAD source |
| `code-to-visual.ts` | OpenSCAD AST → visual object tree (best-effort) |
| `graph-to-code.ts` | React Flow graph → OpenSCAD source |
| `code-to-graph.ts` | OpenSCAD AST → React Flow graph (best-effort) |
| `export-stl.ts` | Mesh → binary STL ArrayBuffer |
| `export-obj.ts` | Mesh → Wavefront OBJ string |

Do not add conversion logic anywhere else.

### AI Panel
All AI logic lives in `apps/web/src/ai/`:

| File | Does |
|---|---|
| `api-key-store.ts` | localStorage persistence for provider + API key |
| `ai-client.ts` | Unified streaming client for Claude + OpenAI |
| `AIPanel.tsx` | Outer panel shell with three tabs |
| `ChatTab.tsx` | Conversational assistant with source context |
| `GenerateTab.tsx` | Text-to-3D + node graph builder |
| `ExplainTab.tsx` | Error explainer + proactive suggestions |
| `AISettingsModal.tsx` | API key entry + provider selector |

### Three.js Viewport
- The `ThreeViewport` component is a passive consumer of geometry from the WASM workers.
- It holds no canonical model state.
- Always mounted — never unmounts on tab switch.

---

## Common Commands

```bash
pnpm install          # install all dependencies
pnpm dev              # dev server at localhost:5173
pnpm build            # production build
pnpm test             # unit tests (Vitest)
pnpm test:e2e         # e2e tests (Playwright)
pnpm typecheck        # TypeScript check (no emit)
pnpm lint             # ESLint
pnpm format           # Prettier
```

---

## Testing with Playwright

After implementing any new feature or fixing a bug, **always run the Playwright e2e tests** to verify nothing is broken:

```bash
pnpm test:e2e
```

### Guidelines

- E2e tests live in `apps/web/e2e/`.
- Each major UI feature should have a corresponding Playwright test file (e.g. `visual-editor.spec.ts`, `ai-panel.spec.ts`).
- Use `page.locator()` with `data-testid` attributes — add `data-testid` to new components as needed.
- Never rely on CSS class names or implementation-detail selectors in tests.
- Tests must pass against `pnpm dev` (localhost:5173) and `pnpm build` output.
- Use `expect(locator).toBeVisible()` / `toHaveText()` / `toHaveValue()` for assertions — avoid `waitForTimeout`.
- For WASM-heavy flows (render, CSG), use `waitForSelector` or `waitForFunction` to await async results rather than fixed delays.
- When adding a new Playwright test, run it in headed mode first to verify visually: `pnpm exec playwright test --headed`.

---

## What to Read Before Editing

| Area | Read first |
|---|---|
| Full system design | `ARCHITECTURE.md` |
| Source canonical state | `apps/web/src/stores/source-store.ts` |
| Command/undo system | `apps/web/src/commands/` |
| Node type definitions | `apps/web/src/node-editor/nodes/` |
| Serialization bridge | `apps/web/src/serialization/` |
| AI client & streaming | `apps/web/src/ai/ai-client.ts` |
| AI state | `apps/web/src/stores/ai-store.ts` |
| Tricky gotchas | `IMPLEMENTATION_NOTES.md` (especially §13 for AI) |

---

## Out of Scope

- User accounts / cloud storage (OPFS + local files only)
- Mobile / touch support
- Plugin / extension marketplace
- Multiplayer / collaboration
- Non-browser targets (no Electron, no native)
- Full round-trip fidelity for complex OpenSCAD programs in visual/graph mode
  (complex programs render but may not fully decompose — that's by design)
- Hosting or proxying AI API keys (user brings their own key)

---
## Project Versioning

The project version is defined in `package.json` (root and `apps/web/package.json`).

Update the version number when committing new features or corrections:

- **Major** (`X.0.0`): Breaking changes, large architectural overhauls, or significant rewrites.
- **Minor** (`X.Y.0`): New features, new modules, or notable enhancements.
- **Patch** (`X.X.Z`): Bug fixes, small corrections, styling tweaks, and minor adjustments.


## Changelog

**Always update `CHANGELOG.md`** (root of repo) when making user-visible changes.

Format:

```
## [X.Y.Z] - YYYY-MM-DD

- feat: description (apps/web/src/path/to/File.tsx)
- fix: description (apps/web/src/path/to/File.tsx)
- refactor: description (apps/web/src/path/to/File.tsx)
```

Rules:
- One entry per logical change, with the affected file path in parentheses.
- Use the same conventional commit prefixes as commits: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`.
- Minor version bump for new features; patch bump for fixes and small tweaks.
- Add new versions at the **top** of the file (newest first).


## Commit Conventions

[Conventional Commits](https://www.conventionalcommits.org/):
`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`

- Commits: imperative, concise subject (≤72 chars). Example: "woocommerce: fix price display in loop".
- Group related changes; always update `CHANGELOG.md` for user-visible updates.
- PRs: include description, linked issues, screenshots for UI changes, reproduction steps, and rollout notes.


## References

- OpenSCAD docs: https://openscad.org/documentation.html
- OpenSCAD Graph Editor (inspiration): https://github.com/derkork/openscad-graph-editor
- React Flow docs: https://reactflow.dev/docs/
- Manifold (CSG): https://github.com/elalish/manifold
- Monaco Editor: https://microsoft.github.io/monaco-editor/
- Three.js: https://threejs.org/docs/
- Anthropic API docs: https://docs.anthropic.com/
- OpenAI API docs: https://platform.openai.com/docs/