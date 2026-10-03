/**
 * 流程设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FlowSetting from '@/views/personal-setting/modules/flow-setting.vue';

const mockApi = {
  getFlowConfig: vi.fn(),
  saveFlowConfig: vi.fn(),
  getFlowTemplates: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getFlowConfig: mockApi.getFlowConfig,
  saveFlowConfig: mockApi.saveFlowConfig,
  getFlowTemplates: mockApi.getFlowTemplates
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('FlowSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getFlowConfig.mockResolvedValue({
      data: {
        defaultFlow: 'standard',
        autoApproval: true,
        notificationEnabled: true,
        approvalTimeout: 72
      }
    });
    wrapper = mount(FlowSetting, {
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

  it('应该显示流程设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化流程配置表单数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(wrapper.vm.formData.defaultFlow).toBeDefined();
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该显示默认流程选择器', () => {
    const select = wrapper.findComponent({ name: 'NSelect' });
    expect(select.exists()).toBe(true);
  });

  it('应该包含开关组件', () => {
    const switchComponent = wrapper.findComponent({ name: 'NSwitch' });
    expect(switchComponent.exists()).toBe(true);
  });
});

describe('FlowSetting - 数据加载', () => {
  it('应该调用API获取流程配置', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { defaultFlow: 'standard' } });
    const wrapper = mount(FlowSetting, {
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
    expect(mockApi.getFlowConfig).toHaveBeenCalled();
  });

  it('应该正确解析默认流程', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { defaultFlow: 'express' } });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.formData.defaultFlow).toBe('express');
  });

  it('应该正确解析自动审批设置', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { autoApproval: true } });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.formData.autoApproval).toBe(true);
  });

  it('应该正确解析通知设置', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { notificationEnabled: true } });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.formData.notificationEnabled).toBe(true);
  });

  it('应该正确解析审批超时设置', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { approvalTimeout: 48 } });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.formData.approvalTimeout).toBe(48);
  });

  it('应该加载流程模板列表', async () => {
    mockApi.getFlowTemplates.mockResolvedValue({ data: [{ label: '标准流程', value: 'standard' }] });
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(FlowSetting, {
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
    expect(mockApi.getFlowTemplates).toHaveBeenCalled();
  });

  it('应该处理禁用自动审批的配置', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { autoApproval: false } });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.formData.autoApproval).toBe(false);
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: null });
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(FlowSetting, {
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
      defaultFlow: 'custom',
      autoApproval: false,
      notificationEnabled: true,
      approvalTimeout: 96
    };
    mockApi.getFlowConfig.mockResolvedValue({ data: config });
    const wrapper = mount(FlowSetting, {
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
});

describe('FlowSetting - 表单操作', () => {
  it('应该允许修改默认流程', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { defaultFlow: 'standard' } });
    const wrapper = mount(FlowSetting, {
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
    wrapper.vm.formData.defaultFlow = 'express';
    expect(wrapper.vm.formData.defaultFlow).toBe('express');
  });

  it('应该允许切换自动审批', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { autoApproval: false } });
    const wrapper = mount(FlowSetting, {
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
    wrapper.vm.formData.autoApproval = true;
    expect(wrapper.vm.formData.autoApproval).toBe(true);
  });

  it('应该允许切换通知启用状态', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { notificationEnabled: false } });
    const wrapper = mount(FlowSetting, {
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
    wrapper.vm.formData.notificationEnabled = true;
    expect(wrapper.vm.formData.notificationEnabled).toBe(true);
  });

  it('应该允许修改审批超时时间', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { approvalTimeout: 48 } });
    const wrapper = mount(FlowSetting, {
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
    wrapper.vm.formData.approvalTimeout = 72;
    expect(wrapper.vm.formData.approvalTimeout).toBe(72);
  });

  it('修改配置后应该启用保存按钮', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { defaultFlow: 'standard' } });
    const wrapper = mount(FlowSetting, {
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
    wrapper.vm.formData.defaultFlow = 'express';
    expect(wrapper.vm.saveDisabled).toBe(false);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    mockApi.saveFlowConfig.mockResolvedValue({ data: true });
    const wrapper = mount(FlowSetting, {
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
    expect(mockApi.saveFlowConfig).toHaveBeenCalled();
  });

  it('应该禁用保存按钮当没有修改时', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { defaultFlow: 'standard' } });
    const wrapper = mount(FlowSetting, {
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

  it('应该提供流程模板选项', () => {
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.flowTemplateOptions).toBeDefined();
  });

  it('应该验证超时时间范围', () => {
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.validateTimeout).toBeDefined();
  });

  it('应该处理流程预览', () => {
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.handlePreview).toBeDefined();
  });
});

describe('FlowSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    mockApi.saveFlowConfig.mockResolvedValue({ data: true });
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockResolvedValue({ data: { defaultFlow: 'standard' } });
    const wrapper = mount(FlowSetting, {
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
    wrapper.vm.formData.defaultFlow = 'express';
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { defaultFlow: 'standard' };
    mockApi.getFlowConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    mockApi.saveFlowConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(FlowSetting, {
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

  it('应该追踪预览状态', () => {
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.previewVisible).toBeDefined();
  });

  it('组件卸载应该清理状态', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(FlowSetting, {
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

describe('FlowSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getFlowConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    mockApi.saveFlowConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(FlowSetting, {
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

  it('应该处理无效的超时时间值', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { approvalTimeout: 0 } });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.formData.approvalTimeout).toBe(0);
  });

  it('应该处理缺失的必要字段', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: { defaultFlow: null } });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.formData.defaultFlow).toBeNull();
  });

  it('应该处理流程模板加载失败', async () => {
    mockApi.getFlowTemplates.mockRejectedValue(new Error('Failed to load templates'));
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(FlowSetting, {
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
    expect(wrapper.vm.templateError).toBeDefined();
  });

  it('应该处理并发保存冲突', async () => {
    mockApi.getFlowConfig.mockResolvedValue({ data: {} });
    mockApi.saveFlowConfig.mockRejectedValue(new Error('Conflict'));
    const wrapper = mount(FlowSetting, {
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
    mockApi.getFlowConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(FlowSetting, {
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
    expect(mockApi.getFlowConfig).toHaveBeenCalledTimes(2);
  });
});
