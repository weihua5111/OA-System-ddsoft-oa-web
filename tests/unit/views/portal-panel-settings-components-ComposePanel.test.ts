/**
 * 组合面板组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ComposePanel from '@/views/portal/panel-settings/components/ComposePanel.vue';

describe('ComposePanel - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { panels: [], layout: 'vertical' };

  it('应该正确挂载组件', () => {
    wrapper = mount(ComposePanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-space': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染组合面板', () => {
    wrapper = mount(ComposePanel, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-space': true } }
    });
    expect(wrapper.find('.compose-panel').exists()).toBe(true);
  });
});

describe('ComposePanel - 面板组合', () => {
  it('应该正确渲染子面板', () => {
    const testPanels = [
      { id: 1, type: 'calendar', title: '日历' },
      { id: 2, type: 'todo', title: '待办' }
    ];
    const wrapper = mount(ComposePanel, {
      props: { panels: testPanels, layout: 'vertical' },
      global: { stubs: { 'n-card': true, 'n-space': true } }
    });
    expect(wrapper.findAll('.sub-panel').length).toBe(2);
  });
});

describe('ComposePanel - 用户交互', () => {
  it('应该触发面板移除事件', async () => {
    const wrapper = mount(ComposePanel, {
      props: { panels: [{ id: 1, type: 'calendar' }], layout: 'vertical' },
      global: { stubs: { 'n-card': true, 'n-space': true } }
    });
    await wrapper.find('.remove-btn').trigger('click');
    expect(wrapper.emitted('panel-remove')).toBeTruthy();
  });
});
