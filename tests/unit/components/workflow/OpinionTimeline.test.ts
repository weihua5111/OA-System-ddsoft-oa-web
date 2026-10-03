/**
 * OpinionTimeline 组件单元测试
 * @description 审批意见时间线组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OpinionTimeline from '@/components/workflow/OpinionTimeline.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('OpinionTimeline 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(OpinionTimeline, {
      props: {
        data: [],
        loading: false,
        ...props
      },
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot /></div>',
            props: ['title', 'bordered', 'size']
          },
          'n-timeline': {
            template: '<div class="n-timeline"><slot /></div>'
          },
          'n-timeline-item': {
            template: '<div class="n-timeline-item"></div>',
            props: ['type', 'title', 'content', 'time']
          },
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show']
          },
          'n-empty': {
            template: '<div class="n-empty"></div>',
            props: ['description']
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

    it('渲染 NCard', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('data 默认空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('data')).toEqual([]);
    });

    it('loading 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
    });

    it('接受自定义 data', () => {
      const mockData = [{ id: '1', content: '同意' }];
      wrapper = createWrapper({ data: mockData });
      expect(wrapper.props('data')).toEqual(mockData);
    });

    it('接受 loading 为 true', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });
  });
});
