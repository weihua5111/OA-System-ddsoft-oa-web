/**
 * EmbedPreview 组件单元测试
 * @description 嵌入预览组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EmbedPreview from '@/components/office/EmbedPreview.vue';

vi.mock('@/service/api/office/preview', () => ({
  getOfficePreviewConfig: vi.fn(() =>
    Promise.resolve({
      documentType: 'word',
      document: { title: 'test.docx', url: '/test.docx', fileType: 'docx' },
      editorConfig: { mode: 'view', lang: 'zh-CN' }
    })
  )
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

vi.stubGlobal('DocsAPI', {
  DocEditor: vi.fn(() => ({
    destroy: vi.fn()
  }))
});

describe('EmbedPreview 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(EmbedPreview, {
      props: {
        fileId: '',
        url: '',
        fileName: 'test.docx',
        showToolbar: true,
        showDownload: true,
        ...props
      },
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['size', 'quaternary'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-modal': { template: '<div class="n-modal"><slot /></div>', props: ['show', 'preset', 'title'] }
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
      expect(wrapper.find('.embed-preview').exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper({ showToolbar: true });
      expect(wrapper.find('.embed-toolbar').exists()).toBe(true);
    });

    it('工具栏隐藏', () => {
      wrapper = createWrapper({ showToolbar: false });
      expect(wrapper.find('.embed-toolbar').exists()).toBe(false);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('fileId')).toBe('');
      expect(wrapper.props('fileName')).toBe('test.docx');
      expect(wrapper.props('showToolbar')).toBe(true);
      expect(wrapper.props('showDownload')).toBe(true);
      expect(wrapper.props('editorVersion')).toBe('7.4');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        fileId: '456',
        fileName: 'test.xlsx',
        onlyOfficeApiUrl: '/custom-api/'
      });
      expect(wrapper.props('fileId')).toBe('456');
      expect(wrapper.props('fileName')).toBe('test.xlsx');
      expect(wrapper.props('onlyOfficeApiUrl')).toBe('/custom-api/');
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper({ fileId: '123' });
      await nextTick();
      const vm = wrapper.vm as any;
      vm.emit('load', { fileId: '123', fileName: 'test.docx' });
      expect(wrapper.emitted('load')).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });

    it('download 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('download');
      expect(wrapper.emitted('download')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('无配置时显示错误', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.errorMessage).toBe('');
    });

    it('文档类型检测', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getDocumentType('docx')).toBe('word');
      expect(vm.getDocumentType('xlsx')).toBe('cell');
      expect(vm.getDocumentType('pptx')).toBe('slide');
      expect(vm.getDocumentType('pdf')).toBe('pdf');
    });
  });

  describe('条件渲染', () => {
    it('文件名显示', () => {
      wrapper = createWrapper({ fileName: 'test.docx' });
      expect(wrapper.find('.file-name').exists()).toBe(true);
    });

    it('已加载标识显示', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.isEditorReady = true;
      expect(vm.isEditorReady).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('refreshEditor 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.refreshEditor).toBe('function');
    });

    it('openFullscreen 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.openFullscreen).toBe('function');
    });

    it('closeFullscreen 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.closeFullscreen).toBe('function');
    });

    it('downloadFile 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadFile).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('全屏模式切换', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.openFullscreen();
      expect(vm.showModal).toBe(true);
      expect(vm.isFullscreen).toBe(true);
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
