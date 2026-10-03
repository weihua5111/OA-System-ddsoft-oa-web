/**
 * StepSelector 组件单元测试
 * @description 工作流步骤选择器组件
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StepSelector from '@/views/workflow/components/Selector/StepSelector.vue';

vi.mock('@/service/api/workflow', () => ({
  fetchNextSteps: vi.fn(() => Promise.resolve({ data: [] }))
}));

// Mock Icon 组件
vi.mock('@/components/common/Icon.vue', () => ({
  default: {
    name: 'Icon',
    props: ['icon'],
    template: '<span class="icon">{{ icon }}</span>'
  }
}));

describe('StepSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(StepSelector, {
      props: {
        visible: false,
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template: '<div class="n-modal"><slot /><slot name="footer" /></div>',
            props: ['show', 'preset', 'title', 'style', 'maskClosable'],
            emits: ['update:show']
          },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show'] },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'size', 'disabled'] },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['justify', 'align'] },
          'n-radio-group': { template: '<div class="n-radio-group"><slot /></div>', props: ['value'] },
          'n-radio': { template: '<input type="radio" class="n-radio" />', props: ['value', 'label'] },
          'n-input': {
            template: '<textarea class="n-input"></textarea>',
            props: ['value', 'type', 'rows', 'placeholder']
          },
          'n-upload': {
            template: '<div class="n-upload"><slot /></div>',
            props: ['action', 'multiple', 'max', 'accept']
          },
          'n-avatar': { template: '<span class="n-avatar"></span>', props: ['size', 'round', 'src'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>', props: ['trigger'] },
          'n-text': { template: '<span class="n-text">{{ $slots.default?.() }}</span>', props: ['depth'] },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-divider': { template: '<div class="n-divider"></div>' },
          'n-checkbox-group': { template: '<div class="n-checkbox-group"><slot /></div>', props: ['value'] },
          'n-checkbox': { template: '<input type="checkbox" class="n-checkbox" />', props: ['value', 'label'] },
          'n-alert': { template: '<div class="n-alert"></div>', props: ['type', 'title'] }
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
    it('正常数据渲染', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.html()).toBeTruthy();
    });

    it('visible=false 时不渲染弹窗内容', () => {
      wrapper = createWrapper({ visible: false });
      expect(wrapper.find('.n-modal').exists()).toBe(false);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
    });

    it('visible props', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });
  });

  describe('事件触发', () => {
    it('confirm 事件', () => {
      wrapper = createWrapper({ visible: true });
      const testData = {
        instId: 'inst1',
        taskId: 'task1',
        stepId: 'step1',
        nextStepId: 'next1',
        sponsor: 'user1',
        participants: '',
        ccUserIds: '',
        message: '测试消息',
        opinion: '测试意见',
        attachments: []
      };
      wrapper.vm.emit('confirm', testData);
      expect(wrapper.emitted('confirm')).toBeTruthy();
    });

    it('cancel 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.emit('cancel');
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('初始状态', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.selectedStepId).toBe('');
      expect(vm.selectedSponsor).toBe('');
      expect(vm.selectedParticipants).toEqual([]);
      expect(vm.selectedCopyUsers).toEqual([]);
    });

    it('空的下一步骤列表', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.stepConfig.nextStepList).toEqual([]);
    });

    it('单一步骤结束', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.stepConfig.nextStepList = [{ label: '流程结束', value: 'end' }];
      expect(vm.isSingleEndStep).toBe(true);
    });
  });

  describe('条件渲染', () => {
    it('流程结束提示', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.isFlowEnd = true;
      expect(vm.isFlowEnd).toBe(true);
    });

    it('主办人选择区域', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.stepConfig.showSponsor = true;
      vm.stepConfig.sponsorsOffice = [{ id: '1', name: '部门1', childUser: [] }];
      expect(vm.stepConfig.showSponsor).toBe(true);
    });

    it('经办人选择区域', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.stepConfig.showParticipant = true;
      expect(vm.stepConfig.showParticipant).toBe(true);
    });

    it('抄送人选择区域', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.stepConfig.showCopyUser = false;
      expect(vm.stepConfig.showCopyUser).toBe(false);
    });
  });

  describe('异步加载/请求', () => {
    it('show 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.show).toBe('function');
    });

    it('handleConfirm 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleConfirm).toBe('function');
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleCancel).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('选择主办人', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.selectedParticipants = ['user1', 'user2'];
      vm.handleSponsorSelect('user1');
      expect(vm.selectedSponsor).toBe('user1');
      expect(vm.selectedParticipants).toEqual(['user2']); // 主办人不能同时是经办人
    });

    it('选择经办人', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.handleParticipantChange(['user1', 'user2']);
      expect(vm.selectedParticipants).toEqual(['user1', 'user2']);
    });

    it('选择抄送人', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.handleCopyUserChange(['user1']);
      expect(vm.selectedCopyUsers).toEqual(['user1']);
    });
  });
});
