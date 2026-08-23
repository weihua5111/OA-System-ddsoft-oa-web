/**
 * 设备许可设置 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import DeviceLicenseSetting from '@/views/personal-setting/modules/device-license-setting.vue';

const mockApi = {
  getDeviceLicenseConfig: vi.fn(),
  saveDeviceLicenseConfig: vi.fn(),
  activateLicense: vi.fn(),
  deactivateLicense: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getDeviceLicenseConfig: mockApi.getDeviceLicenseConfig,
  saveDeviceLicenseConfig: mockApi.saveDeviceLicenseConfig,
  activateLicense: mockApi.activateLicense,
  deactivateLicense: mockApi.deactivateLicense
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('DeviceLicenseSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({
      data: {
        deviceId: 'device-123',
        licenseKey: 'XXXX-XXXX-XXXX-XXXX',
        licenseType: 'professional',
        expiryDate: '2025-12-31',
        maxDevices: 5,
        activatedDevices: 2
      }
    });
    wrapper = mount(DeviceLicenseSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-button': { template: '<button><slot /></button>' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示设备许可设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化设备许可配置数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.deviceId).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该显示许可密钥输入框', () => {
    const input = wrapper.find('input');
    expect(input.exists()).toBe(true);
  });

  it('应该包含激活/停用按钮', () => {
    const buttons = wrapper.findAllComponents({ name: 'NButton' });
    expect(buttons.length).toBeGreaterThan(0);
  });
});

describe('DeviceLicenseSetting - 数据加载', () => {
  it('应该调用API获取设备许可配置', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { deviceId: 'device-123' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(mockApi.getDeviceLicenseConfig).toHaveBeenCalled();
  });

  it('应该正确解析设备ID', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { deviceId: 'unique-device-id' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.deviceId).toBe('unique-device-id');
  });

  it('应该正确解析许可密钥', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { licenseKey: 'ABCD-1234-EFGH-5678' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.licenseKey).toBe('ABCD-1234-EFGH-5678');
  });

  it('应该正确解析许可类型', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { licenseType: 'enterprise' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.licenseType).toBe('enterprise');
  });

  it('应该正确解析过期日期', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { expiryDate: '2026-06-30' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.expiryDate).toBe('2026-06-30');
  });

  it('应该正确解析最大设备数量', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { maxDevices: 10 } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.maxDevices).toBe(10);
  });

  it('应该正确解析已激活设备数量', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { activatedDevices: 3 } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.activatedDevices).toBe(3);
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: null });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getDeviceLicenseConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('应该处理完整的配置对象', async () => {
    const config = {
      deviceId: 'device-abc',
      licenseKey: 'NEW-KEY-1234',
      licenseType: 'trial',
      expiryDate: '2025-12-31',
      maxDevices: 3,
      activatedDevices: 1
    };
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: config });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toMatchObject(config);
  });
});

describe('DeviceLicenseSetting - 表单操作', () => {
  it('应该允许修改许可密钥', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { licenseKey: 'OLD-KEY-0000' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    wrapper.vm.formData.licenseKey = 'NEW-KEY-9999';
    expect(wrapper.vm.formData.licenseKey).toBe('NEW-KEY-9999');
  });

  it('应该允许激活许可', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    mockApi.activateLicense.mockResolvedValue({ data: true });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    await wrapper.vm.handleActivate();
    expect(mockApi.activateLicense).toHaveBeenCalled();
  });

  it('应该允许停用许可', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    mockApi.deactivateLicense.mockResolvedValue({ data: true });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    await wrapper.vm.handleDeactivate();
    expect(mockApi.deactivateLicense).toHaveBeenCalled();
  });

  it('应该处理许可密钥验证', () => {
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.validateLicenseKey).toBeDefined();
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { licenseKey: 'OLD' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    wrapper.vm.formData.licenseKey = 'NEW';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    mockApi.saveDeviceLicenseConfig.mockResolvedValue({ data: true });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveDeviceLicenseConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { licenseKey: 'KEY' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该提供许可类型选项', () => {
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.licenseTypeOptions).toBeDefined();
  });

  it('应该检查设备数量限制', () => {
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.checkDeviceLimit).toBeDefined();
  });

  it('应该验证许可密钥格式', () => {
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    const validKey = 'ABCD-1234-EFGH-5678';
    const result = wrapper.vm.validateLicenseKeyFormat(validKey);
    expect(typeof result).toBe('boolean');
  });
});

describe('DeviceLicenseSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getDeviceLicenseConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('保存成功后应该重置状态', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    mockApi.saveDeviceLicenseConfig.mockResolvedValue({ data: true });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { licenseKey: 'OLD' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    wrapper.vm.formData.licenseKey = 'NEW';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { licenseKey: 'ORIGINAL' };
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('应该处理保存中的状态', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    mockApi.saveDeviceLicenseConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    wrapper.vm.handleSave();
    expect(wrapper.vm.saving).toBe(true);
  });

  it('应该追踪许可激活状态', () => {
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    expect(wrapper.vm.isActivated).toBeDefined();
  });

  it('组件卸载应该清理状态', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    wrapper.unmount();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('DeviceLicenseSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getDeviceLicenseConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getDeviceLicenseConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    mockApi.saveDeviceLicenseConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getDeviceLicenseConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getDeviceLicenseConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的许可密钥格式', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { licenseKey: 'invalid-key' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.isValidKey).toBe(false);
  });

  it('应该处理许可过期', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { expiryDate: '2020-01-01' } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.isExpired).toBe(true);
  });

  it('应该处理设备数量超限', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: { maxDevices: 3, activatedDevices: 5 } });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    expect(wrapper.vm.isOverLimit).toBe(true);
  });

  it('激活失败应该显示错误', async () => {
    mockApi.getDeviceLicenseConfig.mockResolvedValue({ data: {} });
    mockApi.activateLicense.mockRejectedValue(new Error('Activation failed'));
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    await wrapper.vm.handleActivate();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getDeviceLicenseConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(DeviceLicenseSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-button': true } }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getDeviceLicenseConfig).toHaveBeenCalledTimes(2);
  });
});
