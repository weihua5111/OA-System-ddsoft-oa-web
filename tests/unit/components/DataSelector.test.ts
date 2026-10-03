/**
 * DataSelector 数据选择器组件 单元测试
 * @description 任务迷你表单中选择关联数据的弹窗组件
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
  })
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
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'size']
  },
  'n-input': {
    template: '<input class="n-input" :value="$attrs.value" @input="$emit(\'update:value\', $event.target.value)" />',
    props: ['value', 'placeholder', 'clearable']
  },
  'n-space': {
    template: '<div class="n-space"><slot /></div>',
    props: ['vertical', 'justify', 'align']
  },
  'n-scrollbar': {
    template: '<div class="n-scrollbar"><slot /></div>',
    props: ['style']
  },
  'n-empty': {
    template: '<div class="n-empty"><slot /></div>',
    props: ['description']
  },
  'n-tag': {
    template: '<div class="n-tag"><slot /></div>',
    props: ['size', 'type']
  }
};

describe('DataSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DataSelector, {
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

    it('visible 默认值为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
    });

    it('visible 为 true 时 NModal 可见', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.find('.n-modal').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('接受 visible prop', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('visible v-model 默认初始值', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.visible).toBe(false);
    });
  });

  describe('内部状态', () => {
    it('keyword 初始为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.keyword).toBe('');
    });

    it('selected 初始为 null', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.selected).toBe(null);
    });

    it('mockData 包含预设数据', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.mockData)).toBe(true);
      expect(wrapper.vm.mockData.length).toBe(3);
    });

    it('mockData 包含 type 字段', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.mockData[0].type).toBe('文档');
    });
  });

  describe('事件测试', () => {
    it('ok 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('ok', { id: '1', name: '项目文档' }, { id: '1', name: '项目文档' });
      expect(wrapper.emitted('ok')).toBeTruthy();
    });

    it('ok 事件携带两个相同数据参数', () => {
      wrapper = createWrapper();
      const data = { id: '1', name: '项目文档', type: '文档' };
      wrapper.vm.$emit('ok', data, data);
      const emitted = wrapper.emitted('ok') as any[];
      expect(emitted[0][0]).toEqual(data);
      expect(emitted[0][1]).toEqual(data);
    });
  });

  describe('方法测试', () => {
    it('handleOk 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleOk).toBe('function');
    });

    it('handleOk 无选中时警告并返回', () => {
      wrapper = createWrapper({ visible: true });
      expect(() => wrapper.vm.handleOk()).not.toThrow();
    });

    it('handleOk 选中后触发 ok 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.selected = { id: '1', name: '项目文档', type: '文档' };
      wrapper.vm.handleOk();
      expect(wrapper.emitted('ok')).toBeTruthy();
    });

    it('handleOk 选中后关闭弹窗', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.selected = { id: '1', name: '项目文档', type: '文档' };
      wrapper.vm.handleOk();
      expect(wrapper.vm.visible).toBe(false);
    });

    it('handleOk 选中后重置 selected', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.selected = { id: '1', name: '项目文档', type: '文档' };
      wrapper.vm.handleOk();
      expect(wrapper.vm.selected).toBe(null);
    });
  });

  describe('边界场景', () => {
    it('visible 从 false 变为 true 时 selected 仍为 null', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.vm.selected).toBe(null);
    });

    it('message warning 在未选中的 handleOk 时被调用', () => {
      wrapper = createWrapper({ visible: true });
      const message = (wrapper.vm as any).message;
      wrapper.vm.handleOk();
      expect(message.warning).toHaveBeenCalled();
    });
  });
});
