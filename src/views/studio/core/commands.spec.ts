/**
 * 命令模糊检索单测。
 * 20260918-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { fuzzyMatch, searchCommands } from './commands';

describe('core/commands', () => {
  it('fuzzyMatch 子序列', () => {
    expect(fuzzyMatch('撤销操作', '撤销')).toBe(true);
    expect(fuzzyMatch('左对齐', 'zy')).toBe(false);
    expect(fuzzyMatch('align-left', 'alft')).toBe(true);
    expect(fuzzyMatch('undo', '')).toBe(true);
  });

  it('空查询返回全部，最近使用靠前', () => {
    const ranked = searchCommands({ query: '', recentIds: ['redo', 'undo'] });
    expect(ranked.length).toBeGreaterThan(10);
    expect(ranked[0].command.id).toBe('redo');
    expect(ranked[1].command.id).toBe('undo');
  });

  it('查询「对齐」命中排列类', () => {
    const ranked = searchCommands({ query: '对齐' });
    expect(ranked.some(r => r.command.id === 'align-left')).toBe(true);
    expect(ranked.every(r => r.command.title.includes('对齐') || r.command.group === 'arrange')).toBe(true);
  });
});
