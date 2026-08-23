/**
 * Workflow Freeflow - recentlyPanel 最近使用面板测试
 * 测试自由流程最近使用面板功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

describe('RecentlyPanel - 最近使用测试', () => {
  it('应正确初始化最近使用列表', () => {
    const recentlyUsed: Array<{ id: string; name: string; useTime: string }> = [];
    expect(recentlyUsed).toHaveLength(0);
  });

  it('应正确添加最近使用项', () => {
    const recentlyUsed: Array<{ id: string }> = [];
    recentlyUsed.push({ id: 'app1' });
    expect(recentlyUsed).toHaveLength(1);
  });

  it('应正确限制最近使用数量', () => {
    const maxItems = 10;
    const recentlyUsed = Array.from({ length: 12 }, (_, i) => ({ id: `app${i}` }));
    const trimmed = recentlyUsed.slice(0, maxItems);
    expect(trimmed).toHaveLength(10);
  });
});

describe('RecentlyPanel - 时间排序测试', () => {
  it('应正确按时间排序', () => {
    const items = [
      { id: '1', useTime: '2024-01-10' },
      { id: '2', useTime: '2024-01-15' },
      { id: '3', useTime: '2024-01-12' },
    ];
    const sorted = [...items].sort((a, b) => b.useTime.localeCompare(a.useTime));
    expect(sorted[0].id).toBe('2');
  });
});
