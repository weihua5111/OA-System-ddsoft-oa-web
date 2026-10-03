/**
 * 应用配置设置 测试
 * @author chenweihua
 */
import { ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AppConfigSetting from '@/views/personal-setting/modules/app-config-setting.vue';

const mockApi = {
  getAppConfig: vi.fn(),
  saveAppConfig: vi.fn(),
  resetAppConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getAppConfig: mockApi.getAppConfig,
  saveAppConfig: mockApi.saveAppConfig,
  resetAppConfig: mockApi.resetAppConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('AppConfigSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getAppConfig.mockResolvedValue({
      data: {
        theme: 'light',
        language: 'zh-CN',
        fontSize: 14,
        autoSave: true
      }
    });
    wrapper = mount(AppConfigSetting, {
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

  it('应该显示配置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.theme).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该设置保存按钮禁用状态', () => {
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('组件应该包含必要的表单元素', () => {
    const formItems = wrapper.findAllComponents({ name: 'NFormItem' });
    expect(formItems.length).toBeGreaterThan(0);
  });
});

describe('AppConfigSetting - 数据加载', () => {
  it('应该调用API获取配置数据', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'dark' } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(mockApi.getAppConfig).toHaveBeenCalled();
  });

  it('应该正确解析API返回的配置', async () => {
    const configData = {
      theme: 'auto',
      language: 'en-US',
      fontSize: 16,
      autoSave: false
    };
    mockApi.getAppConfig.mockResolvedValue({ data: configData });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.theme).toBe('auto');
    expect(wrapper.vm.formData.language).toBe('en-US');
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: null });
    const wrapper = mount(AppConfigSetting, {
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

  it('应该设置加载状态在请求期间', async () => {
    mockApi.getAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(AppConfigSetting, {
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

  it('应该处理深色主题配置', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'dark' } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.theme).toBe('dark');
  });

  it('应该处理浅色主题配置', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.theme).toBe('light');
  });

  it('应该处理自动主题配置', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'auto' } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.theme).toBe('auto');
  });

  it('应该处理语言配置选项', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { language: 'zh-TW' } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.language).toBe('zh-TW');
  });

  it('应该处理字体大小配置', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { fontSize: 18 } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.fontSize).toBe(18);
  });

  it('应该处理自动保存配置', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { autoSave: true } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.autoSave).toBe(true);
  });
});

describe('AppConfigSetting - 表单操作', () => {
  it('应该允许修改主题配置', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.theme = 'dark';
    expect(wrapper.vm.formData.theme).toBe('dark');
  });

  it('应该允许修改语言配置', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { language: 'zh-CN' } });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.language = 'en-US';
    expect(wrapper.vm.formData.language).toBe('en-US');
  });

  it('应该允许修改字体大小', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { fontSize: 14 } });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.fontSize = 20;
    expect(wrapper.vm.formData.fontSize).toBe(20);
  });

  it('应该允许切换自动保存开关', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { autoSave: false } });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.autoSave = true;
    expect(wrapper.vm.formData.autoSave).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.theme = 'dark';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(AppConfigSetting, {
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
    expect(mockApi.saveAppConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(AppConfigSetting, {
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

  it('重置配置应该调用API', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    mockApi.resetAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(AppConfigSetting, {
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
    await wrapper.vm.handleReset();
    expect(mockApi.resetAppConfig).toHaveBeenCalled();
  });

  it('应该处理主题选项列表', () => {
    expect(wrapper.vm.themeOptions).toBeDefined();
    expect(Array.isArray(wrapper.vm.themeOptions)).toBe(true);
  });

  it('应该处理语言选项列表', () => {
    expect(wrapper.vm.languageOptions).toBeDefined();
    expect(Array.isArray(wrapper.vm.languageOptions)).toBe(true);
  });
});

describe('AppConfigSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(AppConfigSetting, {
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

  it('应该正确切换加载状态', async () => {
    mockApi.getAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(AppConfigSetting, {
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
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(AppConfigSetting, {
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
    const originalData = { theme: 'dark', language: 'zh-CN' };
    mockApi.getAppConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(AppConfigSetting, {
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
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.theme = 'dark';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('重置后应该清除脏数据标记', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'light' } });
    mockApi.resetAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.theme = 'dark';
    await wrapper.vm.handleReset();
    expect(wrapper.vm.isDirty).toBe(false);
  });

  it('应该正确比较配置变化', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.vm.formData.theme = 'light';
    expect(wrapper.vm.isDirty).toBe(false);
  });

  it('应该处理保存中的状态', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(AppConfigSetting, {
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
    const savePromise = wrapper.vm.handleSave();
    expect(wrapper.vm.saving).toBe(true);
    await savePromise;
  });

  it('组件卸载应该清理状态', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(AppConfigSetting, {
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
    wrapper.unmount();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('AppConfigSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getAppConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getAppConfig.mockRejectedValue(new Error('Failed to load config'));
    const wrapper = mount(AppConfigSetting, {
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
    const errorMessage = wrapper.find('.error-message, .n-alert, [data-testid="error"]');
    expect(errorMessage.exists()).toBe(true);
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveAppConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(AppConfigSetting, {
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

  it('网络错误应该显示友好提示', async () => {
    mockApi.getAppConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(AppConfigSetting, {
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

  it('应该处理超时请情况', async () => {
    mockApi.getAppConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(AppConfigSetting, {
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
    mockApi.getAppConfig.mockResolvedValue({ data: { invalid: 'data' } });
    const wrapper = mount(AppConfigSetting, {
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
    mockApi.getAppConfig.mockResolvedValue({ data: { theme: null } });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.formData.theme).toBeNull();
  });

  it('应该处理重置API失败', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    mockApi.resetAppConfig.mockRejectedValue(new Error('Reset failed'));
    const wrapper = mount(AppConfigSetting, {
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
    await wrapper.vm.handleReset();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理并发保存冲突', async () => {
    mockApi.getAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveAppConfig.mockRejectedValue(new Error('Conflict: Data has been modified'));
    const wrapper = mount(AppConfigSetting, {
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
    mockApi.getAppConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(AppConfigSetting, {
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
    expect(wrapper.vm.retry).toBeDefined();
    await wrapper.vm.retry();
    expect(mockApi.getAppConfig).toHaveBeenCalledTimes(2);
  });
});
