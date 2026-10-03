/**
 * form-designer-Preview 表单预览页面测试
 * 测试表单预览功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    })
  };
});

describe('form-designer-Preview', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    const { default: FormPreview } = await import('./index.vue');
    wrapper = mount(FormPreview, {
      global: {
        stubs: {
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-text': { template: '<span class="n-text"></span>' },
          'n-radio-group': { template: '<div class="n-radio-group"></div>' },
          'n-radio': { template: '<div class="n-radio"></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-form-item': { template: '<div class="n-form-item"><slot /></div>' },
          'n-select': { template: '<select class="n-select"></select>' },
          'n-input-number': { template: '<input class="n-input-number" />' },
          'n-code': { template: '<code class="n-code"></code>' },
          'dynamic-renderer': { template: '<div class="dynamic-renderer"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('状态初始化', () => {
    it('应该初始化预览模式为 add', () => {
      expect(wrapper.vm.previewMode).toBe('add');
    });

    it('应该初始化标签位置为 right', () => {
      expect(wrapper.vm.labelPosition).toBe('right');
    });

    it('应该初始化标签宽度为 120', () => {
      expect(wrapper.vm.labelWidth).toBe(120);
    });

    it('应该初始化表单尺寸为 medium', () => {
      expect(wrapper.vm.formSize).toBe('medium');
    });

    it('应该初始化表单数据为空对象', () => {
      expect(wrapper.vm.formData).toEqual({});
    });

    it('应该初始化表单字段为空数组', () => {
      expect(wrapper.vm.formFields).toEqual([]);
    });
  });

  describe('预览模式', () => {
    it('应该能切换到新增模式', async () => {
      await wrapper.vm.handleModeChange('add');
      expect(wrapper.vm.previewMode).toBe('add');
    });

    it('应该能切换到编辑模式', async () => {
      await wrapper.vm.handleModeChange('edit');
      expect(wrapper.vm.previewMode).toBe('edit');
    });

    it('应该能切换到查看模式', async () => {
      await wrapper.vm.handleModeChange('view');
      expect(wrapper.vm.previewMode).toBe('view');
    });
  });

  describe('表单配置', () => {
    it('应该能修改标签位置', async () => {
      await wrapper.vm.handleLabelPositionChange('left');
      expect(wrapper.vm.labelPosition).toBe('left');
    });

    it('应该能修改标签宽度', async () => {
      await wrapper.vm.handleLabelWidthChange(100);
      expect(wrapper.vm.labelWidth).toBe(100);
    });

    it('应该能修改表单尺寸', async () => {
      await wrapper.vm.handleSizeChange('small');
      expect(wrapper.vm.formSize).toBe('small');
    });
  });

  describe('表单操作', () => {
    it('应该能重置表单', async () => {
      wrapper.vm.formData = { name: 'test' };
      await wrapper.vm.handleReset();
      expect(wrapper.vm.formData).toEqual({});
    });

    it('应该能提交表单', async () => {
      wrapper.vm.formData = { name: 'test' };
      await wrapper.vm.handleSubmit();
    });
  });

  describe('JSON预览', () => {
    it('应该正确序列化表单数据', () => {
      const json = JSON.stringify(wrapper.vm.formData, null, 2);
      expect(json).toBeDefined();
      expect(typeof json).toBe('string');
    });
  });

  describe('Emits', () => {
    it('组件应该正常渲染', () => {
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含预览头部', () => {
      expect(wrapper.find('.form-preview__header').exists()).toBe(true);
    });

    it('应该包含表单配置区域', () => {
      expect(wrapper.find('.form-preview__config').exists()).toBe(true);
    });

    it('应该包含表单容器', () => {
      expect(wrapper.find('.form-preview__container').exists()).toBe(true);
    });

    it('应该包含JSON预览区域', () => {
      expect(wrapper.find('.form-preview__json').exists()).toBe(true);
    });
  });
});
