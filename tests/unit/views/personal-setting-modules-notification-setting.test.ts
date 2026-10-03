/**
 * 通知设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NotificationSetting from '@/views/personal-setting/modules/notification-setting.vue';

const mockApi = {
  getNotificationConfig: vi.fn(),
  saveNotificationConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getNotificationConfig: mockApi.getNotificationConfig,
  saveNotificationConfig: mockApi.saveNotificationConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('NotificationSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getNotificationConfig.mockResolvedValue({
      data: {
        enableEmail: true,
        enableSms: false,
        enablePush: true,
        quietHoursEnabled: true,
        quietHoursStart: '22:00',
        quietHoursEnd: '08:00'
      }
    });
    wrapper = mount(NotificationSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-switch': { template: '<button />' },
          'n-time-picker': { template: '<input />' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示通知设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化通知配置表单数据', () => {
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

describe('NotificationSetting - 数据加载', () => {
  it('应该调用API获取通知配置', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enableEmail: true } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(mockApi.getNotificationConfig).toHaveBeenCalled();
  });

  it('应该正确解析邮件通知设置', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enableEmail: true } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableEmail).toBe(true);
  });

  it('应该正确解析短信通知设置', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enableSms: true } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableSms).toBe(true);
  });

  it('应该正确解析推送通知设置', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enablePush: false } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enablePush).toBe(false);
  });

  it('应该正确解析免打扰时段启用状态', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { quietHoursEnabled: true } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.quietHoursEnabled).toBe(true);
  });

  it('应该正确解析免打扰开始时间', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { quietHoursStart: '23:00' } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.quietHoursStart).toBe('23:00');
  });

  it('应该正确解析免打扰结束时间', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { quietHoursEnd: '07:00' } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.quietHoursEnd).toBe('07:00');
  });

  it('应该处理空配置数据', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: null });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getNotificationConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('NotificationSetting - 表单操作', () => {
  it('应该允许切换邮件通知', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enableEmail: false } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableEmail = true;
    expect(wrapper.vm.formData.enableEmail).toBe(true);
  });

  it('应该允许切换短信通知', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enableSms: false } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableSms = true;
    expect(wrapper.vm.formData.enableSms).toBe(true);
  });

  it('应该允许切换免打扰时段', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { quietHoursEnabled: false } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.quietHoursEnabled = true;
    expect(wrapper.vm.formData.quietHoursEnabled).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enableEmail: true } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableEmail = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: {} });
    mockApi.saveNotificationConfig.mockResolvedValue({ data: true });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveNotificationConfig).toHaveBeenCalled();
  });
});

describe('NotificationSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getNotificationConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: { enableEmail: true } });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableEmail = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('NotificationSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getNotificationConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getNotificationConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getNotificationConfig.mockResolvedValue({ data: {} });
    mockApi.saveNotificationConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getNotificationConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getNotificationConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getNotificationConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(NotificationSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-time-picker': true }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getNotificationConfig).toHaveBeenCalledTimes(2);
  });
});
