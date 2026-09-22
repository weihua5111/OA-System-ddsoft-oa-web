/**
 * 动作目录单测（文档 34 E4）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { CORE_ACTION_TYPES, actionLabel, isActionIncomplete, isLowcodeStub } from './actionCatalog';

describe('event/actionCatalog', () => {
  it('核心 24 动作均有中文名', () => {
    expect(CORE_ACTION_TYPES).toHaveLength(24);
    for (const t of CORE_ACTION_TYPES) {
      expect(actionLabel(t).length).toBeGreaterThan(0);
    }
  });

  it('低代码未实现动作用 stub 标记', () => {
    expect(isLowcodeStub('fetchData')).toBe(true);
    expect(isLowcodeStub('toast')).toBe(false);
    expect(actionLabel('fetchData')).toContain('未实现');
    expect(actionLabel('toast')).not.toContain('未实现');
  });
});
