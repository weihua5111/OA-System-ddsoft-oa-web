/**
 * 快捷应用设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuicklyAppSetting from '@/views/personal-setting/modules/quickly-app-setting.vue';

const mockApi = {
  getQuicklyAppConfig: vi.fn(),
  saveQuicklyAppConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getQuicklyAppConfig: mockApi.getQuicklyAppConfig,
  saveQuicklyAppConfig: mockApi.saveQuicklyAppConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('QuicklyAppSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({
      data: {
        enabled: true,
        appList: [
          { id: 1, name: 'App1', icon: '/icon1.png' },
          { id: 2, name: 'App2', icon: '/icon2.png' }
        ],
        showLabel: true,
        size: 'medium'
      }
    });
    wrapper = mount(QuicklyAppSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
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

  it('应该显示快捷应用设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化快捷应用配置表单数据', () => {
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

describe('QuicklyAppSetting - 数据加载', () => {
  it('应该调用API获取快捷应用配置', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(mockApi.getQuicklyAppConfig).toHaveBeenCalled();
  });

  it('应该正确解析启用状态', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该正确解析应用列表', async () => {
    const appList = [
      { id: 1, name: 'App1' },
      { id: 2, name: 'App2' }
    ];
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { appList } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.appList).toEqual(appList);
  });

  it('应该正确解析显示标签设置', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { showLabel: false } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.showLabel).toBe(false);
  });

  it('应该正确解析大小设置', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { size: 'large' } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.size).toBe('large');
  });

  it('应该处理空配置数据', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: null });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getQuicklyAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('QuicklyAppSetting - 表单操作', () => {
  it('应该允许切换启用状态', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { enabled: false } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = true;
    expect(wrapper.vm.formData.enabled).toBe(true);
  });

  it('应该允许修改大小设置', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { size: 'medium' } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    wrapper.vm.formData.size = 'small';
    expect(wrapper.vm.formData.size).toBe('small');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = false;
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveQuicklyAppConfig.mockResolvedValue({ data: true });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveQuicklyAppConfig).toHaveBeenCalled();
  });
});

describe('QuicklyAppSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getQuicklyAppConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: { enabled: true } });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    wrapper.vm.formData.enabled = false;
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('QuicklyAppSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getQuicklyAppConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getQuicklyAppConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getQuicklyAppConfig.mockResolvedValue({ data: {} });
    mockApi.saveQuicklyAppConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getQuicklyAppConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getQuicklyAppConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getQuicklyAppConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(QuicklyAppSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-switch': true, 'n-select': true } }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getQuicklyAppConfig).toHaveBeenCalledTimes(2);
  });
});
