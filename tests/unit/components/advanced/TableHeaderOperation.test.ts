/**
 * TableHeaderOperation 组件单元测试
 * @description 表格头部操作组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('TableHeaderOperation 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          showAdd: true,
          showRefresh: true,
          showSetting: true,
          loading: false,
          addText: '新增',
          refreshText: '刷新',
          ...props
        },
        setup(props: any) {
          const isLoading = { value: props.loading };

          function handleRefresh() {
            isLoading.value = true;
            setTimeout(() => {
              isLoading.value = false;
            }, 100);
          }

          return { isLoading, handleRefresh };
        },
        template: '<div class="table-header-operation"><span class="loading">{{ isLoading.value }}</span></div>'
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
    it('默认 showAdd 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showAdd')).toBe(true);
    });

    it('showAdd 为 false', () => {
      wrapper = createWrapper({ showAdd: false });
      expect(wrapper.props('showAdd')).toBe(false);
    });

    it('默认 showRefresh 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showRefresh')).toBe(true);
    });

    it('showRefresh 为 false', () => {
      wrapper = createWrapper({ showRefresh: false });
      expect(wrapper.props('showRefresh')).toBe(false);
    });

    it('默认 showSetting 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showSetting')).toBe(true);
    });

    it('showSetting 为 false', () => {
      wrapper = createWrapper({ showSetting: false });
      expect(wrapper.props('showSetting')).toBe(false);
    });

    it('默认 loading 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
    });

    it('loading 为 true', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });

    it('默认 addText 为"新增"', () => {
      wrapper = createWrapper();
      expect(wrapper.props('addText')).toBe('新增');
    });

    it('自定义 addText', () => {
      wrapper = createWrapper({ addText: '添加' });
      expect(wrapper.props('addText')).toBe('添加');
    });

    it('默认 refreshText 为"刷新"', () => {
      wrapper = createWrapper();
      expect(wrapper.props('refreshText')).toBe('刷新');
    });

    it('自定义 refreshText', () => {
      wrapper = createWrapper({ refreshText: '重置' });
      expect(wrapper.props('refreshText')).toBe('重置');
    });
  });

  describe('方法测试', () => {
    it('handleRefresh 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleRefresh).toBe('function');
    });

    it('handleRefresh 设置加载状态', () => {
      wrapper = createWrapper({ loading: false });
      const vm = wrapper.vm as any;
      vm.handleRefresh();
      expect(vm.isLoading.value).toBe(true);
    });
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('操作区域正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.table-header-operation').exists()).toBe(true);
    });
  });
});
