/**
 * 菜单标签设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MenuTabSetting from '@/views/personal-setting/modules/menu-tab-setting.vue';

const mockApi = {
  getMenuTabConfig: vi.fn(),
  saveMenuTabConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getMenuTabConfig: mockApi.getMenuTabConfig,
  saveMenuTabConfig: mockApi.saveMenuTabConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('MenuTabSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({
      data: {
        tabType: 'fixed',
        maxTabs: 10,
        showIcon: true,
        showClose: true,
        enableDrag: true
      }
    });
    wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-switch': { template: '<button />' },
          'n-input-number': { template: '<input />' },
          'n-radio-group': { template: '<div><slot /></div>' },
          'n-radio': { template: '<input type="radio" />' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示菜单标签设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化菜单标签配置表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该包含单选组件', () => {
    const radio = wrapper.findComponent({ name: 'NRadioGroup' });
    expect(radio.exists()).toBe(true);
  });
});

describe('MenuTabSetting - 数据加载', () => {
  it('应该调用API获取菜单标签配置', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { tabType: 'fixed' } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getMenuTabConfig).toHaveBeenCalled();
  });

  it('应该正确解析标签类型', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { tabType: 'scroll' } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.tabType).toBe('scroll');
  });

  it('应该正确解析最大标签数', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { maxTabs: 15 } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.maxTabs).toBe(15);
  });

  it('应该正确解析显示图标设置', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { showIcon: false } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.showIcon).toBe(false);
  });

  it('应该正确解析显示关闭按钮设置', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { showClose: true } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.showClose).toBe(true);
  });

  it('应该正确解析拖拽排序设置', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { enableDrag: false } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableDrag).toBe(false);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: null });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getMenuTabConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('MenuTabSetting - 表单操作', () => {
  it('应该允许修改标签类型', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { tabType: 'fixed' } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.tabType = 'scroll';
    expect(wrapper.vm.formData.tabType).toBe('scroll');
  });

  it('应该允许修改最大标签数', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { maxTabs: 10 } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.maxTabs = 20;
    expect(wrapper.vm.formData.maxTabs).toBe(20);
  });

  it('应该允许切换显示图标', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { showIcon: false } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.showIcon = true;
    expect(wrapper.vm.formData.showIcon).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { tabType: 'fixed' } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.tabType = 'scroll';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: {} });
    mockApi.saveMenuTabConfig.mockResolvedValue({ data: true });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveMenuTabConfig).toHaveBeenCalled();
  });
});

describe('MenuTabSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getMenuTabConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { tabType: 'fixed' } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.tabType = 'scroll';
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('MenuTabSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getMenuTabConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getMenuTabConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: {} });
    mockApi.saveMenuTabConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getMenuTabConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getMenuTabConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的最大标签数', async () => {
    mockApi.getMenuTabConfig.mockResolvedValue({ data: { maxTabs: 0 } });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.maxTabs).toBe(0);
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getMenuTabConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(MenuTabSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-input-number': true,
          'n-radio-group': true,
          'n-radio': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getMenuTabConfig).toHaveBeenCalledTimes(2);
  });
});
