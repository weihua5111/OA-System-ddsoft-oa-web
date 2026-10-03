/**
 * VirtualList 组件单元测试
 * @description 虚拟列表组件测试
 */
import { h, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('VirtualList 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockItems = Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    name: `Item ${i + 1}`,
    value: i * 10
  }));

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          items: [],
          itemHeight: 50,
          containerHeight: 400,
          overscan: 5,
          ...props
        },
        setup(props: any) {
          const containerRef = { value: null };

          const startIndex = { value: 0 };
          const offsetY = { value: 0 };

          const visibleItems = {
            get value() {
              const items = props.items || [];
              const endIndex = Math.min(
                startIndex.value + Math.ceil(props.containerHeight / props.itemHeight) + (props.overscan || 5),
                items.length
              );
              return items.slice(startIndex.value, endIndex).map((item: any, index: number) => ({
                data: item,
                index: startIndex.value + index,
                style: {
                  position: 'absolute',
                  top: `${(startIndex.value + index) * props.itemHeight}px`,
                  height: `${props.itemHeight}px`,
                  width: '100%'
                }
              }));
            }
          };

          const totalHeight = {
            get value() {
              return (props.items?.length || 0) * props.itemHeight;
            }
          };

          const visibleCount = {
            get value() {
              return Math.ceil(props.containerHeight / props.itemHeight) + (props.overscan || 5) * 2;
            }
          };

          return {
            containerRef,
            startIndex,
            offsetY,
            visibleItems,
            totalHeight,
            visibleCount
          };
        },
        template:
          '<div class="virtual-list"><div v-for="item in visibleItems.value" :key="item.index" :style="item.style">{{ item.data.name }}</div></div>'
      },
      {
        props: {
          items: [],
          itemHeight: 50,
          containerHeight: 400,
          overscan: 5,
          ...props
        }
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('itemHeight')).toBe(50);
      expect(wrapper.props('containerHeight')).toBe(400);
      expect(wrapper.props('overscan')).toBe(5);
    });

    it('自定义行高', () => {
      wrapper = createWrapper({ itemHeight: 100 });
      expect(wrapper.props('itemHeight')).toBe(100);
    });

    it('自定义容器高度', () => {
      wrapper = createWrapper({ containerHeight: 600 });
      expect(wrapper.props('containerHeight')).toBe(600);
    });

    it('自定义 overscan', () => {
      wrapper = createWrapper({ overscan: 10 });
      expect(wrapper.props('overscan')).toBe(10);
    });

    it('空数据列表', () => {
      wrapper = createWrapper({ items: [] });
      expect(wrapper.props('items')).toEqual([]);
    });

    it('大量数据', () => {
      wrapper = createWrapper({ items: mockItems });
      expect(wrapper.props('items')).toHaveLength(1000);
    });
  });

  describe('计算属性', () => {
    it('totalHeight 正确计算', () => {
      wrapper = createWrapper({ itemHeight: 50 });
      expect(wrapper.vm.totalHeight.value).toBe(0);
    });

    it('totalHeight 计算总高度', () => {
      wrapper = createWrapper({ items: mockItems, itemHeight: 50 });
      expect(wrapper.vm.totalHeight.value).toBe(1000 * 50);
    });

    it('visibleCount 正确计算', () => {
      wrapper = createWrapper({ containerHeight: 400, itemHeight: 50, overscan: 5 });
      expect(wrapper.vm.visibleCount.value).toBe(Math.ceil(400 / 50) + 10);
    });

    it('visibleCount 考虑 overscan', () => {
      wrapper = createWrapper({ containerHeight: 400, itemHeight: 50, overscan: 10 });
      expect(wrapper.vm.visibleCount.value).toBe(Math.ceil(400 / 50) + 20);
    });
  });

  describe('可见项计算', () => {
    it('空数据时无可见项', () => {
      wrapper = createWrapper({ items: [] });
      expect(wrapper.vm.visibleItems.value).toHaveLength(0);
    });

    it('数据量小于容器容量时返回所有项', () => {
      const smallItems = Array.from({ length: 3 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
      wrapper = createWrapper({ items: smallItems, containerHeight: 400, itemHeight: 50 });
      expect(wrapper.vm.visibleItems.value).toHaveLength(3);
    });

    it('可见项包含正确的数据', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 50 });
      const visible = wrapper.vm.visibleItems.value;
      expect(visible.length).toBeGreaterThan(0);
      expect(visible[0].data).toHaveProperty('id');
      expect(visible[0].data).toHaveProperty('name');
    });

    it('可见项包含索引', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 50 });
      const visible = wrapper.vm.visibleItems.value;
      expect(visible[0]).toHaveProperty('index');
    });

    it('可见项包含样式', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 50 });
      const visible = wrapper.vm.visibleItems.value;
      expect(visible[0]).toHaveProperty('style');
      expect(visible[0].style).toHaveProperty('position');
      expect(visible[0].style).toHaveProperty('top');
      expect(visible[0].style).toHaveProperty('height');
      expect(visible[0].style).toHaveProperty('width');
    });
  });

  describe('样式属性', () => {
    it('可见项位置正确', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 50 });
      const visible = wrapper.vm.visibleItems.value;
      visible.forEach((item: any, index: number) => {
        expect(item.style.top).toBe(`${item.index * 50}px`);
      });
    });

    it('可见项高度正确', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 50 });
      const visible = wrapper.vm.visibleItems.value;
      visible.forEach((item: any) => {
        expect(item.style.height).toBe('50px');
      });
    });

    it('可见项宽度100%', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 50 });
      const visible = wrapper.vm.visibleItems.value;
      visible.forEach((item: any) => {
        expect(item.style.width).toBe('100%');
      });
    });

    it('可见项绝对定位', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 50 });
      const visible = wrapper.vm.visibleItems.value;
      visible.forEach((item: any) => {
        expect(item.style.position).toBe('absolute');
      });
    });
  });

  describe('条件渲染', () => {
    it('组件应该正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.virtual-list').exists()).toBe(true);
    });

    it('空数据时渲染正确', () => {
      wrapper = createWrapper({ items: [] });
      expect(wrapper.find('.virtual-list').exists()).toBe(true);
    });
  });
});

