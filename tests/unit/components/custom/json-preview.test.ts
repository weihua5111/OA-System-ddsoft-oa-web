/**
 * JsonPreview JSON预览组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import JsonPreview from '@/components/custom/json-preview.vue';

vi.mock('highlight.js/lib/core', () => ({
  default: {
    registerLanguage: vi.fn()
  }
}));

vi.mock('highlight.js/lib/languages/json', () => ({ default: {} }));

vi.mock('tailwind-merge', () => ({
  twMerge: vi.fn((...args: (string | undefined)[]) => args.filter(Boolean).join(' '))
}));

vi.mock('naive-ui', () => ({
  NScrollbar: {
    name: 'NScrollbar',
    template: '<div class="n-scrollbar-mock"><slot /></div>',
    props: ['class']
  },
  NCode: {
    name: 'NCode',
    template: '<code class="n-code-mock"><slot /></code>',
    props: ['code', 'hljs', 'language', 'showLineNumbers', 'wordWrap']
  }
}));

describe('JsonPreview', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(JsonPreview, {
      props: {
        class: '',
        code: '',
        showLineNumbers: false,
        ...props
      },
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

    it('NScrollbar 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NScrollbar' }).exists()).toBe(true);
    });

    it('NCode 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NCode' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('class 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('class')).toBe('');
    });

    it('code 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('code')).toBe('');
    });

    it('showLineNumbers 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showLineNumbers')).toBe(false);
    });

    it('应该接受自定义 class', () => {
      wrapper = createWrapper({ class: 'custom-class' });
      expect(wrapper.props('class')).toBe('custom-class');
    });

    it('应该接受自定义 code', () => {
      wrapper = createWrapper({ code: '{"key": "value"}' });
      expect(wrapper.props('code')).toBe('{"key": "value"}');
    });

    it('应该接受 showLineNumbers: true', () => {
      wrapper = createWrapper({ showLineNumbers: true });
      expect(wrapper.props('showLineNumbers')).toBe(true);
    });
  });

  describe('JSON 数据格式化', () => {
    it('应该正确格式化有效的 JSON 字符串', () => {
      wrapper = createWrapper({ code: '{"name":"test"}' });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toBe('{\n\t"name": "test"\n}');
    });

    it('应该处理对象类型的 code', () => {
      wrapper = createWrapper({ code: { name: 'test', value: 123 } as any });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toContain('name');
      expect(vm.jsonData).toContain('test');
    });

    it('空字符串应该返回空字符串', () => {
      wrapper = createWrapper({ code: '' });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toBe('');
    });

    it('无效 JSON 应该返回原始值', () => {
      wrapper = createWrapper({ code: 'not a json string' });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toBe('not a json string');
    });

    it('应该正确格式化嵌套的 JSON', () => {
      const nested = { user: { name: '张三', details: { age: 25 } } };
      wrapper = createWrapper({ code: nested as any });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toContain('user');
      expect(vm.jsonData).toContain('张三');
    });

    it('应该正确格式化数组 JSON', () => {
      const arr = [{ id: 1 }, { id: 2 }];
      wrapper = createWrapper({ code: arr as any });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toContain('id');
    });
  });

  describe('边界条件', () => {
    it('无 props 应该正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });

    it('超长 JSON 应该正常格式化', () => {
      const longJson = { data: 'x'.repeat(10000) };
      wrapper = createWrapper({ code: longJson as any });
      expect(wrapper.exists()).toBe(true);
    });

    it('特殊字符 JSON 应该正常处理', () => {
      wrapper = createWrapper({ code: '{"special": "测试\\n换行\\t制表"}' });
      expect(wrapper.exists()).toBe(true);
    });

    it('数字类型的 code 应该正确格式化', () => {
      wrapper = createWrapper({ code: 12345 as any });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toBe('12345');
    });

    it('布尔值类型的 code 应该正确格式化', () => {
      wrapper = createWrapper({ code: true as any });
      const vm = wrapper.vm as any;
      expect(vm.jsonData).toBe('true');
    });
  });
});
