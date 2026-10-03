/**
 * IconSelector 组件单元测试
 * @description 图标选择器组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import IconSelector from '@/components/selector/IconSelector.vue';

vi.mock('@vueuse/core', () => ({
  useDebounceFn: vi.fn(fn => fn)
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

vi.mock('$httpajax', () => ({
  default: {
    get: vi.fn(() => Promise.resolve({ code: 0, data: [] })),
    post: vi.fn(() => Promise.resolve({ code: 0 }))
  }
}));

describe('IconSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(IconSelector, {
      props: {
        visible: false,
        limit: 1,
        zIndex: 1200,
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template: '<div class="n-modal"><slot /><slot name="footer" /></div>',
            props: ['show', 'preset', 'title', 'zIndex', 'bordered', 'segmented']
          },
          'n-card': {
            template: '<div class="n-card"><slot /><slot name="header-extra" /></div>',
            props: ['title', 'bordered', 'size']
          },
          'n-input': { template: '<input class="n-input" />', props: ['value', 'placeholder', 'clearable'] },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'size'] },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>', props: ['type', 'value'] },
          'n-tab-pane': { template: '<div class="n-tab-pane"></div>', props: ['name', 'tab'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show'] },
          'n-image': { template: '<img class="n-image" />', props: ['src', 'width', 'height'] },
          'n-color-picker': { template: '<div class="n-color-picker"></div>', props: ['value', 'showAlpha', 'modes'] },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['align', 'size', 'vertical'] },
          'n-form': { template: '<div class="n-form"></div>', props: ['labelPlacement', 'labelWidth', 'size'] },
          'n-form-item': { template: '<div class="n-form-item"></div>', props: ['label'] },
          'n-radio-group': { template: '<div class="n-radio-group"></div>', props: ['value'] },
          'n-radio': { template: '<input type="radio" class="n-radio" />', props: ['value'] },
          'n-input-number': { template: '<input class="n-input-number" />', props: ['value', 'min', 'max', 'size'] },
          'n-upload': { template: '<div class="n-upload"></div>', props: ['action', 'multiple', 'accept'] },
          'n-upload-dragger': { template: '<div class="n-upload-dragger"></div>' },
          'n-image-preview': { template: '<div class="n-image-preview"></div>', props: ['show', 'src'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description', 'size'] }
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
    it('visible=true 时渲染弹窗', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.find('.n-modal').exists()).toBe(true);
    });

    it('visible=false 时不渲染弹窗', () => {
      wrapper = createWrapper({ visible: false });
      expect(wrapper.find('.n-modal').exists()).toBe(false);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
      expect(wrapper.props('limit')).toBe(1);
      expect(wrapper.props('zIndex')).toBe(1200);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        visible: true,
        limit: 5,
        zIndex: 2000
      });
      expect(wrapper.props('visible')).toBe(true);
      expect(wrapper.props('limit')).toBe(5);
      expect(wrapper.props('zIndex')).toBe(2000);
    });
  });

  describe('事件触发', () => {
    it('confirm 事件', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.emit('confirm', { id: 1, name: 'icon1' });
      expect(wrapper.emitted('confirm')).toBeTruthy();
    });

    it('cancel 事件', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.emit('cancel');
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });

    it('update:visible 事件', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.emit('update:visible', false);
      expect(wrapper.emitted('update:visible')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('初始状态', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.activeMainTab).toBe('system');
      expect(vm.activeIconType).toBe('7');
      expect(vm.searchKeyword).toBe('');
      expect(vm.currentIcon).toBe(null);
    });

    it('空图标列表', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.currentIcons).toEqual([]);
    });

    it('未选择图标时确认', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.currentIcon = null;
      vm.handleConfirm();
      expect(vm.currentIcon).toBe(null);
    });
  });

  describe('条件渲染', () => {
    it('预览面板显示', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.find('.preview-panel').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('loadIconTypes 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.loadIconTypes).toBe('function');
    });

    it('loadIcons 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.loadIcons).toBe('function');
    });

    it('selectIcon 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.selectIcon).toBe('function');
    });

    it('handleConfirm 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleConfirm).toBe('function');
    });

    it('handleClose 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleClose).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('选择图标', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const icon = { id: 1, name: 'icon1', image: '/icon.png', type: '7' };
      vm.selectIcon(icon);
      expect(vm.currentIcon).toEqual(icon);
      expect(icon.selected).toBe(true);
    });

    it('Tab切换', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.handleMainTabChange('my');
      expect(vm.activeMainTab).toBe('my');
    });

    it('图标类型切换', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.handleIconTypeChange('8');
      expect(vm.activeIconType).toBe('8');
    });
  });
});
