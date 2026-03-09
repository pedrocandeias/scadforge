# TESTING.md — Testing Strategy for OpenSCAD Studio

## Philosophy

Tests are written **alongside** implementation — not before (TDD is impractical
for UI-heavy work) and not after (they get forgotten). The rule is: **a task is
not complete until its tests are written and passing**.

Current test count: **192/192 passing** (as of Phase 5 completion).

---

## Test Layers

```
┌─────────────────────────────────────────┐
│  E2E Tests (Playwright)                 │  User-visible flows
│  tests/e2e/                             │  Slow, few, high confidence
├─────────────────────────────────────────┤
│  Component Tests (Vitest + Testing Lib) │  React components in isolation
│  src/**/*.test.tsx                      │  Medium speed
├─────────────────────────────────────────┤
│  Unit Tests (Vitest)                    │  Pure logic: serialization,
│  src/**/*.test.ts                       │  stores, workers, exporters, AI
└─────────────────────────────────────────┘
```

Focus testing effort bottom-up. The serialization layer and AI client are
the most critical and easiest to unit test thoroughly. UI component tests
are secondary. E2E tests cover the key user journeys.

---

## Setup

```bash
# Unit + component tests (Vitest)
pnpm test              # run once
pnpm test --watch      # watch mode
pnpm test --coverage   # with coverage report

# E2E tests (Playwright)
pnpm test:e2e          # run headless
pnpm test:e2e --headed # run with visible browser
pnpm test:e2e --ui     # Playwright UI mode (best for debugging)
```

---

## Unit Tests (Vitest)

### What to Test

**Always test (high value):**
- All serialization functions (`visual-to-code`, `code-to-visual`, `graph-to-code`, `code-to-graph`)
- All Zustand store logic (state transitions, undo/redo)
- Export writers (STL byte output, OBJ format)
- Worker client message protocol (with mocked worker)
- Command `execute()` and `undo()` for every command type
- AI client: request formatting, SSE parsing, error handling (mock fetch)
- `api-key-store.ts`: localStorage read/write, provider switching
- `extractCodeBlock()`: all response formats the AI might return

**Test if complex (medium value):**
- React components with non-trivial conditional rendering
- Custom hooks with side effects
- The sync bridge / `syncOrigin` logic

**Don't bother testing:**
- Thin wrapper components with no logic
- Tailwind CSS classes
- Third-party library behaviour (Three.js, React Flow, Monaco)
- Actual AI responses (mock fetch, don't hit real APIs in tests)

---

### AI Client Tests (`src/ai/ai-client.test.ts`)

```typescript
describe('ai-client', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
  });

  it('sends correct headers for Claude provider', async () => {
    await client.complete([{ role: 'user', content: 'hello' }]);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.anthropic.com/v1/messages',
      expect.objectContaining({
        headers: expect.objectContaining({
          'anthropic-dangerous-direct-browser-access': 'true',
        }),
      })
    );
  });

  it('sends correct headers for OpenAI provider', async () => { ... });

  it('parses Claude SSE stream into text chunks', async () => { ... });

  it('parses OpenAI SSE stream into text chunks', async () => { ... });

  it('throws on 401 with AuthError', async () => { ... });

  it('throws on 429 with RateLimitError', async () => { ... });

  it('respects AbortController signal', async () => { ... });
});
```

### Code Extraction Tests (`src/ai/ai-client.test.ts`)

```typescript
describe('extractCodeBlock', () => {
  it('extracts code from ```openscad fences', () => {
    const text = 'Here is the code:\n```openscad\nsphere(r=10);\n```';
    expect(extractCodeBlock(text)).toBe('sphere(r=10);');
  });

  it('extracts code from plain ``` fences', () => { ... });

  it('returns null when no code block found', () => { ... });

  it('handles multiple code blocks (returns first)', () => { ... });
});
```

### API Key Store Tests (`src/ai/api-key-store.test.ts`)

```typescript
describe('api-key-store', () => {
  beforeEach(() => localStorage.clear());

  it('persists key to localStorage', () => {
    useApiKeyStore.getState().setApiKey('sk-test', 'claude');
    expect(localStorage.getItem('openscad-studio-ai')).toContain('sk-test');
  });

  it('reads persisted key on init', () => { ... });
  it('clearApiKey removes from localStorage', () => { ... });
  it('hasApiKey returns false when empty', () => { ... });
});
```

---

### Serialization Tests (existing)

Current coverage: **134 tests** across visual-to-code, code-to-visual,
graph-to-code, code-to-graph. All new primitives (Pyramid, Wedge, Tube, etc.)
must have corresponding tests added to `visual-to-code.test.ts` and
`code-to-visual.test.ts`.

---

## E2E Tests (Playwright)

### Key E2E Scenarios

**AI Panel (`ai-panel.spec.ts`):**
```typescript
test('AI panel opens and closes via toolbar button', async ({ page }) => {
  await page.goto('/');
  await page.click('[data-testid="ai-toggle"]');
  await expect(page.locator('[data-testid="ai-panel"]')).toBeVisible();
  await page.click('[data-testid="ai-toggle"]');
  await expect(page.locator('[data-testid="ai-panel"]')).not.toBeVisible();
});

