/// <reference types="vitest/globals" />

// Mock Web Workers — Vitest runs in jsdom, not a real browser
class MockWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  postMessage(_data: unknown): void {
    // no-op stub
  }
  terminate(): void {
    // no-op stub
  }
}

vi.stubGlobal('Worker', MockWorker);
