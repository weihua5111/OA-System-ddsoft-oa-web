/**
 * 样式设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StyleSetting from '@/views/personal-setting/modules/style-setting.vue';

const mockApi = {
  getStyleConfig: vi.fn(),
  saveStyleConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getStyleConfig: mockApi.getStyleConfig,
  saveStyleConfig: mockApi.saveStyleConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('StyleSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getStyleConfig.mockResolvedValue({
      data: {
        theme: 'light',
        primaryColor: '#1890ff',
        fontSize: 14,
        compactMode: false,
        borderRadius: 4
      }
    });
    wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-select': { template: '<select><slot /></select>' },
          'n-switch': { template: '<button />' },
          'n-color-picker': { template: '<div class="n-color-picker"></div>' },
          'n-slider': { template: '<div class="n-slider"></div>' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示样式设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化样式配置表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该包含选择器组件', () => {
    const select = wrapper.findComponent({ name: 'NSelect' });
    expect(select.exists()).toBe(true);
  });
});

describe('StyleSetting - 数据加载', () => {
  it('应该调用API获取样式配置', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { theme: 'dark' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getStyleConfig).toHaveBeenCalled();
  });

  it('应该正确解析主题', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { theme: 'dark' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.theme).toBe('dark');
  });

  it('应该正确解析主题色', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { primaryColor: '#52c41a' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.primaryColor).toBe('#52c41a');
  });

  it('应该正确解析字体大小', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { fontSize: 16 } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.fontSize).toBe(16);
  });

  it('应该正确解析紧凑模式设置', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { compactMode: true } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.compactMode).toBe(true);
  });

  it('应该正确解析圆角大小', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { borderRadius: 8 } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.borderRadius).toBe(8);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: null });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getStyleConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('StyleSetting - 表单操作', () => {
  it('应该允许修改主题', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.theme = 'dark';
    expect(wrapper.vm.formData.theme).toBe('dark');
  });

  it('应该允许修改主题色', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { primaryColor: '#1890ff' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.primaryColor = '#ed4014';
    expect(wrapper.vm.formData.primaryColor).toBe('#ed4014');
  });

  it('应该允许修改字体大小', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { fontSize: 14 } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.fontSize = 16;
    expect(wrapper.vm.formData.fontSize).toBe(16);
  });

  it('应该允许切换紧凑模式', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { compactMode: false } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.compactMode = true;
    expect(wrapper.vm.formData.compactMode).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.theme = 'dark';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: {} });
    mockApi.saveStyleConfig.mockResolvedValue({ data: true });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveStyleConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该提供主题选项', () => {
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    expect(wrapper.vm.themeOptions).toBeDefined();
  });
});

describe('StyleSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getStyleConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('保存成功后应该重置状态', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: {} });
    mockApi.saveStyleConfig.mockResolvedValue({ data: true });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { theme: 'light' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.theme = 'dark';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { theme: 'dark', primaryColor: '#1890ff' };
    mockApi.getStyleConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.originalData).toEqual(originalData);
  });
});

describe('StyleSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getStyleConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getStyleConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: {} });
    mockApi.saveStyleConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getStyleConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getStyleConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的颜色值', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { primaryColor: 'invalid-color' } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.primaryColor).toBe('invalid-color');
  });

  it('应该处理超出范围的字体大小', async () => {
    mockApi.getStyleConfig.mockResolvedValue({ data: { fontSize: 100 } });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.fontSize).toBe(100);
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getStyleConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(StyleSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-color-picker': true,
          'n-slider': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getStyleConfig).toHaveBeenCalledTimes(2);
  });
});
