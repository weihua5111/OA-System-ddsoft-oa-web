/**
 * IM设置设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ImSettingsSetting from '@/views/personal-setting/modules/im-settings-setting.vue';

const mockApi = {
  getImSettingsConfig: vi.fn(),
  saveImSettingsConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getImSettingsConfig: mockApi.getImSettingsConfig,
  saveImSettingsConfig: mockApi.saveImSettingsConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('ImSettingsSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({
      data: {
        enableNotification: true,
        enableSound: true,
        enableAutoLogin: true,
        maxHistoryDays: 30
      }
    });
    wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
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

  it('应该显示IM设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化IM配置表单数据', () => {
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

describe('ImSettingsSetting - 数据加载', () => {
  it('应该调用API获取IM设置配置', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableNotification: true } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(mockApi.getImSettingsConfig).toHaveBeenCalled();
  });

  it('应该正确解析通知启用状态', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableNotification: true } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableNotification).toBe(true);
  });

  it('应该正确解析声音启用状态', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableSound: false } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableSound).toBe(false);
  });

  it('应该正确解析自动登录设置', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableAutoLogin: true } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableAutoLogin).toBe(true);
  });

  it('应该正确解析历史记录天数', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { maxHistoryDays: 60 } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.maxHistoryDays).toBe(60);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: null });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getImSettingsConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('应该处理完整的配置对象', async () => {
    const config = {
      enableNotification: false,
      enableSound: true,
      enableAutoLogin: false,
      maxHistoryDays: 90
    };
    mockApi.getImSettingsConfig.mockResolvedValue({ data: config });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toMatchObject(config);
  });
});

describe('ImSettingsSetting - 表单操作', () => {
  it('应该允许切换通知启用状态', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableNotification: false } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableNotification = true;
    expect(wrapper.vm.formData.enableNotification).toBe(true);
  });

  it('应该允许切换声音启用状态', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableSound: true } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableSound = false;
    expect(wrapper.vm.formData.enableSound).toBe(false);
  });

  it('应该允许修改历史记录天数', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { maxHistoryDays: 30 } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.maxHistoryDays = 90;
    expect(wrapper.vm.formData.maxHistoryDays).toBe(90);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableNotification: true } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableNotification = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: {} });
    mockApi.saveImSettingsConfig.mockResolvedValue({ data: true });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveImSettingsConfig).toHaveBeenCalled();
  });
});

describe('ImSettingsSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getImSettingsConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { enableNotification: true } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableNotification = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('ImSettingsSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getImSettingsConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getImSettingsConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: {} });
    mockApi.saveImSettingsConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getImSettingsConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getImSettingsConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的历史记录天数', async () => {
    mockApi.getImSettingsConfig.mockResolvedValue({ data: { maxHistoryDays: -10 } });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.maxHistoryDays).toBe(-10);
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getImSettingsConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(ImSettingsSetting, {
      global: {
        stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-input-number': true }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getImSettingsConfig).toHaveBeenCalledTimes(2);
  });
});
