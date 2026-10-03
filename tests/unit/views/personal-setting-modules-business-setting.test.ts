/**
 * 业务设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BusinessSetting from '@/views/personal-setting/modules/business-setting.vue';

const mockApi = {
  getBusinessConfig: vi.fn(),
  saveBusinessConfig: vi.fn(),
  getBusinessList: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getBusinessConfig: mockApi.getBusinessConfig,
  saveBusinessConfig: mockApi.saveBusinessConfig,
  getBusinessList: mockApi.getBusinessList
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('BusinessSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getBusinessConfig.mockResolvedValue({
      data: {
        businessType: 'default',
        enabled: true,
        settings: {}
      }
    });
    wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-switch': { template: '<button />' },
          'n-select': { template: '<select><slot /></select>' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示业务设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化业务配置表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.businessType).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该显示业务类型选择器', () => {
    const select = wrapper.findComponent({ name: 'NSelect' });
    expect(select.exists()).toBe(true);
  });

  it('应该包含启用开关', () => {
    const switchComponent = wrapper.findComponent({ name: 'NSwitch' });
    expect(switchComponent.exists()).toBe(true);
  });
});

describe('BusinessSetting - 数据加载', () => {
  it('应该调用API获取业务配置', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'type1' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getBusinessConfig).toHaveBeenCalled();
  });

  it('应该正确解析业务类型', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'enterprise' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.businessType).toBe('enterprise');
  });

  it('应该正确解析启用状态', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该正确解析业务设置', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { settings: { key: 'value' } } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.settings).toEqual({ key: 'value' });
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: null });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该加载业务类型列表', async () => {
    mockApi.getBusinessList.mockResolvedValue({ data: [{ label: 'Type1', value: 'type1' }] });
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getBusinessList).toHaveBeenCalled();
  });

  it('应该处理业务列表数据', async () => {
    const businessList = [
      { label: '企业版', value: 'enterprise' },
      { label: '个人版', value: 'personal' }
    ];
    mockApi.getBusinessList.mockResolvedValue({ data: businessList });
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.businessList).toEqual(businessList);
  });

  it('应该处理禁用状态的业务配置', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(false);
  });

  it('应该处理复杂的业务设置', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({
      data: {
        settings: {
          feature1: true,
          feature2: 'option',
          feature3: 100
        }
      }
    });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.settings.feature1).toBe(true);
  });

  it('应该处理嵌套的业务配置', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({
      data: {
        settings: {
          nested: {
            level1: {
              level2: 'deep value'
            }
          }
        }
      }
    });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.settings.nested.level1.level2).toBe('deep value');
  });
});

describe('BusinessSetting - 表单操作', () => {
  it('应该允许修改业务类型', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'type1' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.businessType = 'type2';
    expect(wrapper.vm.formData.businessType).toBe('type2');
  });

  it('应该允许切换启用状态', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该允许修改业务设置', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { settings: { key: 'old' } } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.settings.key = 'new';
    expect(wrapper.vm.formData.settings.key).toBe('new');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'type1' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.businessType = 'type2';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    mockApi.saveBusinessConfig.mockResolvedValue({ data: true });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveBusinessConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'type1' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该处理业务类型切换', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'type1' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleBusinessTypeChange('type2');
    expect(wrapper.vm.formData.businessType).toBe('type2');
  });

  it('应该处理启用状态切换', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleEnabledChange(false);
    expect(wrapper.vm.formData.enabled).toBe(false);
  });

  it('应该提供业务类型选项', () => {
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    expect(wrapper.vm.businessTypeOptions).toBeDefined();
  });
});

describe('BusinessSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getBusinessConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('保存成功后应该重置状态', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    mockApi.saveBusinessConfig.mockResolvedValue({ data: true });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { businessType: 'type1', enabled: true };
    mockApi.getBusinessConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'type1' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.businessType = 'type2';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该正确比较配置变化', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: 'type1' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.businessType = 'type1';
    expect(wrapper.vm.isDirty).toBe(false);
  });

  it('应该处理保存中的状态', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    mockApi.saveBusinessConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.handleSave();
    expect(wrapper.vm.saving).toBe(true);
  });
});

describe('BusinessSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getBusinessConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getBusinessConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    mockApi.saveBusinessConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getBusinessConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getBusinessConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的配置数据格式', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { invalid: 'data' } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理缺失的必要字段', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: { businessType: null } });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.businessType).toBeNull();
  });

  it('应该处理业务列表加载失败', async () => {
    mockApi.getBusinessList.mockRejectedValue(new Error('Failed to load list'));
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.businessListError).toBeDefined();
  });

  it('应该处理并发保存冲突', async () => {
    mockApi.getBusinessConfig.mockResolvedValue({ data: {} });
    mockApi.saveBusinessConfig.mockRejectedValue(new Error('Conflict'));
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toContain('Conflict');
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getBusinessConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(BusinessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-select': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getBusinessConfig).toHaveBeenCalledTimes(2);
  });
});
