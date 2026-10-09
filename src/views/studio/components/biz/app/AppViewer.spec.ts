/**
 * 20261009-chenweihua
 * AppViewer 双样式渲染回归测试。
 *
 * 锁定 P1-6 修复：gridStyle / listGridStyle 合并为 gridTemplateStyle 后，
 * icon-top 与 icon-left 两种样式仍输出正确列数与 DOM。
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AppViewer from './AppViewer.vue';

const apps = [
  { id: 'a1', name: '流程', url: '/flow', category: '办公' },
  { id: 'a2', name: '审批', url: '/audit', category: '办公' }
];

describe('AppViewer 双样式渲染', () => {
  it('icon-top：渲染宫格单元格，列数来自 cols', () => {
    const wrapper = mount(AppViewer, {
      props: { config: { type: 'app', style: 'icon-top', cols: 3, apps } }
    });
    const grid = wrapper.find('.appv__grid');
    expect(grid.exists()).toBe(true);
    expect(grid.attributes('style')).toContain('repeat(3, 1fr)');
    expect(wrapper.findAll('.appv__cell')).toHaveLength(2);
    expect(wrapper.findAll('.appv__label').map(el => el.text())).toEqual(['流程', '审批']);
  });

  it('icon-left：渲染图文卡片布局', () => {
    const wrapper = mount(AppViewer, {
      props: { config: { type: 'app', style: 'icon-left', itemsPerRow: 2, apps } }
    });
    const list = wrapper.find('.appv__list');
    expect(list.exists()).toBe(true);
    expect(list.attributes('style')).toContain('repeat(2, 1fr)');
    expect(wrapper.findAll('.appv__card')).toHaveLength(2);
    expect(wrapper.find('.appv__info').exists()).toBe(true);
  });
});
