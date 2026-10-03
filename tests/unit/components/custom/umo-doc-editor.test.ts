/**
 * UmoDocEditor UMO文档编辑器组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UmoDocEditor from '@/components/custom/umo-doc-editor.vue';

vi.mock('@/service/api/system/oss', () => ({
  fetchBatchDeleteOss: vi.fn(() => Promise.resolve({ error: null })),
  fetchUploadFile: vi.fn(() =>
    Promise.resolve({
      error: null,
      data: { ossId: 1, url: 'https://example.com/test.jpg' }
    })
  )
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({ locale: 'zh-CN' }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({ darkMode: false }))
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: {
    name: 'SvgIcon',
    props: ['icon', 'localIcon'],
    template: '<svg class="svg-icon-mock"></svg>'
  }
}));

vi.mock('@umoteam/editor', () => ({
  UmoEditor: {
    name: 'UmoEditor',
    template: '<div class="umo-editor-mock"></div>',
    props: ['theme'],
    emits: ['save', 'file-upload', 'file-delete'],
    setup() {
      return {
        setContent: vi.fn(),
        setLocale: vi.fn(),
        saveContent: vi.fn()
      };
    }
  }
}));

vi.stubGlobal('$dialog', {
  warning: vi.fn()
});

describe('UmoDocEditor', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(UmoDocEditor, {
      props: { value: '', ...props },
      global: { stubs: {} }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('组件挂载', () => {
    it('应该正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含编辑器容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.umo-editor').exists()).toBe(true);
    });

    it('UmoEditor 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'UmoEditor' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('value 默认值应为空字符串', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('');
    });

    it('应该接受自定义 value', () => {
      wrapper = createWrapper({ value: '<p>测试内容</p>' });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('<p>测试内容</p>');
    });

    it('应该接受空字符串 value', () => {
      wrapper = createWrapper({ value: '' });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('');
    });
  });

  describe('方法测试', () => {
    it('handleSave 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSave).toBe('function');
    });

    it('handleFileUpload 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleFileUpload).toBe('function');
    });

    it('handleFileDelete 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleFileDelete).toBe('function');
    });
  });

  describe('暴露方法', () => {
    it('saveContent 应该被暴露', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.saveContent).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('空 HTML 内容应该正常渲染', () => {
      wrapper = createWrapper({ value: '' });
      expect(wrapper.exists()).toBe(true);
    });

    it('复杂 HTML 内容应该正常渲染', () => {
      const html = '<div><p>段落</p><ul><li>列表项</li></ul></div>';
      wrapper = createWrapper({ value: html });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
