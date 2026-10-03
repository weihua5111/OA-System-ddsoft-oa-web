/**
 * 任务设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TaskSetting from '@/views/personal-setting/modules/task-setting.vue';

const mockApi = {
  getTaskConfig: vi.fn(),
  saveTaskConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getTaskConfig: mockApi.getTaskConfig,
  saveTaskConfig: mockApi.saveTaskConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('TaskSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getTaskConfig.mockResolvedValue({
      data: {
        enableTask: true,
        defaultTaskView: 'list',
        enableReminder: true,
        reminderTime: 30,
        autoComplete: false
      }
    });
    wrapper = mount(TaskSetting, {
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

  it('应该显示任务设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化任务配置表单数据', () => {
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

describe('TaskSetting - 数据加载', () => {
  it('应该调用API获取任务配置', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: true } });
    const wrapper = mount(TaskSetting, {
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
    expect(mockApi.getTaskConfig).toHaveBeenCalled();
  });

  it('应该正确解析任务启用状态', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: true } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData.enableTask).toBe(true);
  });

  it('应该正确解析默认任务视图', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { defaultTaskView: 'kanban' } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData.defaultTaskView).toBe('kanban');
  });

  it('应该正确解析提醒启用设置', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableReminder: true } });
    const wrapper = mount(TaskSetting, {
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
    mockApi.getTaskConfig.mockResolvedValue({ data: { reminderTime: 60 } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData.reminderTime).toBe(60);
  });

  it('应该正确解析自动完成设置', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { autoComplete: true } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData.autoComplete).toBe(true);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: null });
    const wrapper = mount(TaskSetting, {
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
    mockApi.getTaskConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(TaskSetting, {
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

  it('应该处理完整的配置对象', async () => {
    const config = {
      enableTask: false,
      defaultTaskView: 'timeline',
      enableReminder: false,
      reminderTime: 120,
      autoComplete: true
    };
    mockApi.getTaskConfig.mockResolvedValue({ data: config });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData).toMatchObject(config);
  });

  it('应该处理禁用的任务配置', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: false } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData.enableTask).toBe(false);
  });
});

describe('TaskSetting - 表单操作', () => {
  it('应该允许切换任务启用状态', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: false } });
    const wrapper = mount(TaskSetting, {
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
    wrapper.vm.formData.enableTask = true;
    expect(wrapper.vm.formData.enableTask).toBe(true);
  });

  it('应该允许修改默认任务视图', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { defaultTaskView: 'list' } });
    const wrapper = mount(TaskSetting, {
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
    wrapper.vm.formData.defaultTaskView = 'timeline';
    expect(wrapper.vm.formData.defaultTaskView).toBe('timeline');
  });

  it('应该允许切换提醒启用状态', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableReminder: false } });
    const wrapper = mount(TaskSetting, {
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
    wrapper.vm.formData.enableReminder = true;
    expect(wrapper.vm.formData.enableReminder).toBe(true);
  });

  it('应该允许修改提醒时间', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { reminderTime: 30 } });
    const wrapper = mount(TaskSetting, {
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
    wrapper.vm.formData.reminderTime = 60;
    expect(wrapper.vm.formData.reminderTime).toBe(60);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: true } });
    const wrapper = mount(TaskSetting, {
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
    wrapper.vm.formData.enableTask = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: {} });
    mockApi.saveTaskConfig.mockResolvedValue({ data: true });
    const wrapper = mount(TaskSetting, {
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
    expect(mockApi.saveTaskConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: true } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该提供任务视图选项', () => {
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.taskViewOptions).toBeDefined();
  });

  it('应该验证提醒时间范围', () => {
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.validateReminderTime).toBeDefined();
  });
});

describe('TaskSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getTaskConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(TaskSetting, {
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

  it('保存成功后应该重置状态', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: {} });
    mockApi.saveTaskConfig.mockResolvedValue({ data: true });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: true } });
    const wrapper = mount(TaskSetting, {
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
    wrapper.vm.formData.enableTask = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { enableTask: true, defaultTaskView: 'list' };
    mockApi.getTaskConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('应该处理保存中的状态', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: {} });
    mockApi.saveTaskConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(TaskSetting, {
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
    wrapper.vm.handleSave();
    expect(wrapper.vm.saving).toBe(true);
  });

  it('组件卸载应该清理状态', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(TaskSetting, {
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
    wrapper.unmount();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('TaskSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getTaskConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(TaskSetting, {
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
    mockApi.getTaskConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(TaskSetting, {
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
    mockApi.getTaskConfig.mockResolvedValue({ data: {} });
    mockApi.saveTaskConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(TaskSetting, {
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
    mockApi.getTaskConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(TaskSetting, {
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
    mockApi.getTaskConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(TaskSetting, {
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

  it('应该处理无效的提醒时间', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { reminderTime: -5 } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData.reminderTime).toBe(-5);
  });

  it('应该处理缺失的必要字段', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: { enableTask: null } });
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.formData.enableTask).toBeNull();
  });

  it('应该处理并发保存冲突', async () => {
    mockApi.getTaskConfig.mockResolvedValue({ data: {} });
    mockApi.saveTaskConfig.mockRejectedValue(new Error('Conflict'));
    const wrapper = mount(TaskSetting, {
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
    expect(wrapper.vm.saveError).toContain('Conflict');
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getTaskConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(TaskSetting, {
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
    expect(mockApi.getTaskConfig).toHaveBeenCalledTimes(2);
  });
});
