/**
 * 登录页面设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPageSetting from '@/views/personal-setting/modules/login-page-setting.vue';

const mockApi = {
  getLoginPageConfig: vi.fn(),
  saveLoginPageConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getLoginPageConfig: mockApi.getLoginPageConfig,
  saveLoginPageConfig: mockApi.saveLoginPageConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('LoginPageSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({
      data: {
        backgroundImage: '/bg.jpg',
        logoImage: '/logo.png',
        title: '欢迎登录',
        subtitle: '企业管理系统',
        enableRememberMe: true,
        enableCaptcha: true
      }
    });
    wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-switch': { template: '<button />' },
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

  it('应该显示登录页面设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化登录页面配置表单数据', () => {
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

describe('LoginPageSetting - 数据加载', () => {
  it('应该调用API获取登录页面配置', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { title: 'Custom Title' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getLoginPageConfig).toHaveBeenCalled();
  });

  it('应该正确解析背景图片', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { backgroundImage: '/custom-bg.jpg' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.backgroundImage).toBe('/custom-bg.jpg');
  });

  it('应该正确解析Logo图片', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { logoImage: '/custom-logo.png' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.logoImage).toBe('/custom-logo.png');
  });

  it('应该正确解析标题', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { title: 'My Login' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.title).toBe('My Login');
  });

  it('应该正确解析副标题', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { subtitle: 'My Subtitle' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.subtitle).toBe('My Subtitle');
  });

  it('应该正确解析记住我设置', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { enableRememberMe: true } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableRememberMe).toBe(true);
  });

  it('应该正确解析验证码设置', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { enableCaptcha: false } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableCaptcha).toBe(false);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: null });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getLoginPageConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('应该处理完整的配置对象', async () => {
    const config = {
      backgroundImage: '/bg2.jpg',
      logoImage: '/logo2.png',
      title: 'New Title',
      subtitle: 'New Subtitle',
      enableRememberMe: false,
      enableCaptcha: true
    };
    mockApi.getLoginPageConfig.mockResolvedValue({ data: config });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toMatchObject(config);
  });
});

describe('LoginPageSetting - 表单操作', () => {
  it('应该允许修改标题', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { title: 'Old Title' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.title = 'New Title';
    expect(wrapper.vm.formData.title).toBe('New Title');
  });

  it('应该允许修改副标题', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { subtitle: 'Old Subtitle' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.subtitle = 'New Subtitle';
    expect(wrapper.vm.formData.subtitle).toBe('New Subtitle');
  });

  it('应该允许修改背景图片', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { backgroundImage: '/old-bg.jpg' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.backgroundImage = '/new-bg.jpg';
    expect(wrapper.vm.formData.backgroundImage).toBe('/new-bg.jpg');
  });

  it('应该允许切换记住我设置', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { enableRememberMe: false } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.enableRememberMe = true;
    expect(wrapper.vm.formData.enableRememberMe).toBe(true);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { title: 'Title' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.title = 'New Title';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: {} });
    mockApi.saveLoginPageConfig.mockResolvedValue({ data: true });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveLoginPageConfig).toHaveBeenCalled();
  });
});

describe('LoginPageSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getLoginPageConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { title: 'Title' } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.title = 'New Title';
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('LoginPageSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getLoginPageConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getLoginPageConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: {} });
    mockApi.saveLoginPageConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getLoginPageConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getLoginPageConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理标题过长', async () => {
    mockApi.getLoginPageConfig.mockResolvedValue({ data: { title: 'A'.repeat(100) } });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.title.length).toBe(100);
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getLoginPageConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(LoginPageSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-switch': true,
          'n-upload': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getLoginPageConfig).toHaveBeenCalledTimes(2);
  });
});
