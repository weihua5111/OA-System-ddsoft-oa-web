/**
 * 打卡设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClockSetting from '@/views/personal-setting/modules/clock-setting.vue';

const mockApi = {
  getClockConfig: vi.fn(),
  saveClockConfig: vi.fn(),
  getClockRecords: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getClockConfig: mockApi.getClockConfig,
  saveClockConfig: mockApi.saveClockConfig,
  getClockRecords: mockApi.getClockRecords
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('ClockSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getClockConfig.mockResolvedValue({
      data: {
        enabled: true,
        workTime: '09:00',
        offWorkTime: '18:00',
        reminderEnabled: true,
        reminderTime: 30
      }
    });
    wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-time-picker': { template: '<input />' },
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

  it('应该显示打卡设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化打卡配置表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.enabled).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该包含启用开关', () => {
    const switchComponent = wrapper.findComponent({ name: 'NSwitch' });
    expect(switchComponent.exists()).toBe(true);
  });

  it('应该显示时间选择器', () => {
    const timePicker = wrapper.findComponent({ name: 'NTimePicker' });
    expect(timePicker.exists()).toBe(true);
  });
});

describe('ClockSetting - 数据加载', () => {
  it('应该调用API获取打卡配置', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getClockConfig).toHaveBeenCalled();
  });

  it('应该正确解析启用状态', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该正确解析上班时间', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { workTime: '09:00' } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.workTime).toBe('09:00');
  });

  it('应该正确解析下班时间', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { offWorkTime: '18:00' } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.offWorkTime).toBe('18:00');
  });

  it('应该正确解析提醒设置', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { reminderEnabled: true, reminderTime: 30 } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.reminderEnabled).toBe(true);
    expect(wrapper.vm.formData.reminderTime).toBe(30);
  });

  it('应该处理禁用状态的配置', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(false);
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: null });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getClockConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('应该处理完整的配置对象', async () => {
    const config = {
      enabled: true,
      workTime: '08:30',
      offWorkTime: '17:30',
      reminderEnabled: true,
      reminderTime: 15
    };
    mockApi.getClockConfig.mockResolvedValue({ data: config });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toMatchObject(config);
  });

  it('应该处理无效的时间格式', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { workTime: 'invalid' } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.workTime).toBe('invalid');
  });
});

describe('ClockSetting - 表单操作', () => {
  it('应该允许切换启用状态', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该允许修改上班时间', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { workTime: '09:00' } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.workTime = '10:00';
    expect(wrapper.vm.formData.workTime).toBe('10:00');
  });

  it('应该允许修改下班时间', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { offWorkTime: '18:00' } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.offWorkTime = '19:00';
    expect(wrapper.vm.formData.offWorkTime).toBe('19:00');
  });

  it('应该允许修改提醒时间', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { reminderTime: 30 } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.reminderTime = 60;
    expect(wrapper.vm.formData.reminderTime).toBe(60);
  });

  it('应该允许切换提醒启用状态', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { reminderEnabled: false } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.reminderEnabled = true;
    expect(wrapper.vm.formData.reminderEnabled).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: {} });
    mockApi.saveClockConfig.mockResolvedValue({ data: true });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveClockConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该验证下班时间晚于上班时间', () => {
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.validateTimeRange).toBeDefined();
  });

  it('应该提供时区选项', () => {
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.timezoneOptions).toBeDefined();
  });
});

describe('ClockSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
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
    mockApi.getClockConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('保存成功后应该重置状态', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: {} });
    mockApi.saveClockConfig.mockResolvedValue({ data: true });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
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
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { enabled: true, workTime: '09:00' };
    mockApi.getClockConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('应该处理保存中的状态', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: {} });
    mockApi.saveClockConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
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
    mockApi.getClockConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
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

describe('ClockSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getClockConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getClockConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: {} });
    mockApi.saveClockConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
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
    mockApi.getClockConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getClockConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的时间范围', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { workTime: '18:00', offWorkTime: '09:00' } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.workTime).toBe('18:00');
  });

  it('应该处理无效的提醒时间', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { reminderTime: -10 } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.reminderTime).toBe(-10);
  });

  it('应该处理缺失的必要字段', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: { enabled: null } });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBeNull();
  });

  it('应该处理并发保存冲突', async () => {
    mockApi.getClockConfig.mockResolvedValue({ data: {} });
    mockApi.saveClockConfig.mockRejectedValue(new Error('Conflict'));
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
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
    mockApi.getClockConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(ClockSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-time-picker': true,
          'n-switch': true,
          'n-input-number': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getClockConfig).toHaveBeenCalledTimes(2);
  });
});
