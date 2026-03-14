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