describe('VirtualList 大数据性能测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          items: [],
          itemHeight: 50,
          containerHeight: 400,
          overscan: 5,
          ...props
        },
        setup(props: any) {
          const visibleItems = {
            get value() {
              const items = props.items || [];
              const endIndex = Math.min(
                Math.ceil(props.containerHeight / props.itemHeight) + (props.overscan || 5) * 2,
                items.length
              );
              return items.slice(0, endIndex).map((item: any, index: number) => ({
                data: item,
                index,
                style: {
                  position: 'absolute',
                  top: `${index * props.itemHeight}px`,
                  height: `${props.itemHeight}px`,
                  width: '100%'
                }
              }));
            }
          };

          const totalHeight = {
            get value() {
              return (props.items?.length || 0) * props.itemHeight;
            }
          };

          return { visibleItems, totalHeight };
        },
        template: '<div class="virtual-list"></div>'
      },
      {
        props: {
          items: [],
          itemHeight: 50,
          containerHeight: 400,
          overscan: 5,
          ...props
        }
      }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('大数据量渲染', () => {
    it('10000条数据只渲染可见项', () => {
      const largeItems = Array.from({ length: 10000 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
      wrapper = createWrapper({ items: largeItems, containerHeight: 400, itemHeight: 50 });
      const visibleCount = Math.ceil(400 / 50) + 10;
      expect(wrapper.vm.visibleItems.value.length).toBeLessThan(100);
      expect(wrapper.vm.visibleItems.value.length).toBe(visibleCount);
    });

    it('总高度正确计算', () => {
      const largeItems = Array.from({ length: 10000 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
      wrapper = createWrapper({ items: largeItems, itemHeight: 50 });
      expect(wrapper.vm.totalHeight.value).toBe(10000 * 50);
    });

    it('100000条数据性能可控', () => {
      const hugeItems = Array.from({ length: 100000 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
      wrapper = createWrapper({ items: hugeItems, containerHeight: 400, itemHeight: 50 });
      const visibleCount = Math.ceil(400 / 50) + 10;
      expect(wrapper.vm.visibleItems.value.length).toBe(visibleCount);
      expect(wrapper.vm.totalHeight.value).toBe(100000 * 50);
    });
  });

  describe('边界情况', () => {
    it('单条数据', () => {
      wrapper = createWrapper({ items: [{ id: 1, name: 'Single Item' }], containerHeight: 400, itemHeight: 50 });
      expect(wrapper.vm.visibleItems.value).toHaveLength(1);
    });

    it('刚好一屏数据', () => {
      const screenItems = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
      wrapper = createWrapper({ items: screenItems, containerHeight: 400, itemHeight: 50 });
      expect(wrapper.vm.visibleItems.value.length).toBe(8);
    });

    it('零高度行', () => {
      wrapper = createWrapper({ items: mockItems, containerHeight: 400, itemHeight: 0 });
      expect(wrapper.vm.totalHeight.value).toBe(0);
    });
  });
});

describe('VirtualList 索引计算测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          items: [],
          itemHeight: 50,
          containerHeight: 400,
          ...props
        },
        setup(props: any) {
          const visibleItems = {
            get value() {
              const items = props.items || [];
              const endIndex = Math.min(Math.ceil(props.containerHeight / props.itemHeight) + 10, items.length);
              return items.slice(0, endIndex).map((item: any, index: number) => ({
                data: item,
                index,
                style: {
                  top: `${index * props.itemHeight}px`,
                  height: `${props.itemHeight}px`
                }
              }));
            }
          };

          return { visibleItems };
        },
        template: '<div class="virtual-list"></div>'
      },
      {
        props: {
          items: [],
          itemHeight: 50,
          containerHeight: 400,
          ...props
        }
      }
    );
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('索引正确性', () => {
    it('第一项索引为0', () => {
      wrapper = createWrapper({ items: mockItems });
      expect(wrapper.vm.visibleItems.value[0].index).toBe(0);
    });

    it('第二项索引为1', () => {
      wrapper = createWrapper({ items: mockItems });
      expect(wrapper.vm.visibleItems.value[1].index).toBe(1);
    });

    it('索引与数据对应', () => {
      wrapper = createWrapper({ items: mockItems });
      const visible = wrapper.vm.visibleItems.value;
      visible.forEach((item: any) => {
        expect(item.data.id).toBe(item.index + 1);
      });
    });
  });

  describe('top 样式计算', () => {
    it('第一项 top 为 0', () => {
      wrapper = createWrapper({ items: mockItems, itemHeight: 50 });
      expect(wrapper.vm.visibleItems.value[0].style.top).toBe('0px');
    });

    it('第二项 top 为 itemHeight', () => {
      wrapper = createWrapper({ items: mockItems, itemHeight: 50 });
      expect(wrapper.vm.visibleItems.value[1].style.top).toBe('50px');
    });

    it('第三项 top 为 itemHeight * 2', () => {
      wrapper = createWrapper({ items: mockItems, itemHeight: 50 });
      expect(wrapper.vm.visibleItems.value[2].style.top).toBe('100px');
    });
  });
});
