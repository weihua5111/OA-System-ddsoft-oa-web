/**
 * 设置列表组件 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import SettingList from '@/views/portal/panel-settings/components/SettingList.vue';

describe('SettingList - 页面加载', () => {
  let wrapper: any;
  const defaultProps = { settings: [], group: 'general' };

  it('应该正确挂载组件', () => {
    wrapper = mount(SettingList, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-switch': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示设置列表', () => {
    wrapper = mount(SettingList, {
      props: defaultProps,
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-switch': true } }
    });
    expect(wrapper.find('.setting-list').exists()).toBe(true);
  });
});

describe('SettingList - 设置渲染', () => {
  it('应该正确渲染设置项', () => {
    const testSettings = [
      { id: 1, name: '设置1', value: true },
      { id: 2, name: '设置2', value: false }
    ];
    const wrapper = mount(SettingList, {
      props: { settings: testSettings, group: 'general' },
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-switch': true } }
    });
    expect(wrapper.findAll('.setting-item').length).toBe(2);
  });
});

describe('SettingList - 用户交互', () => {
  it('应该触发设置变更事件', async () => {
    const wrapper = mount(SettingList, {
      props: { settings: [{ id: 1, name: '设置1', value: true }], group: 'general' },
      global: { stubs: { 'n-card': true, 'n-list': true, 'n-switch': true } }
    });
    await wrapper.find('n-switch').trigger('click');
    expect(wrapper.emitted('setting-change')).toBeTruthy();
  });
});
