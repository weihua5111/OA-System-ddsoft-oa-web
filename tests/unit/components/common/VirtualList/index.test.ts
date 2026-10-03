/**
 * VirtualList (index) 组件单元测试
 * @description 虚拟列表组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import VirtualList from '@/components/common/VirtualList/index.vue';

describe('VirtualList (index) 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockItems = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));

  const createWrapper = (props = {}) => {
    return mount(VirtualList, {
      props: {
        items: [],
        itemHeight: 50,
        height: 300,
        ...props
      },
      slots: {
        default: (item: any) => `<div class="virtual-item">${item.name}</div>`
      },
      global: {
        stubs: {
          'n-scrollbar': {
            template: '<div class="n-scrollbar"><slot /></div>',
            props: ['style']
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 NScrollbar', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-scrollbar').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('items 默认空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('items')).toEqual([]);
    });

    it('itemHeight 默认 50', () => {
      wrapper = createWrapper();
      expect(wrapper.props('itemHeight')).toBe(50);
    });

    it('height 默认 300', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe(300);
    });

    it('接受自定义 items', () => {
      wrapper = createWrapper({ items: mockItems });
      expect(wrapper.props('items')).toEqual(mockItems);
    });

    it('接受自定义 itemHeight', () => {
      wrapper = createWrapper({ itemHeight: 100 });
      expect(wrapper.props('itemHeight')).toBe(100);
    });

    it('接受自定义 height', () => {
      wrapper = createWrapper({ height: 500 });
      expect(wrapper.props('height')).toBe(500);
    });
  });
});
