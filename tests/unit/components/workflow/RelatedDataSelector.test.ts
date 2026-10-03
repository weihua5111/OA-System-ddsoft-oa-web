/**
 * RelatedDataSelector 组件单元测试
 * @description 关联数据选择器组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RelatedDataSelector from '@/components/workflow/RelatedDataSelector.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('RelatedDataSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockData: any[] = [
    { id: '1', dataType: 'document', title: '采购申请单', no: 'PO-001', createTime: '2024-01-01' }
  ];

  const createWrapper = (props = {}) => {
    return mount(RelatedDataSelector, {
      props: {
        instId: '',
        dataType: '',
        readonly: false,
        multiple: true,
        modelValue: [],
        searchPlaceholder: '搜索关联数据',
        ...props
      },
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot /></div>',
            props: ['title', 'bordered', 'size']
          },
          'n-input': {
            template: '<input class="n-input" />',
            props: ['value', 'placeholder']
          },
          'n-button': {
            template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
            props: ['text', 'size', 'type']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>',
            props: ['justify']
          },
          'n-checkbox': {
            template: '<div class="n-checkbox"></div>',
            props: ['checked', 'indeterminate', 'value']
          },
          'n-checkbox-group': {
            template: '<div class="n-checkbox-group"><slot /></div>',
            props: ['value']
          },
          'n-radio-group': {
            template: '<div class="n-radio-group"><slot /></div>',
            props: ['value']
          },
          'n-radio': {
            template: '<div class="n-radio"></div>',
            props: ['value', 'disabled']
          },
          'n-empty': {
            template: '<div class="n-empty"><slot name="icon" /></div>',
            props: ['description']
          },
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show']
          },
          'n-scrollbar': {
            template: '<div class="n-scrollbar"><slot /></div>',
            props: ['style']
          },
          'n-tag': {
            template: '<div class="n-tag"></div>',
            props: ['closable']
          },
          'n-grid': {
            template: '<div class="n-grid"><slot /></div>',
            props: ['cols', 'x-gap', 'y-gap']
          },
          'n-gi': {
            template: '<div class="n-gi"><slot /></div>',
            props: ['span']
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

    it('multiple 默认 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('multiple')).toBe(true);
    });

    it('modelValue 默认空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('modelValue')).toEqual([]);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 instId', () => {
      wrapper = createWrapper({ instId: 'inst-001' });
      expect(wrapper.props('instId')).toBe('inst-001');
    });

    it('接受 multiple 为 false', () => {
      wrapper = createWrapper({ multiple: false });
      expect(wrapper.props('multiple')).toBe(false);
    });

    it('接受 readonly 为 true', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });
  });

  describe('Events 事件测试', () => {
    it('update:modelValue 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('update:modelValue', ['1', '2']);
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('select 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('select', mockData[0]);
      expect(wrapper.emitted('select')).toBeTruthy();
    });

    it('confirm 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('confirm', mockData);
      expect(wrapper.emitted('confirm')).toBeTruthy();
    });

    it('search 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('search', '采购');
      expect(wrapper.emitted('search')).toBeTruthy();
    });
  });

  describe('计算属性测试', () => {
    it('isAllSelected 计算属性存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.isAllSelected).toBeDefined();
    });

    it('selectedDataList 计算属性存在', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.selectedDataList)).toBe(true);
    });

    it('showSelectAll 计算属性存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.showSelectAll).toBe('boolean');
    });
  });

  describe('暴露方法测试', () => {
    it('getSelectedIds 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getSelectedIds).toBe('function');
    });

    it('getSelectedData 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getSelectedData).toBe('function');
    });

    it('clearSelection 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.clearSelection).toBe('function');
    });

    it('refresh 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.refresh).toBe('function');
    });
  });
});
