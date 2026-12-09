# ROADMAP

## Phase 1 — Core Infrastructure & Visual Editor ✅

- [x] Vite + React + Tailwind project scaffold
- [x] Zustand stores: `source-store`, `scene-store`, `history-store`
- [x] OpenSCAD WASM worker (openscad-wasm npm package — real CGAL renderer)
- [x] Three.js 3D viewport (orbit camera, solid/wireframe)
- [x] Visual editor: primitives (box, sphere, cylinder, cone, torus, text)
- [x] Visual editor: snap-to-grid (configurable increment)
- [x] Visual editor: transform gizmo (translate / rotate / scale)
- [x] Visual editor: numeric properties panel
- [x] Visual editor: boolean grouping (union / difference / intersection / hole)
- [x] `visual-to-code.ts` serializer
- [x] `code-to-visual.ts` parser (best-effort)
- [x] Command stack + undo/redo
- [x] Output / console pane (WASM log)

---

## Phase 2 — Node Graph Editor ✅

- [x] React Flow canvas integration
- [x] Typed port system (geometry / number / vector / string / boolean)
- [x] Primitive nodes: sphere, cube, cylinder, cone, torus, text
- [x] Transform nodes: translate, rotate, scale, mirror
- [x] Boolean nodes: union, difference, intersection
- [x] Math nodes: add, subtract, multiply, divide
- [x] Value nodes: number, vector2, vector3, string, boolean
- [x] Utility nodes: reroute, comment, code-block
- [x] `graph-to-code.ts` serializer
- [x] `code-to-graph.ts` parser (best-effort, real recursive-descent parser)
- [x] Node search palette (Spacebar / right-click)
- [x] Code Block node (for non-decomposable OpenSCAD constructs)
- [x] Graph auto-layout (dagre.js, undoable)
- [x] `graph-store.ts` for layout persistence
- [x] Node deletion (keyboard + right-click context menu, undoable)

---

## Phase 3 — Code Editor & Language Intelligence ✅

- [x] Monaco Editor with OpenSCAD Monarch tokenizer
- [x] OpenSCAD syntax highlighting (keywords, built-ins, comments, strings)
- [x] `openscad-dark` theme matching app background
- [x] Two-way sync with source-store (debounced 500ms, no infinite loops)
- [x] WASM render errors → Monaco markers (red squiggles)
- [x] Completion provider — all built-in snippets with parameter placeholders
- [x] Hover provider — signature + parameter docs for all built-ins

---

## Phase 4 — Project Management & Export ✅

- [x] File System Access API (open / save to local disk)
- [x] Open existing `.scad` projects and display in all three modes
- [x] Export STL (binary, 22 tests)
- [x] Export OBJ (Wavefront, flat normals)
- [x] Export OpenSCAD (.scad)
- [x] Project save/open (main.scad + graph.json)
- [x] Recent projects (last 5, localStorage)
- [x] Keyboard shortcuts: Ctrl+N/O/S/Shift+S

---

## Phase 5 — Polish ✅

- [x] Dark / light theme toggle (persisted)
- [x] Keyboard shortcut reference panel (?)
- [x] Object rename (double-click in scene list)
- [x] Delete primitive (keyboard Delete + × button)
- [x] Console: clear button, render time display, coloured log levels
- [x] Real WASM renderer (openscad-wasm, real CGAL boolean results)
- [x] React 18 setState-during-render warnings fixed
- [x] Viewport always mounted (persists across tab switches)

---

## Phase 6 — Visual Editor Expansion 🔄

Goal: more primitives, better interaction, TinkerCAD-level tools.

- [ ] New primitives: Pyramid, Wedge, Tube, Rounded Box, Roof, Round Roof,
      Half Sphere, Ring, Polygon, Icosahedron
- [ ] Sidebar categories: Basic / Curved / Advanced
- [x] Drag & drop from sidebar onto viewport (with ghost preview)
- [x] Drop position via raycasting onto workplane (not always origin)
- [x] Snap to face of existing objects on drop
- [x] Duplicate object (Ctrl+D)
- [x] Mirror tool (across X / Y / Z axis, creates copy)
- [x] Color picker per object (wraps in `color()`)
- [ ] Group / Ungroup (organizational union, children editable)
- [x] Align transformed preview bounds along X / Y / Z (undoable; conservative
      for curved/boolean shapes; unsupported source and text excluded)
- [ ] Distribute selected objects with even spacing (undoable)
- [x] Ruler / Measurement tool (click two points, show distance)

---

## Phase 7 — AI Assistant 🔄

Goal: integrated AI features accessible from a toggleable side panel.

- [ ] API key management (Claude + OpenAI, stored in localStorage)
- [ ] AI settings modal (provider selector, key input, test connection)
- [ ] AI side panel (360px, slides in/out, three tabs)
- [ ] AI store (`ai-store.ts`: isOpen, activeTab, isGenerating, chatHistory)
- [ ] ✦ AI toolbar button (pulsing when generating, red dot on errors)

**Chat Tab**

- [ ] Streaming conversational assistant with current source as context
- [ ] Code blocks in responses with "Apply to editor" / "Insert at cursor"
- [ ] Suggested prompts when chat is empty
- [ ] Session history (cleared on New Project)

**Generate Tab**

- [ ] Text-to-3D: natural language → OpenSCAD code → viewport preview
- [ ] Accept replaces current source (undoable)
- [ ] Node Graph Builder: natural language → code → codeToGraph() → canvas
- [ ] Regenerate button

**Explain Tab**

- [ ] Auto-triggered on WASM render errors
- [ ] "Explain & Fix" → streams explanation + corrected code
- [ ] "Apply Fix" replaces source and re-renders (undoable)
- [ ] Proactive suggestions after successful renders
- [ ] "✦ Explain" button per error line in Console

**Code Editor integration**

- [ ] "✦ Ask AI" button in Monaco toolbar
- [ ] Selected code pre-fills chat

---

## Phase 8 — PWA & Distribution 📋

- [ ] Web app manifest (name, icons, display: standalone)
- [ ] Service worker via vite-plugin-pwa (CacheFirst assets)
- [ ] Offline app shell (WASM loads from network with spinner)
- [ ] Install prompt in File menu (beforeinstallprompt)
- [ ] Loading indicator for WASM on first render

---

## Out of Scope

- User accounts or cloud storage
- Mobile / touch support
- Plugin / extension marketplace
- Multiplayer / collaboration
- Non-browser targets (Electron, native)
- Full round-trip fidelity for arbitrarily complex OpenSCAD programs
- Hosting or proxying AI API keys (user brings their own)
