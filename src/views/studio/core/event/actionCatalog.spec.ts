/**
 * 动作目录单测（文档 34 E4）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { CORE_ACTION_TYPES, actionLabel, isActionIncomplete } from './actionCatalog';

describe('event/actionCatalog', () => {
  it('核心 24 动作均有中文名', () => {
    expect(CORE_ACTION_TYPES).toHaveLength(24);
    for (const t of CORE_ACTION_TYPES) {
      expect(actionLabel(t).length).toBeGreaterThan(0);
    }
  });

  it('未设置判定', () => {
    expect(isActionIncomplete({ type: 'back' })).toBe(false);
    expect(isActionIncomplete({ type: 'navigate' })).toBe(true);
    expect(isActionIncomplete({ type: 'navigate', targetId: 'p1' })).toBe(false);
    expect(isActionIncomplete({ type: 'openUrl' })).toBe(true);
    expect(isActionIncomplete({ type: 'wait', delayMs: 0 })).toBe(false);
    expect(isActionIncomplete({ type: 'wait' })).toBe(true);
  });
});
