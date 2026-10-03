/**
 * FA应用设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FaAppSetting from '@/views/personal-setting/modules/fa-app-setting.vue';

const mockApi = {
  getFaAppConfig: vi.fn(),
  saveFaAppConfig: vi.fn(),
  getFaAppList: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getFaAppConfig: mockApi.getFaAppConfig,
  saveFaAppConfig: mockApi.saveFaAppConfig,
  getFaAppList: mockApi.getFaAppList
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('FaAppSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getFaAppConfig.mockResolvedValue({
      data: {
        enabled: true,
        appId: 'fa-app-123',
        appSecret: 'secret-xxx',
        apiEndpoint: 'https://api.fa.com',
        syncInterval: 300
      }
    });
    wrapper = mount(FaAppSetting, {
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

  it('应该显示FA应用设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化FA应用配置数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.appId).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该包含启用开关', () => {
    const switchComponent = wrapper.findComponent({ name: 'NSwitch' });
    expect(switchComponent.exists()).toBe(true);
  });

  it('应该显示应用ID输入框', () => {
    const input = wrapper.find('input');
    expect(input.exists()).toBe(true);
  });
});

describe('FaAppSetting - 数据加载', () => {
  it('应该调用API获取FA应用配置', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(FaAppSetting, {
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
    expect(mockApi.getFaAppConfig).toHaveBeenCalled();
  });

  it('应该正确解析启用状态', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该正确解析应用ID', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appId: 'fa-app-456' } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.appId).toBe('fa-app-456');
  });

  it('应该正确解析应用密钥', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appSecret: 'my-secret' } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.appSecret).toBe('my-secret');
  });

  it('应该正确解析API端点', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { apiEndpoint: 'https://custom.api.com' } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.apiEndpoint).toBe('https://custom.api.com');
  });

  it('应该正确解析同步间隔', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { syncInterval: 600 } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.syncInterval).toBe(600);
  });

  it('应该处理禁用状态的配置', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.enabled).toBe(false);
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: null });
    const wrapper = mount(FaAppSetting, {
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
    mockApi.getFaAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(FaAppSetting, {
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

  it('应该处理完整的配置对象', async () => {
    const config = {
      enabled: true,
      appId: 'test-app',
      appSecret: 'test-secret',
      apiEndpoint: 'https://test.api.com',
      syncInterval: 300
    };
    mockApi.getFaAppConfig.mockResolvedValue({ data: config });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData).toMatchObject(config);
  });
});

describe('FaAppSetting - 表单操作', () => {
  it('应该允许修改启用状态', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该允许修改应用ID', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appId: 'old-app' } });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.formData.appId = 'new-app';
    expect(wrapper.vm.formData.appId).toBe('new-app');
  });

  it('应该允许修改应用密钥', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appSecret: 'old-secret' } });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.formData.appSecret = 'new-secret';
    expect(wrapper.vm.formData.appSecret).toBe('new-secret');
  });

  it('应该允许修改API端点', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { apiEndpoint: 'https://old.api.com' } });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.formData.apiEndpoint = 'https://new.api.com';
    expect(wrapper.vm.formData.apiEndpoint).toBe('https://new.api.com');
  });

  it('应该允许修改同步间隔', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { syncInterval: 300 } });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.formData.syncInterval = 600;
    expect(wrapper.vm.formData.syncInterval).toBe(600);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appId: 'app' } });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.formData.appId = 'new-app';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveFaAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(FaAppSetting, {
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
    expect(mockApi.saveFaAppConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appId: 'app' } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该测试API连接', () => {
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.testConnection).toBeDefined();
  });

  it('应该验证API端点格式', () => {
    const wrapper = mount(FaAppSetting, {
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
    const result = wrapper.vm.validateEndpoint('https://api.example.com');
    expect(typeof result).toBe('boolean');
  });
});

describe('FaAppSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getFaAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(FaAppSetting, {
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

  it('保存成功后应该重置状态', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveFaAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appId: 'app' } });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.formData.appId = 'new-app';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { appId: 'original-app' };
    mockApi.getFaAppConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('应该处理保存中的状态', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveFaAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(FaAppSetting, {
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
    wrapper.vm.handleSave();
    expect(wrapper.vm.saving).toBe(true);
  });

  it('应该追踪连接测试状态', () => {
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.testing).toBeDefined();
  });

  it('组件卸载应该清理状态', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(FaAppSetting, {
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
    wrapper.unmount();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('FaAppSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getFaAppConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(FaAppSetting, {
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
    mockApi.getFaAppConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(FaAppSetting, {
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
    mockApi.getFaAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveFaAppConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(FaAppSetting, {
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
    mockApi.getFaAppConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(FaAppSetting, {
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
    mockApi.getFaAppConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(FaAppSetting, {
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

  it('应该处理无效的API端点格式', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { apiEndpoint: 'not-a-url' } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.isValidEndpoint).toBe(false);
  });

  it('应该处理缺失的必要字段', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { appId: null } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.appId).toBeNull();
  });

  it('应该处理无效的同步间隔值', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: { syncInterval: -100 } });
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.formData.syncInterval).toBe(-100);
  });

  it('连接测试失败应该显示错误', async () => {
    mockApi.getFaAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveFaAppConfig.mockRejectedValue(new Error('Test failed'));
    const wrapper = mount(FaAppSetting, {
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
    expect(wrapper.vm.testError).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getFaAppConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(FaAppSetting, {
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
    expect(mockApi.getFaAppConfig).toHaveBeenCalledTimes(2);
  });
});
