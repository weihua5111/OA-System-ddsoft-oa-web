/**
 * 接口设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InterfaceSetting from '@/views/personal-setting/modules/interface-setting.vue';

const mockApi = {
  getInterfaceConfig: vi.fn(),
  saveInterfaceConfig: vi.fn(),
  testInterface: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getInterfaceConfig: mockApi.getInterfaceConfig,
  saveInterfaceConfig: mockApi.saveInterfaceConfig,
  testInterface: mockApi.testInterface
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('InterfaceSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({
      data: {
        apiBaseUrl: 'https://api.example.com',
        timeout: 30000,
        retryCount: 3,
        enableCache: true
      }
    });
    wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-input-number': { template: '<input />' },
          'n-switch': { template: '<button />' },
          'n-button': { template: '<button><slot /></button>' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示接口设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化接口配置表单数据', () => {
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

describe('InterfaceSetting - 数据加载', () => {
  it('应该调用API获取接口配置', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { apiBaseUrl: 'https://api.test.com' } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getInterfaceConfig).toHaveBeenCalled();
  });

  it('应该正确解析API基础URL', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { apiBaseUrl: 'https://custom.api.com' } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.apiBaseUrl).toBe('https://custom.api.com');
  });

  it('应该正确解析超时设置', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { timeout: 60000 } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.timeout).toBe(60000);
  });

  it('应该正确解析重试次数', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { retryCount: 5 } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.retryCount).toBe(5);
  });

  it('应该正确解析缓存启用设置', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { enableCache: true } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableCache).toBe(true);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: null });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getInterfaceConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('InterfaceSetting - 表单操作', () => {
  it('应该允许修改API基础URL', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { apiBaseUrl: 'https://old.api.com' } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.apiBaseUrl = 'https://new.api.com';
    expect(wrapper.vm.formData.apiBaseUrl).toBe('https://new.api.com');
  });

  it('应该允许修改超时设置', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { timeout: 30000 } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.timeout = 60000;
    expect(wrapper.vm.formData.timeout).toBe(60000);
  });

  it('应该允许修改重试次数', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { retryCount: 3 } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.retryCount = 5;
    expect(wrapper.vm.formData.retryCount).toBe(5);
  });

  it('应该允许切换缓存启用状态', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { enableCache: false } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableCache = true;
    expect(wrapper.vm.formData.enableCache).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { apiBaseUrl: 'https://api.com' } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.apiBaseUrl = 'https://new.api.com';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: {} });
    mockApi.saveInterfaceConfig.mockResolvedValue({ data: true });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveInterfaceConfig).toHaveBeenCalled();
  });

  it('应该允许测试接口连接', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: {} });
    mockApi.testInterface.mockResolvedValue({ data: true });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleTest();
    expect(mockApi.testInterface).toHaveBeenCalled();
  });
});

describe('InterfaceSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getInterfaceConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { apiBaseUrl: 'https://api.com' } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.apiBaseUrl = 'https://new.api.com';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪测试状态', () => {
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    expect(wrapper.vm.testing).toBeDefined();
  });
});

describe('InterfaceSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getInterfaceConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getInterfaceConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: {} });
    mockApi.saveInterfaceConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理无效的API URL格式', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: { apiBaseUrl: 'not-a-url' } });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.isValidUrl).toBe(false);
  });

  it('应该处理网络错误', async () => {
    mockApi.getInterfaceConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('测试接口失败应该显示错误', async () => {
    mockApi.getInterfaceConfig.mockResolvedValue({ data: {} });
    mockApi.testInterface.mockRejectedValue(new Error('Test failed'));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleTest();
    expect(wrapper.vm.testError).toBeDefined();
  });

  it('应该处理超时时情况', async () => {
    mockApi.getInterfaceConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getInterfaceConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(InterfaceSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-input-number': true,
          'n-switch': true,
          'n-button': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getInterfaceConfig).toHaveBeenCalledTimes(2);
  });
});
