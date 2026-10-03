/**
 * 应用面板配置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import AppPanelConfig from '@/views/portal/panel-settings/components/AppPanelConfig.vue';

describe('AppPanelConfig - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { apps: [] };

  it('应该正确挂载组件', () => {
    wrapper = mount(AppPanelConfig, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该渲染应用网格', () => {
    wrapper = mount(AppPanelConfig, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.find('.app-panel').exists()).toBe(true);
  });
});

describe('AppPanelConfig - 应用渲染', () => {
  it('应该正确渲染应用列表', () => {
    const testApps = [
      { id: 1, name: '应用1', icon: 'icon1' },
      { id: 2, name: '应用2', icon: 'icon2' }
    ];
    const wrapper = mount(AppPanelConfig, {
      props: { apps: testApps },
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    expect(wrapper.findAll('.app-item').length).toBe(2);
  });
});

describe('AppPanelConfig - 用户交互', () => {
  it('应该触发应用点击事件', async () => {
    const wrapper = mount(AppPanelConfig, {
      props: { apps: [{ id: 1, name: '应用1' }] },
      global: { stubs: { 'n-card': true, 'n-grid': true, 'n-gi': true } }
    });
    await wrapper.find('.app-item').trigger('click');
    expect(wrapper.emitted('app-click')).toBeTruthy();
  });
});
