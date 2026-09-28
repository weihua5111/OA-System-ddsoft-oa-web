/**
 * selectionHistory 单测。20260924-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  pushSelectionHistory,
  sameSelectionIds,
  stepSelectionHistory,
  type SelectionHistoryState
} from './selectionHistory';

describe('selectionHistory', () => {
  it('sameSelectionIds', () => {
    expect(sameSelectionIds(['a'], ['a'])).toBe(true);
    expect(sameSelectionIds(['a', 'b'], ['a'])).toBe(false);
  });

  it('push 截断前进并限长', () => {
    let state: SelectionHistoryState = { stack: [], cursor: -1 };
    state = pushSelectionHistory(state, ['a']);
    state = pushSelectionHistory(state, ['b']);
    state = pushSelectionHistory(state, ['c']);
    const back = stepSelectionHistory(state, -1)!;
    state = back.state;
    state = pushSelectionHistory(state, ['d']);
    expect(state.stack.map(s => s.join(','))).toEqual(['a', 'b', 'd']);
    expect(state.cursor).toBe(2);
  });

  it('步进越界 null；相同选区不重复推', () => {
    let state = pushSelectionHistory({ stack: [], cursor: -1 }, ['a']);
    const same = pushSelectionHistory(state, ['a']);
    expect(same.stack.length).toBe(1);
    expect(stepSelectionHistory(state, -1)).toBe(null);
    state = pushSelectionHistory(state, ['b']);
    expect(stepSelectionHistory(state, 1)).toBe(null);
  });
});
