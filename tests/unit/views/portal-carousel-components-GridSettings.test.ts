/**
 * 网格设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import GridSettings from '@/views/portal/carousel/components/GridSettings.vue';

describe('GridSettings - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    settings: {
      columns: 4,
      gap: 16,
      autoPlay: true
    }
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(GridSettings, {
      props: defaultProps,
      global: { stubs: { 'n-form': true, 'n-form-item': true, 'n-input-number': true, 'n-switch': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示设置表单', () => {
    wrapper = mount(GridSettings, {
      props: defaultProps,
      global: { stubs: { 'n-form': true, 'n-form-item': true, 'n-input-number': true, 'n-switch': true } }
    });
    expect(wrapper.find('n-form').exists()).toBe(true);
  });
});

describe('GridSettings - 设置操作', () => {
  it('应该允许修改列数', async () => {
    const wrapper = mount(GridSettings, {
      props: {
        settings: {
          columns: 4,
          gap: 16,
          autoPlay: true
        }
      },
      global: { stubs: { 'n-form': true, 'n-form-item': true, 'n-input-number': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.localSettings.columns = 6;
    expect(wrapper.vm.localSettings.columns).toBe(6);
  });

  it('应该允许修改间距', async () => {
    const wrapper = mount(GridSettings, {
      props: {
        settings: {
          columns: 4,
          gap: 16,
          autoPlay: true
        }
      },
      global: { stubs: { 'n-form': true, 'n-form-item': true, 'n-input-number': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.localSettings.gap = 24;
    expect(wrapper.vm.localSettings.gap).toBe(24);
  });

  it('应该允许切换自动播放', async () => {
    const wrapper = mount(GridSettings, {
      props: {
        settings: {
          columns: 4,
          gap: 16,
          autoPlay: true
        }
      },
      global: { stubs: { 'n-form': true, 'n-form-item': true, 'n-input-number': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.localSettings.autoPlay = false;
    expect(wrapper.vm.localSettings.autoPlay).toBe(false);
  });
});

describe('GridSettings - 状态管理', () => {
  it('应该保存设置', async () => {
    const wrapper = mount(GridSettings, {
      props: {
        settings: {
          columns: 4,
          gap: 16,
          autoPlay: true
        }
      },
      global: { stubs: { 'n-form': true, 'n-form-item': true, 'n-input-number': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });

  it('应该重置设置', async () => {
    const wrapper = mount(GridSettings, {
      props: {
        settings: {
          columns: 4,
          gap: 16,
          autoPlay: true
        }
      },
      global: { stubs: { 'n-form': true, 'n-form-item': true, 'n-input-number': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.handleReset();
    expect(wrapper.vm.localSettings).toEqual(wrapper.vm.defaultSettings);
  });
});
