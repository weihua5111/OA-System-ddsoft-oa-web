/**
 * ProcessDiagram 组件单元测试
 * @description 流程图组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProcessDiagram from '@/components/workflow/ProcessDiagram.vue';

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('ProcessDiagram 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockSteps = [
    {
      id: '1',
      name: '开始',
      status: 'completed',
      assigneeName: '张三',
      startTime: '2024-01-01',
      endTime: '2024-01-02'
    },
    { id: '2', name: '审批', status: 'current', assigneeName: '李四', startTime: '2024-01-02' },
    { id: '3', name: '结束', status: 'pending', assigneeName: '' }
  ];

  const createWrapper = (props = {}) => {
    return mount(ProcessDiagram, {
      props: {
        steps: [],
        currentStepId: '',
        definitionId: '',
        showDetails: true,
        direction: 'horizontal',
        height: 200,
        loading: false,
        ...props
      },
      global: {
        stubs: {
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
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
      expect(wrapper.find('.process-diagram').exists()).toBe(true);
    });

    it('有步骤数据时渲染', () => {
      wrapper = createWrapper({ steps: mockSteps });
      expect(wrapper.find('.diagram-wrapper').exists()).toBe(true);
    });

    it('无数据时显示空状态', () => {
      wrapper = createWrapper({ steps: [] });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('steps')).toEqual([]);
      expect(wrapper.props('currentStepId')).toBe('');
      expect(wrapper.props('showDetails')).toBe(true);
      expect(wrapper.props('direction')).toBe('horizontal');
      expect(wrapper.props('height')).toBe(200);
      expect(wrapper.props('loading')).toBe(false);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        steps: mockSteps,
        currentStepId: '2',
        direction: 'vertical',
        height: 300,
        loading: true
      });
      expect(wrapper.props('steps')).toEqual(mockSteps);
      expect(wrapper.props('currentStepId')).toBe('2');
      expect(wrapper.props('direction')).toBe('vertical');
      expect(wrapper.props('height')).toBe(300);
    });
  });

  describe('事件触发', () => {
    it('nodeClick 事件', async () => {
      wrapper = createWrapper({ steps: mockSteps });
      const vm = wrapper.vm as any;
      vm.emit('nodeClick', mockSteps[0]);
      expect(wrapper.emitted('nodeClick')).toBeTruthy();
    });

    it('refresh 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('refresh');
      expect(wrapper.emitted('refresh')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('空步骤数据', () => {
      wrapper = createWrapper({ steps: [] });
      const vm = wrapper.vm as any;
      expect(vm.nodes).toEqual([]);
    });

    it('SVG 尺寸计算 - 空数据', () => {
      wrapper = createWrapper({ steps: [] });
      const vm = wrapper.vm as any;
      expect(vm.svgSize).toEqual({ width: 400, height: 200 });
    });

    it('SVG 尺寸计算 - 有数据', () => {
      wrapper = createWrapper({ steps: mockSteps });
      const vm = wrapper.vm as any;
      expect(vm.svgSize.width).toBeGreaterThan(400);
    });
  });

  describe('条件渲染', () => {
    it('加载状态', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });

    it('详情面板显示', () => {
      wrapper = createWrapper({ steps: mockSteps, showDetails: true });
      expect(wrapper.find('.details-panel').exists()).toBe(true);
    });

    it('详情面板隐藏', () => {
      wrapper = createWrapper({ steps: mockSteps, showDetails: false });
      expect(wrapper.find('.details-panel').exists()).toBe(false);
    });
  });

  describe('异步加载/请求', () => {
    it('refresh 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.refresh).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('节点点击', () => {
      wrapper = createWrapper({ steps: mockSteps });
      const vm = wrapper.vm as any;
      vm.handleNodeClick(mockSteps[0]);
    });
  });

  describe('工具函数', () => {
    it('格式化日期', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.formatDate('2024-01-01 10:00:00')).toBeTruthy();
      expect(vm.formatDate('')).toBe('-');
    });
  });
});
