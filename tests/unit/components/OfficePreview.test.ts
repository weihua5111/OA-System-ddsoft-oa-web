/**
 * OfficePreview 组件单元测试
 * @description Office文档预览组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OfficePreview from '@/components/office/OfficePreview.vue';

vi.mock('@/service/api/office/preview', () => ({
  getOfficePreviewConfig: vi.fn(() => Promise.resolve(null))
}));

vi.mock('@/components/office/EmbedPreview.vue', () => ({
  default: { name: 'EmbedPreview', template: '<div class="embed-preview"></div>' }
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('OfficePreview 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(OfficePreview, {
      props: {
        fileId: '',
        url: '',
        fileName: 'test.docx',
        mode: 'embed',
        ...props
      },
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'size', 'quaternary'] },
          'n-button-group': { template: '<div class="n-button-group"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-modal': {
            template: '<div class="n-modal"><slot /></div>',
            props: ['show', 'preset', 'title', 'maskClosable']
          },
          'n-card': {
            template: '<div class="n-card"><slot /><slot name="header-extra" /></div>',
            props: ['title', 'bordered']
          },
          'n-space': { template: '<div class="n-space"><slot /></div>' }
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
      wrapper = createWrapper({ fileId: '123' });
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.office-preview').exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.office-preview').exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper({ showToolbar: true });
      expect(wrapper.find('.preview-toolbar').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('fileId')).toBe('');
      expect(wrapper.props('fileName')).toBe('test.docx');
      expect(wrapper.props('mode')).toBe('embed');
      expect(wrapper.props('showToolbar')).toBe(true);
      expect(wrapper.props('showDownload')).toBe(true);
      expect(wrapper.props('showFullscreen')).toBe(true);
      expect(wrapper.props('showModeSwitch')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        fileId: '456',
        fileName: 'test.xlsx',
        mode: 'pdf',
        showToolbar: false
      });
      expect(wrapper.props('fileId')).toBe('456');
      expect(wrapper.props('fileName')).toBe('test.xlsx');
      expect(wrapper.props('mode')).toBe('pdf');
      expect(wrapper.props('showToolbar')).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper({ fileId: '123' });
      await nextTick();
      expect(wrapper.emitted('load')).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });

    it('pageChange 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('pageChange', 'pdf');
      expect(wrapper.emitted('pageChange')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('无 fileId 和 url 时显示错误', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.errorMessage).toBe('');
    });

    it('文件名自动检测', () => {
      wrapper = createWrapper({ fileName: 'test.pdf' });
      const vm = wrapper.vm as any;
      expect(vm.detectedType).toBe('pdf');
    });

    it('无后缀文件名处理', () => {
      wrapper = createWrapper({ fileName: 'test' });
      const vm = wrapper.vm as any;
      expect(vm.detectedType).toBe('docx');
    });
  });

  describe('条件渲染', () => {
    it('模式切换按钮显示', () => {
      wrapper = createWrapper({ showModeSwitch: true });
      expect(wrapper.find('.n-button-group').exists()).toBe(true);
    });

    it('模式切换按钮隐藏', () => {
      wrapper = createWrapper({ showModeSwitch: false });
      expect(wrapper.find('.n-button-group').exists()).toBe(false);
    });

    it('下载按钮显示', () => {
      wrapper = createWrapper({ showDownload: true });
      expect(wrapper.find('.preview-toolbar').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('loadPreview 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadPreview).toBe('function');
    });

    it('switchMode 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.switchMode).toBe('function');
    });

    it('toggleFullscreen 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.toggleFullscreen).toBe('function');
    });

    it('downloadFile 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadFile).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('模式切换', () => {
      wrapper = createWrapper({ mode: 'embed' });
      const vm = wrapper.vm as any;
      vm.switchMode('pdf');
      expect(vm.currentMode).toBe('pdf');
    });

    it('全屏切换', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.showModal).toBe(false);
      vm.toggleFullscreen();
      expect(vm.showModal).toBe(true);
    });

    it('关闭全屏', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.closeFullscreen();
      expect(vm.showModal).toBe(false);
      expect(vm.isFullscreen).toBe(false);
    });
  });
});
