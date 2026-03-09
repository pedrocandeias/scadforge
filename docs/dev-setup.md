# Developer Setup

## Requirements

| Tool | Version | Notes |
|---|---|---|
| Node.js | 20+ | Use `nvm` or `fnm` to manage versions |
| pnpm | 9+ | `npm install -g pnpm` |
| Docker | Any recent | Only for rebuilding WASM from source |
| Git | 2.x | |
| Linux | Ubuntu 22.04+ / Fedora 38+ / Arch | GTK3 required |

### Linux System Dependencies (Electron)

```bash
# Ubuntu / Debian
sudo apt install libgtk-3-dev libxss1 libnss3 libasound2 libgbm1

# Fedora
sudo dnf install gtk3-devel libXScrnSaver nss alsa-lib mesa-libgbm
```

---

## First-time Setup

```bash
git clone https://github.com/your-org/openscad-ide.git
cd openscad-ide
pnpm install
```

This installs all workspace dependencies including Electron, React, Monaco,
Three.js, and development tooling.

---

## Running in Development

```bash
pnpm dev
```

This concurrently:
1. Starts Vite for the renderer (hot reload on file change)
2. Compiles the main process TypeScript with `tsc --watch`
3. Launches Electron pointing at the Vite dev server

The app window opens automatically. Changes to renderer code hot-reload;
changes to main process code require an `rs` (restart) in the terminal.

---

## Environment Variables

Create a `.env` file at the root (not committed):

```env
# Set to 'true' to open DevTools automatically on launch
OPENSCAD_IDE_DEVTOOLS=true

# Override the LSP server command (default: node packages/lsp/dist/server.js)
OPENSCAD_IDE_LSP_CMD=node packages/lsp/src/server.ts
```

---

## Building the WASM Renderer

The pre-built WASM binary lives at `packages/wasm-renderer/dist/` and is
committed to the repo so most contributors don't need to rebuild it.

To rebuild (requires Docker):

```bash
pnpm build:wasm
```

This pulls the `emscripten/emsdk` Docker image and compiles OpenSCAD with the
flags in `scripts/build-wasm.sh`. The build takes ~10–20 minutes.

See [`docs/wasm-build.md`](wasm-build.md) for full details and troubleshooting.

---

## Running Tests

```bash
# Unit tests (Vitest)
pnpm test

# Unit tests in watch mode
pnpm test --watch

# End-to-end tests (Playwright + Electron)
pnpm test:e2e

# Type checking only (no emit)
pnpm typecheck
```

---

## Linting & Formatting

```bash
pnpm lint       # ESLint
pnpm format     # Prettier (writes files)
pnpm format:check  # Prettier (check only, used in CI)
```

Pre-commit hooks (Husky + lint-staged) run `lint` and `format:check`
automatically on staged files.

---

## Packaging

```bash
# Build and package as AppImage
pnpm package:linux

# Output lands in dist/
ls dist/
# openscad-ide-0.1.0.AppImage
# openscad-ide_0.1.0_amd64.deb
```

Requires all WASM and TypeScript builds to be current. Run `pnpm build` first
if you're not coming straight from `pnpm dev`.
