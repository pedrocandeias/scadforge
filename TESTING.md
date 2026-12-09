# Testing

Run the complete gate after every implementation change:

```bash
nvm use
pnpm install --frozen-lockfile
pnpm --filter @openscad-studio/web exec playwright install chromium firefox
pnpm check
```

Use Node.js 24 from `.nvmrc` and pnpm 9.15.9 from `package.json`. Install the
browsers once and again when the Playwright version changes. On a fresh Linux
machine, `playwright install --with-deps chromium firefox` also installs system
libraries. No AI keys or external model services are needed by these tests.

## Required gate

`pnpm check` stops at the first failing command:

| Stage            | Command          | What it protects                                                                                 |
| ---------------- | ---------------- | ------------------------------------------------------------------------------------------------ |
| Types            | `pnpm typecheck` | Workspace source, configurations and browser test types                                          |
| Lint             | `pnpm lint`      | TypeScript, React conventions and hook ordering                                                  |
| Unit/component   | `pnpm test`      | Parsing, serialization, stores, project files, worker messages, export and viewport presentation |
| Production build | `pnpm build`     | TypeScript compilation, Vite integration and worker bundling                                     |
| Browser          | `pnpm test:e2e`  | Real app flows in Chromium and Firefox using the OpenSCAD WASM worker                            |

[The CI workflow](.github/workflows/check.yml) installs locked dependencies and
browsers and runs this same gate on every push and pull request. Focused tests
(`test.only`) fail CI. Failed browser runs retain screenshots, videos and traces;
CI uploads those files and the HTML report as artifacts. The workflow takes effect
once it is pushed. Repository branch protection can require its check separately.

On GPU-less Linux machines, reproduce CI with
`CI=true LIBGL_ALWAYS_SOFTWARE=1 xvfb-run --auto-servernum pnpm check`. Xvfb supplies
the display Firefox needs for software WebGL; the Firefox project allows WebGL
in CI. Local runs keep the browser default preferences.

## Regression coverage

Existing unit tests cover both directions of visual and graph conversion, the
parser, binary STL output, source/history state, project management and worker
request matching. Unit tests live beside source under `apps/web/src/`.

`viewport/ThreeViewport.test.tsx` keeps real Three.js scenes and geometry while
mocking GPU setup. It verifies union, difference and intersection presentation in
all editor modes, exact mesh agreement with STL export, empty results, render
transitions, grouped selection, ungrouping, partial parsing and wireframe updates.
This catches drawing operands instead of the worker result; it does not pretend
to evaluate booleans itself.

`commands/visual-tools.test.ts` covers duplicate/mirror history, bounds-based
alignment and selected-object colors. `visual-editor/placement.test.ts` covers
drag payload validation, snapping, surface offsets and asymmetric primitive bounds.

Browser tests live in `apps/web/tests/e2e/` and run in both configured browsers:

- Boolean rendering and STL downloads, with analytical volumes for overlapping
  cubes: union 1500, difference 500 and intersection 500 cubic units.
- Visual creation, undo/redo, grouping and ungrouping.
- Node palette insertion, source generation and rendering.
- Code rendering, syntax-error reporting and recovery.
- Color editing, serialized color values and editor switching.
- Duplicate/color undo and redo, mirrored copies and different-width alignment.
- Sidebar drag previews and placement, plus ruler control/drag isolation and reset.

Browser tests use the development server started by Playwright at localhost:5173.
The production build is checked separately; these tests do not currently run
against the built assets. Unit worker mocks do not replace the real-worker browser
coverage. AI streaming, project-directory browser integration and full graph edit
history still need additional regression tests; see [TODO.md](TODO.md).

## Focused development commands

```bash
# Watch unit/component tests
pnpm --filter @openscad-studio/web test:watch

# Run one component suite
pnpm --filter @openscad-studio/web exec vitest run src/viewport/ThreeViewport.test.tsx

# Debug the browser suite with a visible browser
pnpm --filter @openscad-studio/web exec playwright test --headed

# Run the boolean tests in one browser
pnpm --filter @openscad-studio/web exec playwright test boolean-rendering --project=chromium

# Open the most recent report
pnpm --filter @openscad-studio/web exec playwright show-report
```

Targeted runs speed up development; finish with `pnpm check`. Use accessible roles
or stable test IDs, wait for observable completion instead of fixed delays, and
assert model/output behavior rather than only checking that a canvas exists. Add
regressions for bug fixes. Do not skip failures or weaken assertions to pass the
gate. Document environmental blockers when a required check cannot run.
