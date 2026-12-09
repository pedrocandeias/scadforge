## [0.3.1] - 2026-12-09

- fix: remove floating-point height residue from workplane ray hits before object placement and ruler measurements; cover oblique and missing intersections (apps/web/src/visual-editor/placement.ts, apps/web/src/visual-editor/placement.test.ts, apps/web/src/viewport/ThreeViewport.tsx)

## [0.3.0] - 2026-12-09

- feat: add sidebar drag previews and surface placement with grid snapping and Shift bypass (apps/web/src/viewport/ThreeViewport.tsx, apps/web/src/visual-editor/placement.ts)
- fix: retain duplicate IDs across redo, create mirrored copies across world axes, and align transformed object bounds on X/Y/Z (apps/web/src/commands/)
- feat: show mixed selection colors and measure surface points with ruler markers, coordinates and distance while preserving selection (apps/web/src/visual-editor/VisualToolbar.tsx, apps/web/src/viewport/ThreeViewport.tsx)
- fix: match preview rotations and clipped primitive bounds to generated OpenSCAD for placement and alignment (apps/web/src/visual-editor/object-geometry.ts, apps/web/src/visual-editor/TransformGizmo.tsx)
- test: cover visual tool history, geometry bounds, placement, colors and ruler interactions (apps/web/src/commands/visual-tools.test.ts, apps/web/src/visual-editor/placement.test.ts, apps/web/tests/e2e/visual-tools.spec.ts)
- docs: remove README icons and reconcile visual editor feature status (README.md, ROADMAP.md, TODO.md, TASKS.md, ARCHITECTURE.md, TESTING.md, IMPLEMENTATION_NOTES.md)

## [0.2.3] - 2026-12-09

- fix: enable software WebGL for Firefox CI tests and run the required gate under Xvfb on GPU-less runners (.github/workflows/check.yml, apps/web/playwright.config.ts)

## [0.2.2] - 2026-12-09

- fix: pin CI to Ubuntu 24.04 because the locked Playwright version cannot install browsers on the Ubuntu 26.04 runner selected by ubuntu-latest (.github/workflows/check.yml)

## [0.2.1] - 2026-12-09

- fix: prevent out-of-range OpenSCAD diagnostic lines from crashing the code editor (apps/web/src/code-editor/CodeEditor.tsx)
- fix: show evaluated boolean geometry in every editor mode and fit the camera to the displayed mesh (apps/web/src/viewport/ThreeViewport.tsx, apps/web/src/viewport/ViewportControls.tsx)
- test: add mandatory local and CI checks, viewport regressions, real WASM boolean/export checks, and runnable editor smoke tests (package.json, .github/workflows/check.yml, apps/web/tests/e2e/, apps/web/src/viewport/ThreeViewport.test.tsx)
- fix: resolve lint blockers including conditional hook ordering and clarify AI key transmission (apps/web/src/node-editor/nodes/TransformNodes.tsx, apps/web/src/ai/AISettingsModal.tsx)
- chore: pin Node.js 24 and pnpm 9.15.9; bump the root and web package versions to 0.2.1 (.nvmrc, package.json, apps/web/package.json)
- chore: ignore local agent/workspace files, environment files, logs and build caches; retain environment examples and the dependency lockfile (.gitignore)
- docs: refresh architecture, implementation gotchas, testing instructions and completed follow-ups (ARCHITECTURE.md, IMPLEMENTATION_NOTES.md, TESTING.md, TODO.md, CONTRIBUTING.md, README.md, docs/dev-setup.md)

## [0.2.0] - 2026-03-14

- feat: extract VisualToolbar to top of 3D viewport area, visible in visual mode only (apps/web/src/visual-editor/VisualToolbar.tsx)
- feat: replace all toolbar text labels (Dup, Group, Split, ↔X…) with SVG icons (apps/web/src/visual-editor/VisualToolbar.tsx)
- feat: add Union / Subtract / Intersect / Hole boolean operation buttons to visual toolbar (apps/web/src/visual-editor/VisualToolbar.tsx)
- feat: move shape sidebar to right side of 3D rendering area (apps/web/src/App.tsx)
- feat: extract ShapeSidebar as self-contained component beside the viewport (apps/web/src/visual-editor/ShapeSidebar.tsx)
- feat: add HTML id attributes to toolbar, sidebar, scene list, properties panel, and viewport containers (apps/web/src/visual-editor/VisualToolbar.tsx, VisualEditor.tsx, PrimitiveLibrary.tsx, App.tsx)
- fix: two-color rendering of boolean group children in graph/code tab — makeObj default color now matches ThreeViewport DEFAULT_COLOR (apps/web/src/serialization/code-to-visual.ts)
- fix: TransformGizmo restricted to visual mode — prevents stale UUID mismatch when gizmo is used in graph tab (apps/web/src/visual-editor/TransformGizmo.tsx)
- refactor: remove toolbar logic and unused imports from VisualEditor; scene list and properties panel remain (apps/web/src/visual-editor/VisualEditor.tsx)
