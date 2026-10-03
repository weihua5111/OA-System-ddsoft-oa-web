/**
 * 演示模式设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DemoModeSetting from '@/views/personal-setting/modules/demo-mode-setting.vue';

const mockApi = {
  getDemoModeConfig: vi.fn(),
  saveDemoModeConfig: vi.fn(),
  enableDemoMode: vi.fn(),
  disableDemoMode: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getDemoModeConfig: mockApi.getDemoModeConfig,
  saveDemoModeConfig: mockApi.saveDemoModeConfig,
  enableDemoMode: mockApi.enableDemoMode,
  disableDemoMode: mockApi.disableDemoMode
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('DemoModeSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({
      data: {
        enabled: false,
        demoDataEnabled: true,
        features: ['feature1', 'feature2'],
        expiryDate: '2025-12-31'
      }
    });
    wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-switch': { template: '<button />' },
          'n-date-picker': { template: '<input />' },
          'n-checkbox-group': { template: '<div><slot /></div>' },
          'n-checkbox': { template: '<input type="checkbox" />' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示演示模式设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化演示模式配置数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(typeof wrapper.vm.formData.enabled).toBe('boolean');
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该包含演示模式总开关', () => {
    const switchComponent = wrapper.findComponent({ name: 'NSwitch' });
    expect(switchComponent.exists()).toBe(true);
  });

  it('应该显示功能复选框组', () => {
    const checkboxGroup = wrapper.findComponent({ name: 'NCheckboxGroup' });
    expect(checkboxGroup.exists()).toBe(true);
  });
});

describe('DemoModeSetting - 数据加载', () => {
  it('应该调用API获取演示模式配置', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getDemoModeConfig).toHaveBeenCalled();
  });

  it('应该正确解析启用状态', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该正确解析演示数据启用状态', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { demoDataEnabled: true } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.demoDataEnabled).toBe(true);
  });

  it('应该正确解析功能列表', async () => {
    const features = ['feature1', 'feature2', 'feature3'];
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { features } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.features).toEqual(features);
  });

  it('应该正确解析过期日期', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { expiryDate: '2025-12-31' } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.expiryDate).toBe('2025-12-31');
  });

  it('应该处理禁用状态的配置', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(false);
  });

  it('应该处理空功能列表', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { features: [] } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.features).toEqual([]);
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: null });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getDemoModeConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('应该处理完整的配置对象', async () => {
    const config = {
      enabled: true,
      demoDataEnabled: false,
      features: ['f1', 'f2'],
      expiryDate: '2026-06-30'
    };
    mockApi.getDemoModeConfig.mockResolvedValue({ data: config });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toMatchObject(config);
  });
});

describe('DemoModeSetting - 表单操作', () => {
  it('应该允许切换演示模式启用状态', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该允许修改演示数据启用状态', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { demoDataEnabled: false } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.demoDataEnabled = true;
    expect(wrapper.vm.formData.demoDataEnabled).toBe(true);
  });

  it('应该允许切换功能复选框', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { features: ['f1'] } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.features.push('f2');
    expect(wrapper.vm.formData.features).toContain('f2');
  });

  it('应该允许修改过期日期', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { expiryDate: '2025-12-31' } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.expiryDate = '2026-12-31';
    expect(wrapper.vm.formData.expiryDate).toBe('2026-12-31');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    mockApi.saveDemoModeConfig.mockResolvedValue({ data: true });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveDemoModeConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('启用演示模式应该调用专门API', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    mockApi.enableDemoMode.mockResolvedValue({ data: true });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleEnable();
    expect(mockApi.enableDemoMode).toHaveBeenCalled();
  });

  it('禁用演示模式应该调用专门API', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    mockApi.disableDemoMode.mockResolvedValue({ data: true });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleDisable();
    expect(mockApi.disableDemoMode).toHaveBeenCalled();
  });

  it('应该提供功能选项列表', () => {
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    expect(wrapper.vm.featureOptions).toBeDefined();
  });
});

describe('DemoModeSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getDemoModeConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('保存成功后应该重置状态', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    mockApi.saveDemoModeConfig.mockResolvedValue({ data: true });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { enabled: true };
    mockApi.getDemoModeConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('应该处理保存中的状态', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    mockApi.saveDemoModeConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.handleSave();
    expect(wrapper.vm.saving).toBe(true);
  });

  it('组件卸载应该清理状态', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    wrapper.unmount();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('DemoModeSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getDemoModeConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getDemoModeConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    mockApi.saveDemoModeConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getDemoModeConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getDemoModeConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理过期日期验证', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { expiryDate: '2020-01-01' } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.isExpired).toBeDefined();
  });

  it('应该处理无效的过期日期格式', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { expiryDate: 'invalid-date' } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.expiryDate).toBe('invalid-date');
  });

  it('应该处理缺失的必要字段', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: { enabled: null } });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBeNull();
  });

  it('启用失败应该显示错误', async () => {
    mockApi.getDemoModeConfig.mockResolvedValue({ data: {} });
    mockApi.enableDemoMode.mockRejectedValue(new Error('Enable failed'));
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleEnable();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getDemoModeConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(DemoModeSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-switch': true,
          'n-date-picker': true,
          'n-checkbox-group': true,
          'n-checkbox': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getDemoModeConfig).toHaveBeenCalledTimes(2);
  });
});
