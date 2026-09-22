/**
 * 组件预设 / 页面模板单测。20260922-chenweihua
 */
import { describe, expect, it } from 'vitest';
import { groupUiComponentPresets, UI_COMPONENT_PRESETS, UI_PRESET_GROUP_ORDER } from './uiPresets';
import { PAGE_TEMPLATES } from './pageTemplates';
import { nodesBounds } from './apply';

describe('uiPresets', () => {
  it('五组均有预设且 id 唯一', () => {
    const groups = groupUiComponentPresets();
    expect(groups.map(g => g.group)).toEqual([...UI_PRESET_GROUP_ORDER]);
    const ids = UI_COMPONENT_PRESETS.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('每个预设 build 至少产出一个带几何的节点', () => {
    for (const preset of UI_COMPONENT_PRESETS) {
      const nodes = preset.build(10, 20);
      expect(nodes.length).toBeGreaterThan(0);
      for (const node of nodes) {
        expect(node.id).toBeTruthy();
        expect(node.width).toBeGreaterThan(0);
        expect(node.height).toBeGreaterThan(0);
      }
    }
  });
});

describe('pageTemplates', () => {
  it('五套页面模板齐全且 id 唯一', () => {
    expect(PAGE_TEMPLATES.map(t => t.id).sort()).toEqual(
      ['page-dashboard', 'page-detail', 'page-form', 'page-list', 'page-login'].sort()
    );
  });

  it('build 产出含 frame 的有效包围盒', () => {
    for (const page of PAGE_TEMPLATES) {
      const nodes = page.build(0, 0);
      expect(nodes.some(n => n.type === 'frame')).toBe(true);
      const box = nodesBounds(nodes);
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThan(100);
      expect(box!.height).toBeGreaterThan(100);
    }
  });
});
