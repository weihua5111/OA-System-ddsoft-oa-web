/**
 * PC配置设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PcConfigSetting from '@/views/personal-setting/modules/pc-config-setting.vue';

const mockApi = {
  getPcConfig: vi.fn(),
  savePcConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getPcConfig: mockApi.getPcConfig,
  savePcConfig: mockApi.savePcConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('PcConfigSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getPcConfig.mockResolvedValue({
      data: {
        enableAutoStart: true,
        enableMinimizeToTray: false,
        enableShortcutKey: true,
        shortcutKey: 'Ctrl+Shift+F',
        cacheSize: 500,
        autoClearCache: true
      }
    });
    wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-switch': { template: '<button />' },
          'n-input-number': { template: '<input />' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示PC配置设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化PC配置表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该包含开关组件', () => {
    const switchComponent = wrapper.findComponent({ name: 'NSwitch' });
    expect(switchComponent.exists()).toBe(true);
  });
});

describe('PcConfigSetting - 数据加载', () => {
  it('应该调用API获取PC配置', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { enableAutoStart: true } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getPcConfig).toHaveBeenCalled();
  });

  it('应该正确解析自动启动设置', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { enableAutoStart: true } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableAutoStart).toBe(true);
  });

  it('应该正确解析最小化到托盘设置', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { enableMinimizeToTray: true } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableMinimizeToTray).toBe(true);
  });

  it('应该正确解析快捷键设置', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { enableShortcutKey: true, shortcutKey: 'Ctrl+Alt+S' } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.shortcutKey).toBe('Ctrl+Alt+S');
  });

  it('应该正确解析缓存大小', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { cacheSize: 1024 } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.cacheSize).toBe(1024);
  });

  it('应该正确解析自动清理缓存设置', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { autoClearCache: false } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.autoClearCache).toBe(false);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: null });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getPcConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('PcConfigSetting - 表单操作', () => {
  it('应该允许切换自动启动', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { enableAutoStart: false } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableAutoStart = true;
    expect(wrapper.vm.formData.enableAutoStart).toBe(true);
  });

  it('应该允许修改快捷键', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { shortcutKey: 'Ctrl+Shift+F' } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.shortcutKey = 'Ctrl+Shift+G';
    expect(wrapper.vm.formData.shortcutKey).toBe('Ctrl+Shift+G');
  });

  it('应该允许修改缓存大小', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { cacheSize: 500 } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.cacheSize = 1000;
    expect(wrapper.vm.formData.cacheSize).toBe(1000);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { enableAutoStart: true } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableAutoStart = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: {} });
    mockApi.savePcConfig.mockResolvedValue({ data: true });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.savePcConfig).toHaveBeenCalled();
  });
});

describe('PcConfigSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getPcConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: { enableAutoStart: true } });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableAutoStart = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('PcConfigSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getPcConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getPcConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getPcConfig.mockResolvedValue({ data: {} });
    mockApi.savePcConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getPcConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getPcConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getPcConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(PcConfigSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getPcConfig).toHaveBeenCalledTimes(2);
  });
});
