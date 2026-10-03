/**
 * JsonPreview JSON预览组件 测试
 * @author chenweihua
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import JsonPreview from '@/components/custom/json-preview.vue';

vi.mock('highlight.js/lib/core', () => ({
  __esModule: true,
  default: { registerLanguage: vi.fn() },
  registerLanguage: vi.fn()
}));

vi.mock('highlight.js/lib/languages/json', () => ({
  __esModule: true,
  default: 'json-language'
}));

vi.mock('tailwind-merge', () => ({
  __esModule: true,
  default: vi.fn((...args: string[]) => args.filter(Boolean).join(' ')),
  twMerge: vi.fn((...args: string[]) => args.filter(Boolean).join(' '))
}));

describe('JsonPreview - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '{"name": "test"}' }
    });
    expect(wrapper.exists()).toBe(true);
  });
});

describe('JsonPreview - Props 传递', () => {
  it('应该正确传递 code prop', () => {
    const code = '{"key": "value"}';
    const wrapper = mount(JsonPreview, {
      props: { code }
    });
    expect(wrapper.props('code')).toBe(code);
  });

  it('应该正确传递 class prop', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '{}', class: 'custom-class' }
    });
    expect(wrapper.props('class')).toBe('custom-class');
  });

  it('showLineNumbers 默认值应为 false', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '{}' }
    });
    expect(wrapper.props('showLineNumbers')).toBe(false);
  });

  it('应该接受 showLineNumbers: true', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '{}', showLineNumbers: true }
    });
    expect(wrapper.props('showLineNumbers')).toBe(true);
  });

  it('class 默认值应为空字符串', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '{}' }
    });
    expect(wrapper.props('class')).toBe('');
  });

  it('code 默认值应为空字符串', () => {
    const wrapper = mount(JsonPreview, {});
    expect(wrapper.props('code')).toBe('');
  });
});

describe('JsonPreview - JSON格式化', () => {
  it('应该格式化有效的 JSON 字符串', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '{"Name":"test","value":123}' }
    });
    const formatted = wrapper.vm.jsonData;
    expect(formatted).toContain('\n');
    expect(formatted).toContain('"Name"');
  });

  it('应该处理已经是对象的 code', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: { name: 'test', value: 123 } }
    });
    expect(wrapper.vm.jsonData).toContain('"name"');
  });

  it('空字符串应返回空字符串', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '' }
    });
    expect(wrapper.vm.jsonData).toBe('');
  });

  it('无效 JSON 应返回原始字符串', () => {
    const invalidJson = 'not a json string';
    const wrapper = mount(JsonPreview, {
      props: { code: invalidJson }
    });
    expect(wrapper.vm.jsonData).toBe(invalidJson);
  });

  it('嵌套 JSON 应该正确格式化', () => {
    const nestedJson = '{"user":{"name":"test","roles":["admin","user"]}}';
    const wrapper = mount(JsonPreview, {
      props: { code: nestedJson }
    });
    expect(wrapper.vm.jsonData).toContain('"user"');
    expect(wrapper.vm.jsonData).toContain('"roles"');
  });
});

describe('JsonPreview - 异常与边界场景', () => {
  it('code 为 undefined 时应返回空字符串', () => {
    const wrapper = mount(JsonPreview, {});
    expect(wrapper.vm.jsonData).toBe('');
  });

  it('code 为 null 时应返回空字符串', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: null as any }
    });
    expect(wrapper.vm.jsonData).toBe('');
  });

  it('空 JSON 对象应该正常格式化', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '{}' }
    });
    expect(wrapper.vm.jsonData).toContain('{}');
  });

  it('空 JSON 数组应该正常格式化', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '[]' }
    });
    expect(wrapper.vm.jsonData).toContain('[]');
  });

  it('JSON 数组应该正确格式化', () => {
    const wrapper = mount(JsonPreview, {
      props: { code: '[1,2,3]' }
    });
    expect(wrapper.vm.jsonData).toContain('1');
    expect(wrapper.vm.jsonData).toContain('2');
  });
});
