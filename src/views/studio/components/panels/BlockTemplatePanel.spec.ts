/**
 * 20261227（STUDIO-AI-05-WP1）
 * Block 模板面板单测：渲染 ≥30 项、分类筛选、缩略图预览结构、点击插入事件携带合法 Block。
 */

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { BLOCK_LIBRARY, type BlockLibraryItem } from '../../templates/blockLibrary';
import BlockTemplatePanel from './BlockTemplatePanel.vue';

describe('BlockTemplatePanel', () => {
  it('渲染全部 ≥30 个 Block 卡片、分类筛选可切换、缩略图预览结构非空', async () => {
    const wrapper = mount(BlockTemplatePanel);
    expect(wrapper.find('[data-panel="block-templates"]').exists()).toBe(true);
    expect(BLOCK_LIBRARY.length).toBeGreaterThanOrEqual(30);
    const cards = wrapper.findAll('[data-block-id]');
    expect(cards).toHaveLength(BLOCK_LIBRARY.length);
    expect(wrapper.findAll('.studio-block-card__region').length).toBeGreaterThan(0);

    // 分类筛选：切到 kpi 后只保留 kpi 分类 Block
    await wrapper.find('[data-category="kpi"]').trigger('click');
    const kpiIds = wrapper.findAll('[data-block-id]').map(card => card.attributes('data-block-id'));
    expect(kpiIds).toEqual(BLOCK_LIBRARY.filter(item => item.category === 'kpi').map(item => item.id));

    // 切回全部恢复完整列表
    await wrapper.find('[data-category="all"]').trigger('click');
    expect(wrapper.findAll('[data-block-id]')).toHaveLength(BLOCK_LIBRARY.length);
    wrapper.unmount();
  });

  it('点击插入触发 insert 事件并传入合法 Block（build 可生成节点）', async () => {
    const wrapper = mount(BlockTemplatePanel);
    const expected = BLOCK_LIBRARY.find(item => item.id === 'block-login-card')!;
    await wrapper.find('[data-block-insert="block-login-card"]').trigger('click');
    const events = wrapper.emitted('insert');
    expect(events).toBeTruthy();
    expect(events).toHaveLength(1);
    const payload = events![0]![0] as BlockLibraryItem;
    expect(payload.id).toBe(expected.id);
    expect(payload.dependencies).toEqual(expected.dependencies);
    const nodes = payload.build(0, 0);
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node.id).toBeTruthy();
      expect(node.type).toBeTruthy();
      expect(node.width).toBeGreaterThan(0);
      expect(node.height).toBeGreaterThan(0);
    }
    wrapper.unmount();
  });
});
