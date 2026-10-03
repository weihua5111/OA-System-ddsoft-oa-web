/**
 * 市场配置设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MarketConfigSetting from '@/views/personal-setting/modules/market-config-setting.vue';

const mockApi = {
  getMarketConfig: vi.fn(),
  saveMarketConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getMarketConfig: mockApi.getMarketConfig,
  saveMarketConfig: mockApi.saveMarketConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('MarketConfigSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getMarketConfig.mockResolvedValue({
      data: {
        marketEnabled: true,
        marketUrl: 'https://market.example.com',
        apiKey: 'key-xxx',
        autoSync: false,
        syncInterval: 3600
      }
    });
    wrapper = mount(MarketConfigSetting, {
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

  it('应该显示市场配置设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化市场配置表单数据', () => {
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

describe('MarketConfigSetting - 数据加载', () => {
  it('应该调用API获取市场配置', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { marketEnabled: true } });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(mockApi.getMarketConfig).toHaveBeenCalled();
  });

  it('应该正确解析市场启用状态', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { marketEnabled: true } });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(wrapper.vm.formData.marketEnabled).toBe(true);
  });

  it('应该正确解析市场URL', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { marketUrl: 'https://custom.market.com' } });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(wrapper.vm.formData.marketUrl).toBe('https://custom.market.com');
  });

  it('应该正确解析API密钥', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { apiKey: 'my-key' } });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(wrapper.vm.formData.apiKey).toBe('my-key');
  });

  it('应该正确解析自动同步设置', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { autoSync: true } });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(wrapper.vm.formData.autoSync).toBe(true);
  });

  it('应该正确解析同步间隔', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { syncInterval: 7200 } });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(wrapper.vm.formData.syncInterval).toBe(7200);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: null });
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(MarketConfigSetting, {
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

describe('MarketConfigSetting - 表单操作', () => {
  it('应该允许切换市场启用状态', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { marketEnabled: false } });
    const wrapper = mount(MarketConfigSetting, {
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
    wrapper.vm.formData.marketEnabled = true;
    expect(wrapper.vm.formData.marketEnabled).toBe(true);
  });

  it('应该允许修改市场URL', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { marketUrl: 'https://old.market.com' } });
    const wrapper = mount(MarketConfigSetting, {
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
    wrapper.vm.formData.marketUrl = 'https://new.market.com';
    expect(wrapper.vm.formData.marketUrl).toBe('https://new.market.com');
  });

  it('应该允许修改API密钥', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { apiKey: 'old-key' } });
    const wrapper = mount(MarketConfigSetting, {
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
    wrapper.vm.formData.apiKey = 'new-key';
    expect(wrapper.vm.formData.apiKey).toBe('new-key');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: { marketEnabled: true } });
    const wrapper = mount(MarketConfigSetting, {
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
    wrapper.vm.formData.marketEnabled = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getMarketConfig.mockResolvedValue({ data: {} });
    mockApi.saveMarketConfig.mockResolvedValue({ data: true });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(mockApi.saveMarketConfig).toHaveBeenCalled();
  });
});

describe('MarketConfigSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockResolvedValue({ data: { marketEnabled: true } });
    const wrapper = mount(MarketConfigSetting, {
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
    wrapper.vm.formData.marketEnabled = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('MarketConfigSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getMarketConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockResolvedValue({ data: {} });
    mockApi.saveMarketConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(MarketConfigSetting, {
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
    mockApi.getMarketConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(MarketConfigSetting, {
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
    expect(mockApi.getMarketConfig).toHaveBeenCalledTimes(2);
  });
});
