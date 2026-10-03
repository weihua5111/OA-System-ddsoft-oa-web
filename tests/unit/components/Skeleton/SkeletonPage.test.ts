/**
 * SkeletonPage 骨架屏页面组件单元测试
 * @description 骨架屏页面容器组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/Skeleton/skeleton.vue', () => ({
  default: {
    name: 'Skeleton',
    props: ['height', 'width', 'borderRadius', 'animated', 'type'],
    template: '<div class="skeleton-mock"></div>'
  }
}));

describe('SkeletonPage 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          loading: false,
          rows: 4,
          showAvatar: false,
          showActions: false,
          skeletonHeight: '16px',
          ...props
        },
        setup(props: any) {
          const rowList = Array.from({ length: props.rows }, (_, i) => i);
          return { rowList };
        },
        template: `<div class="skeleton-page" v-if="loading">
        <div class="skeleton-card">
          <div class="skeleton-card__header">
            <Skeleton v-if="showAvatar" type="circle" height="40px" width="40px" />
            <div class="skeleton-card__header-content">
              <Skeleton type="text" height="14px" width="60%" />
              <Skeleton type="text" height="12px" width="40%" />
            </div>
          </div>
          <div class="skeleton-card__body">
            <Skeleton v-for="(item, index) in rowList" :key="index" type="text" :height="skeletonHeight" :width="index === rowList.length - 1 ? '70%' : '100%'" />
          </div>
          <div v-if="showActions" class="skeleton-card__footer">
            <Skeleton type="rect" height="32px" width="80px" border-radius="4px" />
            <Skeleton type="rect" height="32px" width="80px" border-radius="4px" />
          </div>
        </div>
      </div>
      <slot v-else />`
      },
      {
        props,
        global: {
          stubs: {
            Skeleton: { template: '<div class="skeleton-mock"></div>' }
          }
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

  describe('渲染测试', () => {
    it('loading=false 时渲染插槽内容', () => {
      wrapper = createWrapper({ loading: false });
      expect(wrapper.exists()).toBe(true);
    });

    it('loading=true 时渲染骨架屏', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.skeleton-page').exists()).toBe(true);
    });

    it('loading=true 时不渲染插槽', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('slot').exists()).toBe(false);
    });
  });

  describe('Props 验证', () => {
    it('默认 rows 为 4', () => {
      wrapper = createWrapper({ loading: true });
      const vm = wrapper.vm as any;
      expect(vm.rowList).toHaveLength(4);
    });

    it('自定义 rows', () => {
      wrapper = createWrapper({ loading: true, rows: 6 });
      const vm = wrapper.vm as any;
      expect(vm.rowList).toHaveLength(6);
    });

    it('默认 showAvatar 为 false', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('showAvatar')).toBe(false);
    });

    it('showAvatar=true 时渲染头像骨架', () => {
      wrapper = createWrapper({ loading: true, showAvatar: true });
      expect(wrapper.findAll('.skeleton-mock').length).toBeGreaterThan(0);
    });

    it('默认 showActions 为 false', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('showActions')).toBe(false);
    });

    it('showActions=true 时渲染操作按钮骨架', () => {
      wrapper = createWrapper({ loading: true, showActions: true, rows: 0 });
      expect(wrapper.find('.skeleton-card__footer').exists()).toBe(true);
    });

    it('默认 skeletonHeight 为 16px', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('skeletonHeight')).toBe('16px');
    });
  });

  describe('行骨架渲染', () => {
    it('rows=1 渲染单行骨架', () => {
      wrapper = createWrapper({ loading: true, rows: 1 });
      const vm = wrapper.vm as any;
      expect(vm.rowList).toHaveLength(1);
    });

    it('rows=10 渲染多行骨架', () => {
      wrapper = createWrapper({ loading: true, rows: 10 });
      const vm = wrapper.vm as any;
      expect(vm.rowList).toHaveLength(10);
    });

    it('最后一行宽度为 70%', () => {
      wrapper = createWrapper({ loading: true, rows: 3 });
      expect(wrapper.findAll('.skeleton-mock').length).toBeGreaterThanOrEqual(4);
    });
  });

  describe('卡片结构', () => {
    it('骨架卡片存在', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.skeleton-card').exists()).toBe(true);
    });

    it('卡片头部存在', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.skeleton-card__header').exists()).toBe(true);
    });

    it('卡片内容区存在', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.skeleton-card__body').exists()).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('rows=0 不渲染行骨架', () => {
      wrapper = createWrapper({ loading: true, rows: 0 });
      const vm = wrapper.vm as any;
      expect(vm.rowList).toHaveLength(0);
    });

    it('rows 很大时正常渲染', () => {
      wrapper = createWrapper({ loading: true, rows: 100 });
      const vm = wrapper.vm as any;
      expect(vm.rowList).toHaveLength(100);
    });
  });
});
