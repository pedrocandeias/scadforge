import { describe, it, expect, beforeEach } from 'vitest';
import { useSourceStore, DEFAULT_SOURCE } from './source-store';

describe('source-store', () => {
  beforeEach(() => {
    useSourceStore.setState({ source: DEFAULT_SOURCE, syncOrigin: null });
  });

  it('initialises with DEFAULT_SOURCE', () => {
    expect(useSourceStore.getState().source).toBe(DEFAULT_SOURCE);
  });

  it('setSource updates the source string', () => {
    useSourceStore.getState().setSource('cube(10);', 'code');
    expect(useSourceStore.getState().source).toBe('cube(10);');
  });

  it('setSource updates the syncOrigin', () => {
    useSourceStore.getState().setSource('sphere(r=5);', 'visual');
    expect(useSourceStore.getState().syncOrigin).toBe('visual');
  });

  it('setSource with graph origin records graph', () => {
    useSourceStore.getState().setSource('// graph output', 'graph');
    expect(useSourceStore.getState().syncOrigin).toBe('graph');
  });
});
