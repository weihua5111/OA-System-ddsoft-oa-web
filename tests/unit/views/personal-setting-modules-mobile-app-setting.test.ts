/**
 * 移动应用设置 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import MobileAppSetting from '@/views/personal-setting/modules/mobile-app-setting.vue';

const mockApi = {
  getMobileAppConfig: vi.fn(),
  saveMobileAppConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getMobileAppConfig: mockApi.getMobileAppConfig,
  saveMobileAppConfig: mockApi.saveMobileAppConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('MobileAppSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({
      data: {
        enabled: true,
        appVersion: '2.0.0',
        forceUpdate: false,
        downloadUrl: 'https://download.example.com/app.apk',
        enablePush: true,
        enableBiometric: true
      }
    });
    wrapper = mount(MobileAppSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-switch': { template: '<button />' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示移动应用设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化移动应用配置表单数据', () => {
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

describe('MobileAppSetting - 数据加载', () => {
  it('应该调用API获取移动应用配置', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(mockApi.getMobileAppConfig).toHaveBeenCalled();
  });

  it('应该正确解析启用状态', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该正确解析应用版本', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { appVersion: '3.0.0' } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.appVersion).toBe('3.0.0');
  });

  it('应该正确解析强制更新设置', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { forceUpdate: true } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.forceUpdate).toBe(true);
  });

  it('应该正确解析下载地址', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { downloadUrl: 'https://new.url/app.apk' } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.downloadUrl).toBe('https://new.url/app.apk');
  });

  it('应该正确解析推送启用设置', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { enablePush: false } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enablePush).toBe(false);
  });

  it('应该正确解析生物识别设置', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { enableBiometric: true } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableBiometric).toBe(true);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: null });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getMobileAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('MobileAppSetting - 表单操作', () => {
  it('应该允许切换启用状态', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该允许修改下载地址', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { downloadUrl: 'https://old.url' } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.formData.downloadUrl = 'https://new.url';
    expect(wrapper.vm.formData.downloadUrl).toBe('https://new.url');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveMobileAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveMobileAppConfig).toHaveBeenCalled();
  });
});

describe('MobileAppSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getMobileAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('MobileAppSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getMobileAppConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getMobileAppConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getMobileAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveMobileAppConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getMobileAppConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getMobileAppConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getMobileAppConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(MobileAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-switch': true } }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getMobileAppConfig).toHaveBeenCalledTimes(2);
  });
});
