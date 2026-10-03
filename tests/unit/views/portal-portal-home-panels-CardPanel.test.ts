/**
 * 卡片面板组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import CardPanel from '@/views/portal/portal-home/panels/CardPanel.vue';

describe('CardPanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { cards: [], columns: 4 };

  it('应该正确挂载组件', () => {
    wrapper = mount(CardPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染卡片网格', () => {
    wrapper = mount(CardPanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.find('.card-grid').exists()).toBe(true);
  });
});

describe('CardPanel - 卡片渲染', () => {
  it('应该正确渲染卡片列表', () => {
    const testCards = [
      { id: 1, title: '卡片1', icon: 'icon1' },
      { id: 2, title: '卡片2', icon: 'icon2' }
    ];
    const wrapper = mount(CardPanel, {
      props: { cards: testCards, columns: 4 },
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.findAll('.card-item').length).toBe(2);
  });
});

describe('CardPanel - 用户交互', () => {
  it('应该触发卡片点击事件', async () => {
    const wrapper = mount(CardPanel, {
      props: { cards: [{ id: 1, title: '卡片1' }], columns: 4 },
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    await wrapper.find('.card-item').trigger('click');
    expect(wrapper.emitted('card-click')).toBeTruthy();
  });
});
