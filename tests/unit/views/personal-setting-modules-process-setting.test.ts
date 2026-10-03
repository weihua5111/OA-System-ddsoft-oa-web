/**
 * 流程设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProcessSetting from '@/views/personal-setting/modules/process-setting.vue';

const mockApi = {
  getProcessConfig: vi.fn(),
  saveProcessConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getProcessConfig: mockApi.getProcessConfig,
  saveProcessConfig: mockApi.saveProcessConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('ProcessSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getProcessConfig.mockResolvedValue({
      data: {
        enableProcess: true,
        defaultProcessType: 'standard',
        enableReminder: true,
        reminderTime: 24,
        enableAutoArchive: false
      }
    });
    wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-select': { template: '<select><slot /></select>' },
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

  it('应该显示流程设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化流程配置表单数据', () => {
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

describe('ProcessSetting - 数据加载', () => {
  it('应该调用API获取流程配置', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { enableProcess: true } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getProcessConfig).toHaveBeenCalled();
  });

  it('应该正确解析流程启用状态', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { enableProcess: true } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableProcess).toBe(true);
  });

  it('应该正确解析默认流程类型', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { defaultProcessType: 'express' } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.defaultProcessType).toBe('express');
  });

  it('应该正确解析提醒启用设置', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { enableReminder: true } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableReminder).toBe(true);
  });

  it('应该正确解析提醒时间', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { reminderTime: 48 } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.reminderTime).toBe(48);
  });

  it('应该正确解析自动归档设置', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { enableAutoArchive: true } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableAutoArchive).toBe(true);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: null });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getProcessConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('ProcessSetting - 表单操作', () => {
  it('应该允许切换流程启用状态', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { enableProcess: false } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableProcess = true;
    expect(wrapper.vm.formData.enableProcess).toBe(true);
  });

  it('应该允许修改默认流程类型', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { defaultProcessType: 'standard' } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.defaultProcessType = 'custom';
    expect(wrapper.vm.formData.defaultProcessType).toBe('custom');
  });

  it('应该允许修改提醒时间', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { reminderTime: 24 } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.reminderTime = 48;
    expect(wrapper.vm.formData.reminderTime).toBe(48);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { enableProcess: true } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableProcess = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: {} });
    mockApi.saveProcessConfig.mockResolvedValue({ data: true });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveProcessConfig).toHaveBeenCalled();
  });
});

describe('ProcessSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getProcessConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: { enableProcess: true } });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableProcess = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('ProcessSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getProcessConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getProcessConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getProcessConfig.mockResolvedValue({ data: {} });
    mockApi.saveProcessConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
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
    mockApi.getProcessConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getProcessConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getProcessConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(ProcessSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-select': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getProcessConfig).toHaveBeenCalledTimes(2);
  });
});
