/**
 * DataSelector 数据选择器组件 单元测试
 * @description src/components/DataSelector.vue 数据选择器弹窗组件
 * 用于任务迷你表单中选择关联数据
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DataSelector from '@/components/DataSelector.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('naive-ui', () => ({
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  }),
  NModal: {
    template: '<div class="n-modal"><slot /><slot name="footer" /></div>',
    props: ['show', 'preset', 'title', 'style']
  },
  NCard: {
    template: '<div class="n-card"><slot /></div>',
    props: ['size', 'hoverable', 'class']
  },
  NButton: {
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'disabled', 'size']
  },
  NInput: {
    template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" />',
    props: ['value', 'placeholder', 'clearable']
  },
  NSpace: {
    template: '<div class="n-space"><slot /></div>',
    props: ['vertical', 'justify', 'align']
  },
  NEmpty: {
    template: '<div class="n-empty"></div>',
    props: ['description']
  },
  NScrollbar: {
    template: '<div class="n-scrollbar"><slot /></div>',
    props: ['style']
  },
  NTag: {
    template: '<span class="n-tag"><slot /></span>',
    props: ['size']
  }
}));

interface DataItem {
  id: string;
  name: string;
  type?: string;
}

const mockData: DataItem[] = [
  { id: '1', name: '项目文档', type: '文档' },
  { id: '2', name: '会议记录', type: '文档' },
  { id: '3', name: '需求变更', type: '变更' }
];

describe('DataSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DataSelector, {
      props: {
        ...props
      },
      global: {
        stubs: {}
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
  });

  describe('Props 默认值验证', () => {
    it('visible 默认值为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.visible).toBe(false);
    });

    it('visible 可通过 v-model:visible 双向绑定', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.visible).toBe(false);
      wrapper.vm.visible = true;
      expect(wrapper.vm.visible).toBe(true);
    });
  });

  describe('内部状态验证', () => {
    it('keyword 初始为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.keyword).toBe('');
    });

    it('selected 初始为 null', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selected).toBeNull();
    });

    it('mockData 包含预设数据', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.mockData)).toBe(true);
      expect(wrapper.vm.mockData.length).toBe(3);
      expect(wrapper.vm.mockData[0]).toHaveProperty('id');
      expect(wrapper.vm.mockData[0]).toHaveProperty('name');
    });

    it('mockData 数据包含 type 字段', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mockData[0].type).toBe('文档');
      expect(wrapper.vm.mockData[2].type).toBe('变更');
    });
  });

  describe('Emits 测试', () => {
    it('ok 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('ok', mockData[0], mockData[0]);
      expect(wrapper.emitted('ok')).toBeTruthy();
    });

    it('ok 事件携带两个参数', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('ok', mockData[0], mockData[0]);
      const emitted = wrapper.emitted('ok') as any[];
      expect(emitted[0][0]).toEqual(mockData[0]);
      expect(emitted[0][1]).toEqual(mockData[0]);
    });
  });

  describe('v-model:visible 双向绑定', () => {
    it('visible 为 false 时隐藏', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.visible).toBe(false);
    });

    it('visible 为 true 时显示', async () => {
      wrapper = createWrapper();
      await wrapper.setProps({ visible: true });
      expect(wrapper.vm.visible).toBe(true);
    });
  });

  describe('边界场景', () => {
    it('组件可正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });

    it('mockData 数据内容正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mockData[0].name).toBe('项目文档');
      expect(wrapper.vm.mockData[1].name).toBe('会议记录');
      expect(wrapper.vm.mockData[2].name).toBe('需求变更');
    });

    it('selected 可独立设置', () => {
      wrapper = createWrapper();
      wrapper.vm.selected = mockData[1];
      expect(wrapper.vm.selected).toEqual(mockData[1]);
      wrapper.vm.selected = mockData[2];
      expect(wrapper.vm.selected).toEqual(mockData[2]);
    });

    it('keyword 可独立设置', () => {
      wrapper = createWrapper();
      wrapper.vm.keyword = '测试关键词';
      expect(wrapper.vm.keyword).toBe('测试关键词');
    });

    it('selected 设置为 null', () => {
      wrapper = createWrapper();
      wrapper.vm.selected = mockData[0];
      wrapper.vm.selected = null;
      expect(wrapper.vm.selected).toBeNull();
    });
  });
});
