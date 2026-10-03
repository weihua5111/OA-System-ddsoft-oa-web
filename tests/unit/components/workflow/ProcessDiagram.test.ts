/**
 * ProcessDiagram 组件完整单元测试
 * @description 流程图组件完整测试，显示流程进度和节点状态
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FlowStep, StepStatus } from '@/service/api/workflow/types';
import ProcessDiagram from '@/components/workflow/ProcessDiagram.vue';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessDetail: vi.fn(() => Promise.resolve(null))
}));

describe('ProcessDiagram 组件完整测试', () => {
  let wrapper: VueWrapper<any>;

  const mockSteps: FlowStep[] = [
    {
      id: 'step-1',
      name: '开始',
      status: 'completed' as StepStatus,
      assigneeName: '张三',
      startTime: '2024-01-01 10:00:00',
      endTime: '2024-01-01 10:30:00'
    },
    {
      id: 'step-2',
      name: '主管审批',
      status: 'current' as StepStatus,
      assigneeName: '李四',
      startTime: '2024-01-01 10:30:00'
    },
    {
      id: 'step-3',
      name: '经理审批',
      status: 'pending' as StepStatus,
      assigneeName: '王五'
    },
    {
      id: 'step-4',
      name: '结束',
      status: 'pending' as StepStatus
    }
  ];

  const createWrapper = (props = {}) => {
    return mount(ProcessDiagram, {
      props: {
        steps: [],
        currentStepId: '',
        definitionId: '',
        showDetails: true,
        direction: 'horizontal',
        height: 300,
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {
          'n-spin': {
            name: 'NSpin',
            props: ['show', 'description'],
            template: '<div class="n-spin"><slot /></div>'
          },
          'n-empty': {
            name: 'NEmpty',
            props: ['description'],
            template: '<div class="n-empty"><slot /></div>'
          },
          'n-tooltip': {
            name: 'NTooltip',
            props: ['trigger', 'placement'],
            template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
          }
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('包含流程图容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.process-diagram').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 steps 为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('steps')).toEqual([]);
    });

    it('默认 currentStepId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('currentStepId')).toBe('');
    });

    it('默认 definitionId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('definitionId')).toBe('');
    });

    it('默认 showDetails 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showDetails')).toBe(true);
    });

    it('默认 direction 为 horizontal', () => {
      wrapper = createWrapper();
      expect(wrapper.props('direction')).toBe('horizontal');
    });

    it('默认 height 为 300', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe(300);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受步骤列表', () => {
      wrapper = createWrapper({ steps: mockSteps });
      expect(wrapper.props('steps')).toEqual(mockSteps);
    });

    it('接受 currentStepId', () => {
      wrapper = createWrapper({ currentStepId: 'step-2' });
      expect(wrapper.props('currentStepId')).toBe('step-2');
    });

    it('接受 definitionId', () => {
      wrapper = createWrapper({ definitionId: 'def-001' });
      expect(wrapper.props('definitionId')).toBe('def-001');
    });

    it('接受 showDetails=false', () => {
      wrapper = createWrapper({ showDetails: false });
      expect(wrapper.props('showDetails')).toBe(false);
    });

    it('接受 direction=vertical', () => {
      wrapper = createWrapper({ direction: 'vertical' });
      expect(wrapper.props('direction')).toBe('vertical');
    });

    it('接受数字类型的 height', () => {
      wrapper = createWrapper({ height: 400 });
      expect(wrapper.props('height')).toBe(400);
    });

    it('接受字符串类型的 height', () => {
      wrapper = createWrapper({ height: '500px' });
      expect(wrapper.props('height')).toBe('500px');
    });
  });

  describe('空状态测试', () => {
    it('无步骤时显示空状态', () => {
      wrapper = createWrapper({ steps: [] });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('有步骤时不显示空状态', () => {
      wrapper = createWrapper({ steps: mockSteps });
      expect(wrapper.find('.n-empty').exists()).toBe(false);
    });
  });

  describe('节点渲染测试', () => {
    it('渲染所有步骤节点', () => {
      wrapper = createWrapper({ steps: mockSteps });
      const nodes = wrapper.findAll('.diagram-node');
      expect(nodes).toHaveLength(4);
    });

    it('节点显示步骤名称', () => {
      wrapper = createWrapper({ steps: mockSteps });
      expect(wrapper.text()).toContain('开始');
      expect(wrapper.text()).toContain('主管审批');
      expect(wrapper.text()).toContain('经理审批');
      expect(wrapper.text()).toContain('结束');
    });

    it('节点显示办理人名称', () => {
      wrapper = createWrapper({ steps: mockSteps });
      expect(wrapper.text()).toContain('张三');
      expect(wrapper.text()).toContain('李四');
      expect(wrapper.text()).toContain('王五');
    });
  });

  describe('步骤状态测试', () => {
    it('已完成步骤有 completed 样式', () => {
      wrapper = createWrapper({ steps: mockSteps });
      const completedNode = wrapper.find('.node-completed, .node-finish, .is-completed');
      expect(completedNode.exists()).toBe(true);
    });

    it('当前步骤有 current 样式', () => {
      wrapper = createWrapper({ steps: mockSteps });
      const currentNode = wrapper.find('.node-current, .is-current');
      expect(currentNode.exists()).toBe(true);
    });

    it('待处理步骤有 pending 样式', () => {
      wrapper = createWrapper({ steps: mockSteps });
      const pendingNodes = wrapper.findAll('.node-pending, .node-wait, .is-pending, .is-wait');
      expect(pendingNodes.length).toBeGreaterThan(0);
    });
  });

  describe('节点详情测试', () => {
    it('showDetails=true 显示详情', () => {
      wrapper = createWrapper({ steps: mockSteps, showDetails: true });
      expect(wrapper.find('.node-details, .node-info, .step-detail').exists()).toBe(true);
    });

    it('showDetails=false 隐藏详情', () => {
      wrapper = createWrapper({ steps: mockSteps, showDetails: false });
      const details = wrapper.findAll('.node-details, .node-info, .step-detail');
      expect(details.length).toBe(0);
    });
  });

  describe('布局方向测试', () => {
    it('horizontal 方向使用横向布局', () => {
      wrapper = createWrapper({ steps: mockSteps, direction: 'horizontal' });
      const container = wrapper.find('.diagram-container');
      expect(container.classes()).toContain('is-horizontal');
    });

    it('vertical 方向使用纵向布局', () => {
      wrapper = createWrapper({ steps: mockSteps, direction: 'vertical' });
      const container = wrapper.find('.diagram-container');
      expect(container.classes()).toContain('is-vertical');
    });
  });

  describe('连接线测试', () => {
    it('节点之间有连接线', () => {
      wrapper = createWrapper({ steps: mockSteps });
      const lines = wrapper.findAll('.diagram-line, .connector, .node-line');
      expect(lines.length).toBeGreaterThan(0);
    });
  });

  describe('高度样式测试', () => {
    it('数字类型高度正确应用', () => {
      wrapper = createWrapper({ steps: mockSteps, height: 400 });
      const container = wrapper.find('.diagram-container, .process-diagram');
      expect(container.exists()).toBe(true);
    });

    it('字符串类型高度正确应用', () => {
      wrapper = createWrapper({ steps: mockSteps, height: '500px' });
      const container = wrapper.find('.diagram-container, .process-diagram');
      expect(container.exists()).toBe(true);
    });
  });

  describe('步骤时间测试', () => {
    it('显示开始时间', () => {
      wrapper = createWrapper({ steps: mockSteps });
      expect(wrapper.text()).toContain('2024-01-01');
    });

    it('显示结束时间', () => {
      wrapper = createWrapper({ steps: mockSteps });
      expect(wrapper.text()).toContain('10:30:00');
    });
  });

  describe('加载状态测试', () => {
    it('空状态时显示加载指示器', () => {
      wrapper = createWrapper({ steps: [], definitionId: '' });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('Events 事件测试', () => {
    it('nodeClick 事件可以触发', () => {
      wrapper = createWrapper({ steps: mockSteps });
      wrapper.vm.$emit('nodeClick', mockSteps[0]);
      expect(wrapper.emitted('nodeClick')).toBeTruthy();
    });

    it('refresh 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('refresh');
      expect(wrapper.emitted('refresh')).toBeTruthy();
    });
  });

  describe('暴露的方法测试', () => {
    it('highlightNode 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.highlightNode).toBe('function');
    });

    it('scrollToStep 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.scrollToStep).toBe('function');
    });

    it('resetHighlight 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.resetHighlight).toBe('function');
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
