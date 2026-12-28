/**
 * STUDIO-AI-06-WP1 单测：listUiPresetsForPrompt 只导出可序列化字段，顺序确定。
 * 20261227-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { UI_COMPONENT_PRESETS, UI_PRESET_GROUP_LABEL, UI_PRESET_GROUP_ORDER } from '../../../templates/uiPresets';
import { listUiPresetsForPrompt } from '../index';

describe('listUiPresetsForPrompt', () => {
  it('返回全部 UI Preset 的 group/id/label/desc/groupLabel 且不含 build 函数', () => {
    const list = listUiPresetsForPrompt();
    expect(list).toHaveLength(UI_COMPONENT_PRESETS.length);
    expect(list).toHaveLength(11);
    for (const item of list) {
      expect(Object.keys(item).sort()).toEqual(['desc', 'group', 'groupLabel', 'id', 'label']);
      expect(Object.values(item).every(value => typeof value === 'string')).toBe(true);
    }
    expect(list.some(item => Object.hasOwn(item, 'build'))).toBe(false);
    expect(() => JSON.stringify(list)).not.toThrow();
  });

  it('按 UI_PRESET_GROUP_ORDER 分组顺序与组内声明顺序排列（确定性）', () => {
    const first = listUiPresetsForPrompt();
    const second = listUiPresetsForPrompt();
    expect(first).toEqual(second);
    const groupOrderIndex = new Map<string, number>(UI_PRESET_GROUP_ORDER.map((group, index) => [group, index]));
    const ranks = first.map(item => groupOrderIndex.get(item.group)!);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    for (let i = 1; i < first.length; i += 1) {
      if (first[i - 1]!.group === first[i]!.group) {
        const sourcePrev = UI_COMPONENT_PRESETS.findIndex(preset => preset.id === first[i - 1]!.id);
        const sourceCur = UI_COMPONENT_PRESETS.findIndex(preset => preset.id === first[i]!.id);
        expect(sourcePrev).toBeLessThan(sourceCur);
      }
    }
    expect(first[0]).toEqual({
      id: 'btn-primary',
      group: 'button',
      groupLabel: UI_PRESET_GROUP_LABEL.button,
      label: '主按钮',
      desc: '强调操作'
    });
    expect(first[first.length - 1]).toMatchObject({ id: 'tabs-line', group: 'tabs', groupLabel: '页签' });
  });

  it('支持自定义预设与分组顺序，未知分组按名称稳定排序并回退 group 名', () => {
    const custom = [
      { id: 'z-2', group: 'zeta', label: 'Z2', desc: 'd' },
      { id: 'a-1', group: 'alpha', label: 'A1', desc: 'd' },
      { id: 'z-1', group: 'zeta', label: 'Z1', desc: 'd' },
      { id: 'b-1', group: 'beta', label: 'B1', desc: 'd' }
    ];
    const list = listUiPresetsForPrompt(custom, ['beta'], { beta: '测试组' });
    expect(list.map(item => item.id)).toEqual(['b-1', 'a-1', 'z-2', 'z-1']);
    expect(list[0]!.groupLabel).toBe('测试组');
    expect(list[1]!.groupLabel).toBe('alpha');
    expect(list[2]!.groupLabel).toBe('zeta');
  });
});
