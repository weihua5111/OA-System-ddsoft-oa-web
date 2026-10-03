/**
 * ProcessTimeline 组件单元测试
 * @description 流程时间线组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProcessTimeline from '@/components/workflow/ProcessTimeline.vue';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessTimeline: vi.fn(() => Promise.resolve([]))
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('ProcessTimeline 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockTimelineData = [
    {
      id: '1',
      type: 'start',
      operatorName: '张三',
      operatorAvatar: '',
      stepName: '开始',
      operateTime: '2024-01-01 10:00:00',
      status: 'completed',
      result: 'pass'
    },
    {
      id: '2',
      type: 'approve',
      operatorName: '李四',
      stepName: '审批',
      operateTime: '2024-01-02 10:00:00',
      status: 'current',
      result: 'pass',
      opinion: '同意'
    }
  ];

  const createWrapper = (props = {}) => {
    return mount(ProcessTimeline, {
      props: {
        data: [],
        instId: '',
        showAvatar: true,
        showAttachments: true,
        showStamps: true,
        loading: false,
        maxCount: 0,
        ...props
      },
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>', props: ['size'] },
          'n-avatar': { template: '<span class="n-avatar"></span>', props: ['src', 'size', 'round'] },
          'n-tag': { template: '<div class="n-tag"></div>', props: ['size', 'type', 'color'] },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['align', 'size'] },
          'n-image': { template: '<img class="n-image" />', props: ['src', 'width', 'height'] },
          'n-image-group': { template: '<div class="n-image-group"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['size', 'type', 'quaternary'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' }
        },
        mocks: {
          useMessage: () => ({
            success: vi.fn(),
            error: vi.fn(),
            warning: vi.fn(),
            info: vi.fn()
          })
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
      expect(wrapper.find('.process-timeline').exists()).toBe(true);
    });

    it('有时间线数据时渲染', () => {
      wrapper = createWrapper({ data: mockTimelineData });
      expect(wrapper.find('.timeline').exists()).toBe(true);
    });

    it('无数据时显示空状态', () => {
      wrapper = createWrapper({ data: [] });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('data')).toEqual([]);
      expect(wrapper.props('instId')).toBe('');
      expect(wrapper.props('showAvatar')).toBe(true);
      expect(wrapper.props('showAttachments')).toBe(true);
      expect(wrapper.props('showStamps')).toBe(true);
      expect(wrapper.props('loading')).toBe(false);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        data: mockTimelineData,
        instId: 'inst123',
        showAvatar: false,
        loading: true
      });
      expect(wrapper.props('instId')).toBe('inst123');
      expect(wrapper.props('showAvatar')).toBe(false);
      expect(wrapper.props('loading')).toBe(true);
    });
  });

  describe('事件触发', () => {
    it('itemClick 事件', async () => {
      wrapper = createWrapper({ data: mockTimelineData });
      const vm = wrapper.vm as any;
      vm.emit('itemClick', mockTimelineData[0]);
      expect(wrapper.emitted('itemClick')).toBeTruthy();
    });

    it('loadMore 事件', async () => {
      wrapper = createWrapper({ data: mockTimelineData, maxCount: 1 });
      const vm = wrapper.vm as any;
      vm.emit('loadMore');
      expect(wrapper.emitted('loadMore')).toBeTruthy();
    });

    it('refresh 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('refresh');
      expect(wrapper.emitted('refresh')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('空数据处理', () => {
      wrapper = createWrapper({ data: [] });
      const vm = wrapper.vm as any;
      expect(vm.mergedData).toEqual([]);
    });

    it('maxCount 限制', () => {
      wrapper = createWrapper({ data: mockTimelineData, maxCount: 1 });
      const vm = wrapper.vm as any;
      expect(vm.mergedData.length).toBe(1);
    });
  });

  describe('条件渲染', () => {
    it('加载状态', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });

    it('加载更多按钮显示', () => {
      wrapper = createWrapper({ data: mockTimelineData, maxCount: 1 });
      expect(wrapper.find('.load-more').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('loadTimeline 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadTimeline).toBe('function');
    });

    it('refresh 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.refresh).toBe('function');
    });

    it('loadMore 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadMore).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('时间线项点击', () => {
      wrapper = createWrapper({ data: mockTimelineData });
      const vm = wrapper.vm as any;
      const item = mockTimelineData[0];
      vm.handleItemClick(item);
      expect(vm.item).toEqual(item);
    });
  });
});
