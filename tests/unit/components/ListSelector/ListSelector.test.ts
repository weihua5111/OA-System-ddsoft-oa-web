/**
 * ListSelector 列表选择器组件 单元测试
 * @description src/components/ListSelector.vue 列表选择器弹窗组件
 * 用于任务迷你表单中选择清单
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ListSelector from '@/components/ListSelector.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('naive-ui', () => ({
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
  }
}));

interface ListItem {
  id: string;
  name: string;
}

const mockList: ListItem[] = [
  { id: '1', name: '开发任务清单' },
  { id: '2', name: '测试任务清单' },
  { id: '3', name: '设计任务清单' }
];

describe('ListSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ListSelector, {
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

    it('组件通过 v-model:visible 工作', () => {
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

    it('mockList 包含预设数据', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.mockList)).toBe(true);
      expect(wrapper.vm.mockList.length).toBe(3);
      expect(wrapper.vm.mockList[0]).toHaveProperty('id');
      expect(wrapper.vm.mockList[0]).toHaveProperty('name');
    });
  });

  describe('方法测试', () => {
    it('handleSelect 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSelect).toBe('function');
    });

    it('handleSelect 设置 selected', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSelect(mockList[0]);
      expect(wrapper.vm.selected).toEqual(mockList[0]);
    });

    it('handleSelect 可切换选中项', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSelect(mockList[0]);
      expect(wrapper.vm.selected.id).toBe('1');
      wrapper.vm.handleSelect(mockList[1]);
      expect(wrapper.vm.selected.id).toBe('2');
    });

    it('handleOk 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleOk).toBe('function');
    });

    it('handleOk 未选中时不发射事件', () => {
      wrapper = createWrapper();
      wrapper.vm.selected = null;
      wrapper.vm.handleOk();
      expect(wrapper.emitted('ok')).toBeFalsy();
    });

    it('handleOk 选中后发射 ok 事件并传递数据', () => {
      wrapper = createWrapper();
      wrapper.vm.visible = true;
      wrapper.vm.selected = mockList[0];
      wrapper.vm.handleOk();
      expect(wrapper.emitted('ok')).toBeTruthy();
      const emitted = wrapper.emitted('ok') as any[];
      expect(emitted[0][0]).toEqual(mockList[0]);
    });

    it('handleOk 选中后关闭弹窗', () => {
      wrapper = createWrapper();
      wrapper.vm.visible = true;
      wrapper.vm.selected = mockList[0];
      wrapper.vm.handleOk();
      expect(wrapper.vm.visible).toBe(false);
    });

    it('handleOk 选中后重置 selected 为 null', () => {
      wrapper = createWrapper();
      wrapper.vm.selected = mockList[0];
      wrapper.vm.handleOk();
      expect(wrapper.vm.selected).toBeNull();
    });
  });

  describe('Emits 测试', () => {
    it('ok 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('ok', mockList[0]);
      expect(wrapper.emitted('ok')).toBeTruthy();
    });

    it('ok 事件携带正确数据', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('ok', mockList[1]);
      const emitted = wrapper.emitted('ok') as any[];
      expect(emitted[0][0]).toEqual(mockList[1]);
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
    it('handleOk 多次调用不报错', () => {
      wrapper = createWrapper();
      wrapper.vm.selected = mockList[0];
      expect(() => wrapper.vm.handleOk()).not.toThrow();
      wrapper.vm.selected = mockList[1];
      expect(() => wrapper.vm.handleOk()).not.toThrow();
    });

    it('组件可正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });

    it('mockList 数据内容正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mockList[0].name).toBe('开发任务清单');
      expect(wrapper.vm.mockList[1].name).toBe('测试任务清单');
      expect(wrapper.vm.mockList[2].name).toBe('设计任务清单');
    });
  });
});