test('settings modal opens when no API key set', async ({ page }) => {
  await page.goto('/');
  await page.click('[data-testid="ai-toggle"]');
  await expect(page.locator('[data-testid="ai-settings-modal"]')).toBeVisible();
});

// Note: tests that actually call the AI API should be skipped in CI
// unless ANTHROPIC_API_KEY env var is set
test.skip('chat sends message and receives streaming response', async ({ page }) => {
  // ...
});
```

**Visual Editor (`visual-editor.spec.ts`):**
```typescript
test('user adds a sphere and sees it in the 3D viewport', ...)
test('user subtracts one shape from another', ...)
test('undo removes the last added shape', ...)
```

**Node Editor (`node-editor.spec.ts`):**
```typescript
test('user adds a sphere node and connects to output', ...)
test('node deletion via keyboard Delete works', ...)
```

**Code Editor (`code-editor.spec.ts`):**
```typescript
test('typing valid OpenSCAD updates the 3D viewport', ...)
test('syntax errors appear as inline diagnostics', ...)
test('autocomplete suggests sphere when typing sph', ...)
```

### data-testid Convention

```
# Modes
mode-visual, mode-graph, mode-code

# Visual Editor
primitive-box, primitive-sphere, primitive-cylinder, primitive-cone,
primitive-torus, primitive-text, primitive-pyramid, primitive-wedge,
primitive-tube, primitive-rounded-box, primitive-roof, primitive-round-roof,
primitive-half-sphere, primitive-ring, primitive-polygon, primitive-icosahedron
boolean-union, boolean-subtract, boolean-intersect
object-{index}

# Graph Editor
node-{type}, node-search

# Toolbar
toolbar-export, export-stl, export-obj, export-scad
ai-toggle, ai-panel, ai-settings-modal

# Console
console-panel, console-explain-{index}

# AI Panel
ai-tab-chat, ai-tab-generate, ai-tab-explain
ai-chat-input, ai-send-button
ai-generate-input, ai-generate-button
ai-apply-button, ai-insert-button
ai-explain-button, ai-apply-fix-button
```

---

## CI Pipeline

`.github/workflows/ci.yml`:
```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: pnpm }
      - run: pnpm install
      - run: pnpm typecheck
      - run: pnpm lint
      - run: pnpm test
      - run: pnpm build
      - run: pnpm test:e2e
        env:
          CI: true
          # AI E2E tests are skipped unless this is set:
          # ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
```

---

## Coverage Targets

| Module | Target |
|---|---|
| `src/serialization/` | 85% lines |
| `src/stores/` | 90% lines |
| `src/commands/` | 80% lines |
| `src/workers/*-client.ts` | 80% lines |
| `src/serialization/export-*` | 85% lines |
| `src/ai/ai-client.ts` | 85% lines |
| `src/ai/api-key-store.ts` | 90% lines |
| React components | Not enforced (test flows, not rendering) |

Run `pnpm test --coverage` to check. Coverage report lands in `coverage/`.