# Developer setup

OpenSCAD Studio is a browser application built with React and Vite. Development
runs a local web server; there is no Electron process or desktop packaging step.

## Requirements

| Tool    | Version             | Notes                                                     |
| ------- | ------------------- | --------------------------------------------------------- |
| Node.js | 24                  | Recorded in the root `.nvmrc`; use the same runtime as CI |
| pnpm    | 9.15.9              | Recorded in the root `packageManager` field               |
| Git     | 2.x                 | Clone and contribute changes                              |
| Browser | Chromium or Firefox | Both are covered by Playwright                            |

## First-time setup

```bash
git clone https://github.com/pedrocandeias/scadforge.git
cd scadforge
nvm install
nvm use
npm install -g pnpm@9.15.9
pnpm install --frozen-lockfile
pnpm --filter @openscad-studio/web exec playwright install chromium firefox
```

If you use another Node version manager, select Node.js 24 before installing
packages. On a fresh Linux machine, install browser system dependencies with
`pnpm --filter @openscad-studio/web exec playwright install --with-deps chromium firefox`.
The workflow performs that step automatically in CI.

## Development and builds

```bash
pnpm dev       # Vite at http://localhost:5173
pnpm build     # Production output in apps/web/dist/
pnpm preview   # Serve the production build locally
```

Vite hot-reloads application edits. Workspace packages export TypeScript source;
there is no separate backend, LSP service or desktop process to start.

## Required checks

```bash
pnpm check
```

Run this gate after implementation changes. It performs type checking, lint,
unit/component tests, the production build, and the Chromium/Firefox browser
suite. The same gate runs on every push and pull request. See
[TESTING.md](../TESTING.md) for coverage, focused test commands and failure artifacts.

For formatting, use `pnpm exec prettier --write <files>`. The staged-file hook
runs ESLint fixes and Prettier on matching staged files; review those edits.
`pnpm format` formats the whole repository and can change unrelated files.

## WASM renderer

The web worker imports the `openscad-wasm` npm package, whose module embeds its
WASM binary. Docker and a custom compiler build are unnecessary for normal
application development. The root `build:wasm` command currently references
missing scripts; it is not a working setup step. The custom build notes in
[wasm-build.md](wasm-build.md) need reconciliation before that path is used.

## Local configuration and files

No `.env` file or API key is required to develop or run the tests. Optional AI
provider keys are entered through the application's settings and stored in browser
localStorage. AI requests send the key and request context to the selected provider.

Environment files are ignored, with an exception for `.env.example` templates.
The root agent instruction files and `scadforge.code-workspace` are local-only;
they are not required for a fresh checkout. The dependency lockfile remains
tracked. Do not copy real credentials into committed templates.
