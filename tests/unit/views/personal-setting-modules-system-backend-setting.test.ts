/**
 * 系统后端设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SystemBackendSetting from '@/views/personal-setting/modules/system-backend-setting.vue';

const mockApi = {
  getSystemBackendConfig: vi.fn(),
  saveSystemBackendConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getSystemBackendConfig: mockApi.getSystemBackendConfig,
  saveSystemBackendConfig: mockApi.saveSystemBackendConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('SystemBackendSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({
      data: {
        backendUrl: 'https://api.example.com',
        timeout: 30000,
        retryEnabled: true,
        retryCount: 3,
        enableCache: true
      }
    });
    wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-input-number': { template: '<input />' },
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

  it('应该显示系统后端设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化系统后端配置表单数据', () => {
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

describe('SystemBackendSetting - 数据加载', () => {
  it('应该调用API获取系统后端配置', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { backendUrl: 'https://api.test.com' } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getSystemBackendConfig).toHaveBeenCalled();
  });

  it('应该正确解析后端URL', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { backendUrl: 'https://custom.backend.com' } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.backendUrl).toBe('https://custom.backend.com');
  });

  it('应该正确解析超时设置', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { timeout: 60000 } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.timeout).toBe(60000);
  });

  it('应该正确解析重试启用设置', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { retryEnabled: true } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.retryEnabled).toBe(true);
  });

  it('应该正确解析重试次数', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { retryCount: 5 } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.retryCount).toBe(5);
  });

  it('应该正确解析缓存启用设置', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { enableCache: true } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableCache).toBe(true);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: null });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getSystemBackendConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('SystemBackendSetting - 表单操作', () => {
  it('应该允许修改后端URL', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { backendUrl: 'https://old.backend.com' } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.backendUrl = 'https://new.backend.com';
    expect(wrapper.vm.formData.backendUrl).toBe('https://new.backend.com');
  });

  it('应该允许修改超时设置', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { timeout: 30000 } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.timeout = 60000;
    expect(wrapper.vm.formData.timeout).toBe(60000);
  });

  it('应该允许切换重试启用状态', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { retryEnabled: false } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.retryEnabled = true;
    expect(wrapper.vm.formData.retryEnabled).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { backendUrl: 'https://api.com' } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.backendUrl = 'https://new.api.com';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: {} });
    mockApi.saveSystemBackendConfig.mockResolvedValue({ data: true });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveSystemBackendConfig).toHaveBeenCalled();
  });
});

describe('SystemBackendSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getSystemBackendConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { backendUrl: 'https://api.com' } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.backendUrl = 'https://new.api.com';
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('SystemBackendSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getSystemBackendConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getSystemBackendConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: {} });
    mockApi.saveSystemBackendConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getSystemBackendConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getSystemBackendConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的后端URL格式', async () => {
    mockApi.getSystemBackendConfig.mockResolvedValue({ data: { backendUrl: 'not-a-url' } });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.backendUrl).toBe('not-a-url');
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getSystemBackendConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(SystemBackendSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getSystemBackendConfig).toHaveBeenCalledTimes(2);
  });
});
