/**
 * OpinionManager 组件单元测试
 * @description 快捷意见管理组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OpinionManager from '@/components/workflow/OpinionManager.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('OpinionManager 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockOpinions: any[] = [{ id: '1', content: '同意', type: 'pass', score: 5, isDefault: true }];

  const createWrapper = (props = {}) => {
    return mount(OpinionManager, {
      props: {
        instId: '',
        stepId: '',
        readonly: false,
        opinions: [],
        modelValue: '',
        ...props
      },
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot /><slot name="header-extra" /></div>',
            props: ['title', 'bordered', 'size']
          },
          'n-button': {
            template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
            props: ['size', 'quaternary', 'type', 'text']
          },
          'n-input': {
            template: '<input class="n-input" />',
            props: ['value', 'type', 'placeholder']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>',
            props: ['size', 'vertical']
          },
          'n-scrollbar': {
            template: '<div class="n-scrollbar"><slot /></div>',
            props: ['style']
          },
          'n-empty': {
            template: '<div class="n-empty"></div>',
            props: ['description']
          },
          'n-radio': {
            template: '<div class="n-radio"></div>',
            props: ['checked', 'disabled']
          },
          'n-tag': {
            template: '<div class="n-tag"></div>',
            props: ['type', 'size']
          },
          'n-popconfirm': {
            template: '<div class="n-popconfirm"><slot name="trigger" /></div>'
          },
          'n-modal': {
            template: '<div class="n-modal"></div>',
            props: ['show', 'preset', 'title']
          },
          'n-form': {
            template: '<div class="n-form"></div>',
            props: ['model', 'labelPlacement']
          },
          'n-form-item': {
            template: '<div class="n-form-item"></div>',
            props: ['label', 'path']
          },
          'n-radio-group': {
            template: '<div class="n-radio-group"></div>',
            props: ['value']
          },
          'n-rate': {
            template: '<div class="n-rate"></div>',
            props: ['value', 'count']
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

    it('渲染 NCard', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('instId 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('instId')).toBe('');
    });

    it('readonly 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('readonly')).toBe(false);
    });

    it('modelValue 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('modelValue')).toBe('');
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 instId', () => {
      wrapper = createWrapper({ instId: 'inst-001' });
      expect(wrapper.props('instId')).toBe('inst-001');
    });

    it('接受 opinions', () => {
      wrapper = createWrapper({ opinions: mockOpinions });
      expect(wrapper.props('opinions')).toEqual(mockOpinions);
    });

    it('接受 readonly 为 true', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });
  });

  describe('Events 事件测试', () => {
    it('update:modelValue 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('update:modelValue', '同意');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('select 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('select', mockOpinions[0]);
      expect(wrapper.emitted('select')).toBeTruthy();
    });

    it('save 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('save', mockOpinions);
      expect(wrapper.emitted('save')).toBeTruthy();
    });

    it('score 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('score', mockOpinions[0], 5);
      expect(wrapper.emitted('score')).toBeTruthy();
    });
  });

  describe('计算属性测试', () => {
    it('mergedOpinionList 计算属性存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mergedOpinionList).toBeDefined();
    });

    it('showAddButton 计算属性存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.showAddButton).toBeDefined();
    });

    it('showAddButton 在非只读时为 true', () => {
      wrapper = createWrapper({ readonly: false });
      expect(wrapper.vm.showAddButton).toBe(true);
    });
  });

  describe('暴露方法测试', () => {
    it('getOpinions 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getOpinions).toBe('function');
    });

    it('setOpinions 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.setOpinions).toBe('function');
    });

    it('resetToDefault 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.resetToDefault).toBe('function');
    });
  });
});
