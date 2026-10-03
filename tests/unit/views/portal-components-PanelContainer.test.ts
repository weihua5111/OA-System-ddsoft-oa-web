/**
 * 面板容器组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import PanelContainer from '@/views/portal/components/PanelContainer.vue';

describe('PanelContainer - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    panels: []
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(PanelContainer, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染面板容器', () => {
    wrapper = mount(PanelContainer, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.find('.panel-container').exists()).toBe(true);
  });
});

describe('PanelContainer - 面板渲染', () => {
  it('应该正确渲染面板列表', () => {
    const testPanels = [
      { id: 1, title: '面板1', type: 'card' },
      { id: 2, title: '面板2', type: 'chart' }
    ];
    const wrapper = mount(PanelContainer, {
      props: { panels: testPanels },
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.findAll('.panel-item').length).toBe(2);
  });
});

describe('PanelContainer - 用户交互', () => {
  it('应该触发面板点击事件', async () => {
    const testPanels = [{ id: 1, title: '面板1', type: 'card' }];
    const wrapper = mount(PanelContainer, {
      props: { panels: testPanels },
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    await wrapper.find('.panel-item').trigger('click');
    expect(wrapper.emitted('panel-click')).toBeTruthy();
  });
});
