/**
 * StatusSwitch 组件单元测试
 * @description 状态开关组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StatusSwitch from '@/components/custom/status-switch.vue';

vi.mock('@sa/hooks', () => ({
  useBoolean: () => ({
    bool: ref(false),
    setTrue: vi.fn(),
    setFalse: vi.fn()
  })
}));

vi.mock('@/constants/business', () => ({
  enableStatusRecord: { 0: '启用', 1: '禁用' }
}));

describe('StatusSwitch 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(StatusSwitch, {
      props: {
        value: '0',
        disabled: false,
        info: '用户',
        ...props
      },
      global: {
        stubs: {
          'n-switch': {
            template: '<input type="checkbox" class="n-switch" />',
            props: ['value', 'disabled', 'loading', 'checked-value', 'unchecked-value']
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

    it('开关渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-switch').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('value')).toBe('0');
      expect(wrapper.props('disabled')).toBe(false);
      expect(wrapper.props('info')).toBe('用户');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        value: '1',
        disabled: true,
        info: '角色'
      });
      expect(wrapper.props('value')).toBe('1');
      expect(wrapper.props('disabled')).toBe(true);
      expect(wrapper.props('info')).toBe('角色');
    });
  });

  describe('事件触发', () => {
    it('submitted 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('submitted', '1', vi.fn());
      expect(wrapper.emitted('submitted')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('禁用状态', () => {
      wrapper = createWrapper({ disabled: true });
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });
  });

  describe('异步加载/请求', () => {
    it('handleUpdateValue 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleUpdateValue).toBe('function');
    });
  });
});
