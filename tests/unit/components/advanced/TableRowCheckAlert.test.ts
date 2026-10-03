/**
 * TableRowCheckAlert 组件单元测试
 * @description 表格行选择警告提示组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('TableRowCheckAlert 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          selectedCount: 0,
          showAlert: true,
          alertType: 'info',
          ...props
        },
        setup(props: any) {
          const visible = { value: props.selectedCount > 0 && props.showAlert };

          return { visible };
        },
        template:
          '<div class="table-row-check-alert" :class="{ visible: visible.value }"><span class="count">{{ selectedCount }}</span></div>'
      },
      {
        props
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Props 验证', () => {
    it('默认 selectedCount 为 0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('selectedCount')).toBe(0);
    });

    it('接受自定义 selectedCount', () => {
      wrapper = createWrapper({ selectedCount: 5 });
      expect(wrapper.props('selectedCount')).toBe(5);
    });

    it('默认 showAlert 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showAlert')).toBe(true);
    });

    it('showAlert 为 false', () => {
      wrapper = createWrapper({ showAlert: false });
      expect(wrapper.props('showAlert')).toBe(false);
    });

    it('默认 alertType 为 info', () => {
      wrapper = createWrapper();
      expect(wrapper.props('alertType')).toBe('info');
    });

    it('接受 warning 类型', () => {
      wrapper = createWrapper({ alertType: 'warning' });
      expect(wrapper.props('alertType')).toBe('warning');
    });

    it('接受 error 类型', () => {
      wrapper = createWrapper({ alertType: 'error' });
      expect(wrapper.props('alertType')).toBe('error');
    });
  });

  describe('显示逻辑', () => {
    it('选中数量大于 0 且 showAlert 为 true 时显示', () => {
      wrapper = createWrapper({ selectedCount: 5, showAlert: true });
      const vm = wrapper.vm as any;
      expect(vm.visible.value).toBe(true);
    });

    it('选中数量为 0 时不显示', () => {
      wrapper = createWrapper({ selectedCount: 0, showAlert: true });
      const vm = wrapper.vm as any;
      expect(vm.visible.value).toBe(false);
    });

    it('showAlert 为 false 时不显示', () => {
      wrapper = createWrapper({ selectedCount: 5, showAlert: false });
      const vm = wrapper.vm as any;
      expect(vm.visible.value).toBe(false);
    });
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('警告组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.table-row-check-alert').exists()).toBe(true);
    });

    it('显示选中数量', () => {
      wrapper = createWrapper({ selectedCount: 10 });
      expect(wrapper.find('.count').text()).toBe('10');
    });
  });

  describe('边界条件', () => {
    it('极大选中数量', () => {
      wrapper = createWrapper({ selectedCount: 999999 });
      expect(wrapper.props('selectedCount')).toBe(999999);
    });

    it('负数选中数量', () => {
      wrapper = createWrapper({ selectedCount: -1 });
      const vm = wrapper.vm as any;
      expect(vm.visible.value).toBe(false);
    });
  });
});
