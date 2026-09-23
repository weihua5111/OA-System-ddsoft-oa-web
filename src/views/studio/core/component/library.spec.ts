/**
 * libraryJson 读写单测（含 workspaceBackground / canvas map）。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { parseLibrary, serializeLibrary } from './library';

describe('component/library', () => {
  it('workspaceBackground 往返；空串不落库', () => {
    const json = serializeLibrary({
      defs: [],
      sets: [],
      tokens: [],
      workspaceBackground: '#1a1a1a'
    });
    expect(JSON.parse(json).workspaceBackground).toBe('#1a1a1a');
    expect(parseLibrary(json).workspaceBackground).toBe('#1a1a1a');
    expect(serializeLibrary({ defs: [], sets: [], tokens: [] })).not.toContain('workspaceBackground');
  });

  it('canvasWorkspaceBackground 往返；空表不落库', () => {
    const json = serializeLibrary({
      defs: [],
      sets: [],
      tokens: [],
      canvasWorkspaceBackground: { cv_1: '#222222' }
    });
    expect(JSON.parse(json).canvasWorkspaceBackground).toEqual({ cv_1: '#222222' });
    expect(parseLibrary(json).canvasWorkspaceBackground).toEqual({ cv_1: '#222222' });
    expect(serializeLibrary({ defs: [], sets: [], tokens: [], canvasWorkspaceBackground: {} })).not.toContain(
      'canvasWorkspaceBackground'
    );
  });

  it('脏 JSON 回空库', () => {
    expect(parseLibrary('{')).toEqual({ defs: [], sets: [], tokens: [], variables: [] });
  });

  it('dataSources 往返；空表不落库', () => {
    const json = serializeLibrary({
      defs: [],
      sets: [],
      tokens: [],
      dataSources: [{ id: 'ds1', name: 'demo', type: 'static', staticData: { a: 1 } }]
    });
    expect(parseLibrary(json).dataSources).toEqual([
      { id: 'ds1', name: 'demo', type: 'static', staticData: { a: 1 } }
    ]);
    expect(serializeLibrary({ defs: [], sets: [], tokens: [] })).not.toContain('dataSources');
  });
});
