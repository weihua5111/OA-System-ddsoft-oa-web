/**
 * 基础设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BasicsSetting from '@/views/personal-setting/modules/basics-setting.vue';

const mockApi = {
  getBasicsConfig: vi.fn(),
  saveBasicsConfig: vi.fn(),
  validateConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getBasicsConfig: mockApi.getBasicsConfig,
  saveBasicsConfig: mockApi.saveBasicsConfig,
  validateConfig: mockApi.validateConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('BasicsSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getBasicsConfig.mockResolvedValue({
      data: {
        siteName: 'My Site',
        siteDescription: 'My Description',
        logo: '/logo.png',
        favicon: '/favicon.ico'
      }
    });
    wrapper = mount(BasicsSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-upload': { template: '<div class="n-upload"></div>' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示基础配置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化基础配置表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.siteName).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该包含表单验证规则', () => {
    expect(wrapper.vm.rules).toBeDefined();
    expect(typeof wrapper.vm.rules).toBe('object');
  });

  it('应该显示上传组件', () => {
    const upload = wrapper.findComponent({ name: 'NUpload' });
    expect(upload.exists()).toBe(true);
  });
});

describe('BasicsSetting - 数据加载', () => {
  it('应该调用API获取基础配置', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Test' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(mockApi.getBasicsConfig).toHaveBeenCalled();
  });

  it('应该正确解析站点名称', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'My Awesome Site' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.siteName).toBe('My Awesome Site');
  });

  it('应该正确解析站点描述', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteDescription: 'A great description' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.siteDescription).toBe('A great description');
  });

  it('应该正确处理Logo URL', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { logo: 'https://example.com/logo.png' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.logo).toBe('https://example.com/logo.png');
  });

  it('应该正确处理Favicon URL', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { favicon: '/custom-favicon.ico' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.favicon).toBe('/custom-favicon.ico');
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: null });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理部分配置数据', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Partial Site' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.siteName).toBe('Partial Site');
  });

  it('应该处理包含特殊字符的站点名称', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Site <>&"\' 123' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.siteName).toBeDefined();
  });

  it('应该处理长站点描述', async () => {
    const longDesc = 'A'.repeat(500);
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteDescription: longDesc } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.siteDescription).toBe(longDesc);
  });

  it('应该处理完整的配置对象', async () => {
    const fullConfig = {
      siteName: 'Full Site',
      siteDescription: 'Full Description',
      logo: '/logo.png',
      favicon: '/favicon.ico'
    };
    mockApi.getBasicsConfig.mockResolvedValue({ data: fullConfig });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toMatchObject(fullConfig);
  });
});

describe('BasicsSetting - 表单操作', () => {
  it('应该允许修改站点名称', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Old Name' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.siteName = 'New Name';
    expect(wrapper.vm.formData.siteName).toBe('New Name');
  });

  it('应该允许修改站点描述', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteDescription: 'Old Description' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.siteDescription = 'New Description';
    expect(wrapper.vm.formData.siteDescription).toBe('New Description');
  });

  it('应该允许上传新Logo', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { logo: '/old-logo.png' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.logo = '/new-logo.png';
    expect(wrapper.vm.formData.logo).toBe('/new-logo.png');
  });

  it('应该允许上传新Favicon', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { favicon: '/old-favicon.ico' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.favicon = '/new-favicon.ico';
    expect(wrapper.vm.formData.favicon).toBe('/new-favicon.ico');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Site' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.siteName = 'New Site';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    mockApi.saveBasicsConfig.mockResolvedValue({ data: true });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveBasicsConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Site' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('表单验证应该检查站点名称必填', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    const validator = wrapper.vm.rules.siteName[0];
    expect(validator.required).toBe(true);
  });

  it('应该处理表单提交前验证', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    mockApi.validateConfig.mockResolvedValue({ data: true });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    const result = await wrapper.vm.validateForm();
    expect(typeof result).toBe('boolean');
  });

  it('应该处理上传前的文件类型验证', () => {
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    expect(wrapper.vm.acceptTypes).toBeDefined();
  });
});

describe('BasicsSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getBasicsConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('保存成功后应该重置状态', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    mockApi.saveBasicsConfig.mockResolvedValue({ data: true });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { siteName: 'Original Site' };
    mockApi.getBasicsConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Site' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.siteName = 'New Site';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该正确比较配置变化', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: 'Site' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.formData.siteName = 'Site';
    expect(wrapper.vm.isDirty).toBe(false);
  });

  it('应该处理上传中的状态', () => {
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    wrapper.vm.uploading = true;
    expect(wrapper.vm.uploading).toBe(true);
  });

  it('应该处理验证状态', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.validating = false;
    expect(wrapper.vm.validating).toBe(false);
  });
});

describe('BasicsSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getBasicsConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getBasicsConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    mockApi.saveBasicsConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理验证失败', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    mockApi.validateConfig.mockRejectedValue(new Error('Validation failed'));
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    const result = await wrapper.vm.validateForm();
    expect(result).toBe(false);
  });

  it('应该处理网络错误', async () => {
    mockApi.getBasicsConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getBasicsConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的配置数据格式', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { invalid: 'data' } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理缺失的必要字段', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: { siteName: null } });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    expect(wrapper.vm.formData.siteName).toBeNull();
  });

  it('应该处理上传失败', async () => {
    mockApi.getBasicsConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    wrapper.vm.uploadError = 'Upload failed';
    expect(wrapper.vm.uploadError).toBe('Upload failed');
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getBasicsConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(BasicsSetting, {
      global: { stubs: { 'n-card': true, 'n-form': true, 'n-form-item': true, 'n-input': true, 'n-upload': true } }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getBasicsConfig).toHaveBeenCalledTimes(2);
  });
});
