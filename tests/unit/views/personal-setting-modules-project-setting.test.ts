/**
 * 项目设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectSetting from '@/views/personal-setting/modules/project-setting.vue';

const mockApi = {
  getProjectConfig: vi.fn(),
  saveProjectConfig: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getProjectConfig: mockApi.getProjectConfig,
  saveProjectConfig: mockApi.saveProjectConfig
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('ProjectSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getProjectConfig.mockResolvedValue({
      data: {
        projectName: 'My Project',
        projectDescription: 'Project description',
        enableProject: true,
        defaultView: 'kanban',
        enableAutoSave: true
      }
    });
    wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form': { template: '<div><slot /></div>' },
          'n-form-item': { template: '<div><slot /></div>' },
          'n-input': { template: '<input />' },
          'n-select': { template: '<select><slot /></select>' },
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

  it('应该显示项目设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化项目配置表单数据', () => {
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

describe('ProjectSetting - 数据加载', () => {
  it('应该调用API获取项目配置', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { projectName: 'My Project' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getProjectConfig).toHaveBeenCalled();
  });

  it('应该正确解析项目名称', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { projectName: 'New Project' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.projectName).toBe('New Project');
  });

  it('应该正确解析项目描述', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { projectDescription: 'New description' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.projectDescription).toBe('New description');
  });

  it('应该正确解析启用状态', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { enableProject: true } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableProject).toBe(true);
  });

  it('应该正确解析默认视图', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { defaultView: 'list' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.defaultView).toBe('list');
  });

  it('应该正确解析自动保存设置', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { enableAutoSave: true } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.enableAutoSave).toBe(true);
  });

  it('应该处理空配置数据', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: null });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getProjectConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('ProjectSetting - 表单操作', () => {
  it('应该允许修改项目名称', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { projectName: 'Old Name' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.projectName = 'New Name';
    expect(wrapper.vm.formData.projectName).toBe('New Name');
  });

  it('应该允许修改项目描述', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { projectDescription: 'Old' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.projectDescription = 'New description';
    expect(wrapper.vm.formData.projectDescription).toBe('New description');
  });

  it('应该允许修改默认视图', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { defaultView: 'kanban' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.defaultView = 'timeline';
    expect(wrapper.vm.formData.defaultView).toBe('timeline');
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { projectName: 'Project' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.projectName = 'New Project';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: {} });
    mockApi.saveProjectConfig.mockResolvedValue({ data: true });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveProjectConfig).toHaveBeenCalled();
  });
});

describe('ProjectSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getProjectConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: { projectName: 'Project' } });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.projectName = 'New Project';
    expect(wrapper.vm.isDirty).toBe(true);
  });
});

describe('ProjectSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getProjectConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getProjectConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getProjectConfig.mockResolvedValue({ data: {} });
    mockApi.saveProjectConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getProjectConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getProjectConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getProjectConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(ProjectSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-form': true,
          'n-form-item': true,
          'n-input': true,
          'n-select': true,
          'n-switch': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getProjectConfig).toHaveBeenCalledTimes(2);
  });
});
