/**
 * 动作目录单测（文档 34 E4）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { CORE_ACTION_TYPES, actionLabel, isLowcodeStub } from './actionCatalog';

describe('event/actionCatalog', () => {
  it('核心 25 动作均有中文名', () => {
    expect(CORE_ACTION_TYPES).toHaveLength(25);
    for (const t of CORE_ACTION_TYPES) {
      expect(actionLabel(t).length).toBeGreaterThan(0);
    }
  });

  it('低代码未实现动作用 stub 标记', () => {
    // submitForm 尚未接线；fetchData / toast / validateForm / refreshComponent / openDrawer 已接线
    expect(isLowcodeStub('submitForm')).toBe(true);
    expect(isLowcodeStub('toast')).toBe(false);
    expect(actionLabel('submitForm')).toContain('未实现');
    expect(actionLabel('toast')).not.toContain('未实现');
  });
});
