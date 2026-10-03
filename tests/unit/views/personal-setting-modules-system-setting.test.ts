/**
 * 系统设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SystemSetting from '@/views/personal-setting/modules/system-setting.vue';

const mockApi = {
  getSystemConfig: vi.fn(),
  saveSystemConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getSystemConfig: mockApi.getSystemConfig,
  saveSystemConfig: mockApi.saveSystemConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('SystemSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getSystemConfig.mockResolvedValue({
      data: {
        systemName: 'My System',
        version: '1.0.0',
        enableDebug: false,
        logLevel: 'info',
        maintenanceMode: false
      }
    });
    wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-select': { template: '<select><slot /></select>' },
          'n-switch': { template: '<button />' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示系统设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化系统配置表单数据', () => {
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

describe('SystemSetting - 数据加载', () => {
  it('应该调用API获取系统配置', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { systemName: 'My System' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getSystemConfig).toHaveBeenCalled();
  });

  it('应该正确解析系统名称', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { systemName: 'New System' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.systemName).toBe('New System');
  });

  it('应该正确解析版本号', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { version: '2.0.0' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.version).toBe('2.0.0');
  });

  it('应该正确解析调试模式设置', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { enableDebug: true } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableDebug).toBe(true);
  });

  it('应该正确解析日志级别', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { logLevel: 'debug' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.logLevel).toBe('debug');
  });

  it('应该正确解析维护模式设置', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { maintenanceMode: true } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.maintenanceMode).toBe(true);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: null });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getSystemConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('SystemSetting - 表单操作', () => {
  it('应该允许修改系统名称', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { systemName: 'Old System' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.systemName = 'New System';
    expect(wrapper.vm.formData.systemName).toBe('New System');
  });

  it('应该允许切换调试模式', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { enableDebug: false } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableDebug = true;
    expect(wrapper.vm.formData.enableDebug).toBe(true);
  });

  it('应该允许修改日志级别', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { logLevel: 'info' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.logLevel = 'warn';
    expect(wrapper.vm.formData.logLevel).toBe('warn');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { systemName: 'System' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.systemName = 'New System';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: {} });
    mockApi.saveSystemConfig.mockResolvedValue({ data: true });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveSystemConfig).toHaveBeenCalled();
  });
});

describe('SystemSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getSystemConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: { systemName: 'System' } });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.systemName = 'New System';
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('SystemSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getSystemConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getSystemConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getSystemConfig.mockResolvedValue({ data: {} });
    mockApi.saveSystemConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getSystemConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getSystemConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getSystemConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(SystemSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getSystemConfig).toHaveBeenCalledTimes(2);
  });
});
