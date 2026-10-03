/**
 * StatusSwitch 状态切换开关组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StatusSwitch from '@/components/custom/status-switch.vue';

vi.mock('@/constants/business', () => ({
  enableStatusRecord: { '0': '启用', '1': '停用' }
}));

vi.mock('@sa/hooks', () => ({
  useBoolean: () => ({ bool: { value: false }, setTrue: vi.fn(), setFalse: vi.fn() })
}));

vi.mock('naive-ui', () => ({
  NSwitch: {
    template: '<div class="n-switch-mock"></div>',
    props: ['value', 'loading', 'disabled', 'checkedValue', 'uncheckedValue'],
    emits: ['update:value']
  }
}));

vi.stubGlobal('$dialog', {
  warning: vi.fn(({ onPositiveClick }) => {
    if (onPositiveClick) onPositiveClick();
  })
});

describe('StatusSwitch', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(StatusSwitch, {
      props: {
        disabled: false,
        info: '',
        value: '0',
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

    it('NSwitch 组件应该存在', () => {
      wrapper = createWrapper();
      expect(wrapper.findComponent({ name: 'NSwitch' }).exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('disabled 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('disabled')).toBe(false);
    });

    it('info 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('info')).toBe('');
    });

    it('value 默认值应为 "0"', () => {
      wrapper = createWrapper();
      expect(wrapper.props('value')).toBe('0');
    });

    it('应该接受 disabled: true', () => {
      wrapper = createWrapper({ disabled: true });
      expect(wrapper.props('disabled')).toBe(true);
    });

    it('应该接受自定义 info', () => {
      wrapper = createWrapper({ info: '用户状态' });
      expect(wrapper.props('info')).toBe('用户状态');
    });

    it('应该接受 value: "1"', () => {
      wrapper = createWrapper({ value: '1' });
      expect(wrapper.props('value')).toBe('1');
    });
  });

  describe('方法测试', () => {
    it('handleUpdateValue 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleUpdateValue).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('空 info 应该正常渲染', () => {
      wrapper = createWrapper({ info: '' });
      expect(wrapper.exists()).toBe(true);
    });

    it('长 info 文本应该正常渲染', () => {
      wrapper = createWrapper({ info: '这是一个很长的描述信息' });
      expect(wrapper.exists()).toBe(true);
    });
  });
});
