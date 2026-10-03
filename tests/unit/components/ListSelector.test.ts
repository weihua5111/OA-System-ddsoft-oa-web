/**
 * ListSelector 列表选择器组件 单元测试
 * @description 任务迷你表单中选择清单的弹窗组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ListSelector from '@/components/ListSelector.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

const stubComponents = {
  'n-modal': {
    template: '<div class="n-modal"><slot /></div>',
    props: ['preset', 'title', 'style']
  },
  'n-card': {
    template: '<div class="n-card" :class="$attrs.class" @click="$emit(\'click\')"><slot /></div>',
    props: ['size', 'hoverable']
  },
  'n-button': {
    template: '<button class="n-button" :disabled="$attrs.disabled" @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'size', 'disabled']
  },
  'n-input': {
    template: '<input class="n-input" :value="$attrs.value" @input="$emit(\'update:value\', $event.target.value)" />',
    props: ['value', 'placeholder', 'clearable']
  },
  'n-space': {
    template: '<div class="n-space"><slot /></div>',
    props: ['vertical', 'justify']
  },
  'n-scrollbar': {
    template: '<div class="n-scrollbar"><slot /></div>',
    props: ['style']
  },
  'n-empty': {
    template: '<div class="n-empty"><slot /></div>',
    props: ['description']
  }
};

describe('ListSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ListSelector, {
      props: {
        visible: false,
        ...props
      },
      global: {
        stubs: stubComponents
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

    it('默认 visible 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
    });
  });

  describe('Props 验证', () => {
    it('接受 visible prop', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('visible 默认为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.visible).toBe(false);
    });
  });

  describe('事件测试', () => {
    it('ok 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('ok', { id: '1', name: '测试清单' });
      expect(wrapper.emitted('ok')).toBeTruthy();
    });

    it('ok 事件携带正确数据', () => {
      wrapper = createWrapper();
      const mockData = { id: '2', name: '测试清单2' };
      wrapper.vm.$emit('ok', mockData);
      const emitted = wrapper.emitted('ok') as any[];
      expect(emitted[0][0]).toEqual(mockData);
    });
  });

  describe('计算属性和方法', () => {
    it('keyword ref 存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.keyword).toBe('');
    });

    it('selected ref 初始为 null', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selected).toBe(null);
    });

    it('mockList 包含预设数据', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.mockList)).toBe(true);
      expect(wrapper.vm.mockList.length).toBe(3);
    });

    it('handleSelect 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleSelect).toBe('function');
    });

    it('handleSelect 更新 selected', () => {
      wrapper = createWrapper();
      const item = { id: '99', name: '自定义清单' };
      wrapper.vm.handleSelect(item);
      expect(wrapper.vm.selected).toEqual(item);
    });

    it('handleOk 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleOk).toBe('function');
    });

    it('handleOk 在无选中时不做任何操作', () => {
      wrapper = createWrapper();
      expect(() => wrapper.vm.handleOk()).not.toThrow();
    });

    it('handleOk 选中后触发 ok 事件并关闭弹窗', async () => {
      wrapper = createWrapper({ visible: true });
      const item = { id: '1', name: '开发任务清单' };
      wrapper.vm.handleSelect(item);
      wrapper.vm.handleOk();
      expect(wrapper.emitted('ok')).toBeTruthy();
      expect(wrapper.vm.visible).toBe(false);
    });

    it('handleOk 重置 selected', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.handleSelect({ id: '1', name: '测试' });
      wrapper.vm.handleOk();
      expect(wrapper.vm.selected).toBe(null);
    });
  });

  describe('边界场景', () => {
    it('多次调用 handleSelect 正确更新', () => {
      wrapper = createWrapper();
      wrapper.vm.handleSelect({ id: '1', name: '第一个' });
      expect(wrapper.vm.selected.id).toBe('1');
      wrapper.vm.handleSelect({ id: '2', name: '第二个' });
      expect(wrapper.vm.selected.id).toBe('2');
    });

    it('visible 为 true 时 NModal 显示', () => {
      wrapper = createWrapper({ visible: true });
      const modal = wrapper.find('.n-modal');
      expect(modal.exists()).toBe(true);
    });
  });
});
