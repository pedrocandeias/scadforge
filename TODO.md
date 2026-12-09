# TODO

Follow-up work and completed checkpoints based on the checked-in implementation.
The full local gate passed on 2026-12-09: 260 unit/component tests, 30 browser
tests across Chromium and Firefox, type checking, lint, and the production build.
See [ARCHITECTURE.md](ARCHITECTURE.md) for current behavior,
[ROADMAP.md](ROADMAP.md) for product direction, and [TASKS.md](TASKS.md) for the
original build plan. Reconcile those checklists with code before starting work;
several visual tools and AI components already exist.

## Correctness and reliability

- [x] Use evaluated geometry for visual boolean groups and code/graph modes.
      Verify union, difference and intersection presentation against export data;
      cover empty results, editor switches and analytical STL volumes in regression
      tests. Ungrouped visual primitives still use approximate colored previews.
- [x] Prevent out-of-range OpenSCAD diagnostic lines from crashing Monaco; verify
      syntax-error reporting and recovery in both browsers.
- [ ] Protect unsupported OpenSCAD constructs during editor switches and edits.
      Add round-trip cases covering custom modules, loops, expressions, and mixed
      supported/unsupported source; retain code-block fallbacks where needed.
- [ ] Audit graph editing history. `NodeCanvas.tsx` writes graph/source changes
      directly in some paths; verify add, connect, parameter edit, and delete behavior
      through undo/redo and bring missing operations under commands.
- [ ] Verify graph updates when source changes while the graph editor is already
      mounted, including AI application and undo/redo. `NodeEditor.tsx` currently
      parses external source during initialization.
- [ ] Add render-pipeline coverage for rapid edits, overlapping requests, errors,
      and empty source. Ensure older renders cannot replace the latest model result.
- [ ] Replace or harden the regex-based `color()` stripping in
      `hooks/useRenderPipeline.ts`; test nested expressions, strings, and comments
      while preserving the original source and useful error locations.
- [ ] Test project reopening with active scene synchronization and saved graph
      layout. Verify that resetting derived state after loading does not erase the
      freshly parsed scene, and validate malformed `graph.json` data.

## Incomplete integrations

- [ ] Implement the Manifold CSG worker or explicitly retire its unused path.
      `workers/csg-worker.ts` currently returns the first input mesh unchanged.
      Any implementation needs geometry assertions for all three boolean operations.
- [ ] Decide whether to implement a full language server in `packages/lsp`.
      `startLSP()` currently throws; existing Monaco completions and hover information
      are local providers in `code-editor/lsp-client.ts`.
- [ ] Add AI client and UI tests using mocked streaming responses: split chunks,
      cancellation, missing keys, authentication failures, rate limits, and undoable
      application of generated code. Provide specific recovery guidance for 401/429.
- [x] Correct AI settings and README privacy wording: keys remain in browser
      storage but are sent to the selected provider, together with request context.

## Tooling and documentation

- [ ] Repair or remove the root `build:wasm` command and reconcile
      `docs/wasm-build.md` with the npm-based renderer. Its referenced build scripts
      are absent from this checkout.
- [ ] Reconcile README, ROADMAP, TASKS, CLAUDE, and setup/testing guides with the
      current source, test locations, implemented tools, and remaining stubs.
- [x] Establish the required `pnpm check` gate for type checking, lint, unit tests,
      production build and Playwright. Pin Node.js 24 and pnpm 9.15.9; repair the
      existing lint blockers and replace skipped browser smoke tests.
- [x] Add `.github/workflows/check.yml` to run the same gate on pushes and pull
      requests, retaining browser failure artifacts. It takes effect once pushed.

## Planned product work

- [x] Complete drag/drop ghost previews and placement on workplanes/object faces,
      honoring grid snapping and Shift bypass. Verify color isolation, stable copy
      IDs through redo, world-axis mirror copies, bounding-box alignment, and ruler
      interactions in unit tests and Chromium/Firefox.
- [ ] Add even-spacing distribution; alignment currently covers X/Y/Z edges and
      centers only.
- [ ] Use evaluated per-object bounds for precision alignment and face placement.
      Current tools use transformed preview geometry; curved approximations and
      boolean operand bounds can overestimate the evaluated solid. Text and
      unsupported code do not have reliable bounds and cannot be aligned.
- [ ] Resolve the legacy half-sphere naming/source mismatch. Its serializer clips
      a sphere to the centered band -radius/2..radius/2, and the preview now matches
      that source. A true hemisphere needs an explicit compatibility decision and
      visual/graph serialization round-trip coverage.
- [ ] Add PWA manifest, service-worker caching, installation flow, and offline
      verification for the app shell and bundled renderer. AI features require a
      network connection.

Mark an item complete only after its behavior is implemented and the relevant
checks pass. Keep this list focused; use TASKS for detailed acceptance criteria.
