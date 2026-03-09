import { describe, it, expect, beforeEach } from 'vitest';
import { useHistoryStore } from './history-store';
import { makeMockCommand } from '../test-utils/scene-factories';

describe('history-store', () => {
  beforeEach(() => {
    useHistoryStore.getState().reset();
  });

  it('starts with empty history', () => {
    const store = useHistoryStore.getState();
    expect(store.canUndo).toBe(false);
    expect(store.canRedo).toBe(false);
    expect(store.past).toHaveLength(0);
  });

  it('execute calls command.execute and enables canUndo', () => {
    const cmd = makeMockCommand();
    useHistoryStore.getState().execute(cmd);
    expect(cmd.execute).toHaveBeenCalledOnce();
    expect(useHistoryStore.getState().canUndo).toBe(true);
  });

  it('undo calls command.undo and enables canRedo', () => {
    const cmd = makeMockCommand();
    const store = useHistoryStore.getState();
    store.execute(cmd);
    store.undo();
    expect(cmd.undo).toHaveBeenCalledOnce();
    expect(useHistoryStore.getState().canUndo).toBe(false);
    expect(useHistoryStore.getState().canRedo).toBe(true);
  });

  it('redo re-executes the command', () => {
    const cmd = makeMockCommand();
    const store = useHistoryStore.getState();
    store.execute(cmd);
    store.undo();
    store.redo();
    expect(cmd.execute).toHaveBeenCalledTimes(2);
    expect(useHistoryStore.getState().canRedo).toBe(false);
  });

  it('executing a new command clears the redo stack', () => {
    const store = useHistoryStore.getState();
    store.execute(makeMockCommand());
    store.undo();
    store.execute(makeMockCommand());
    expect(useHistoryStore.getState().canRedo).toBe(false);
  });

  it('evicts oldest commands when maxSize is exceeded', () => {
    const store = useHistoryStore.getState();
    const count = store.maxSize + 5;
    for (let i = 0; i < count; i++) {
      store.execute(makeMockCommand());
    }
    expect(useHistoryStore.getState().past.length).toBe(store.maxSize);
  });
});
