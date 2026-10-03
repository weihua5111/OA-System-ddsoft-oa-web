/**
 * UmoDocEditor 组件单元测试
 * @description UMO文档编辑器组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UmoDocEditor from '@/components/custom/umo-doc-editor.vue';

vi.mock('@/service/api/system/oss', () => ({
  fetchBatchDeleteOss: vi.fn(() => Promise.resolve({ error: null })),
  fetchUploadFile: vi.fn(() => Promise.resolve({ error: null, data: { ossId: 1, url: 'http://test.com/file.jpg' } }))
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    locale: 'zh-CN'
  })
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({
    darkMode: false
  })
}));

vi.mock('@umoteam/editor', () => ({
  UmoEditor: { name: 'UmoEditor', template: '<div class="umo-editor"></div>' }
}));

describe('UmoDocEditor 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(UmoDocEditor, {
      props: {
        value: '',
        ...props
      },
      global: {
        stubs: {
          'umo-editor': {
            template: '<div class="umo-editor"></div>',
            props: ['theme'],
            methods: { setContent: vi.fn(), saveContent: vi.fn() }
          }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('编辑器容器渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.umo-editor').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('value')).toBe('');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({ value: '<p>Test Content</p>' });
      expect(wrapper.props('value')).toBe('<p>Test Content</p>');
    });
  });

  describe('事件触发', () => {
    it('submitted 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('submitted', '<p>Test</p>');
      expect(wrapper.emitted('submitted')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('空内容', () => {
      wrapper = createWrapper({ value: '' });
      const vm = wrapper.vm as any;
      expect(vm.value).toBe('');
    });
  });

  describe('异步加载/请求', () => {
    it('handleFileUpload 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleFileUpload).toBe('function');
    });

    it('handleFileDelete 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleFileDelete).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('保存内容处理', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const result = await vm.handleSave({ html: '<p>Saved</p>' });
      expect(result).toBe(true);
    });
  });
});
