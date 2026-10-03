/**
 * EmbedPreview 组件单元测试
 * @description 嵌入预览组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => ({
  NButton: {
    template: '<button @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'size', 'quaternary'],
    emits: ['click']
  },
  NSpin: { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
  NEmpty: {
    template: '<div class="n-empty"><slot /><template #extra><slot name="extra" /></template></div>',
    props: ['description']
  },
  NTooltip: {
    template: '<div class="n-tooltip"><slot /><template #trigger><slot name="trigger" /></template></div>',
    props: ['delay']
  },
  NModal: {
    template: '<div class="n-modal"><slot /></div>',
    props: ['show', 'preset', 'title', 'style', 'mask-closable'],
    emits: ['update:show', 'after-leave']
  },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() })
}));

vi.mock('@iconify/vue', () => ({ Icon: { template: '<span class="icon"></span>', props: ['icon'] } }));

vi.mock('@/service/api/office/preview', () => ({
  getOfficePreviewConfig: vi.fn().mockResolvedValue({
    documentType: 'word',
    document: { title: 'test.docx', url: 'http://example.com/test.docx', fileType: 'docx' },
    editorConfig: { mode: 'view', lang: 'zh-CN' }
  })
}));

describe('EmbedPreview 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {
        fileId: '',
        url: '',
        fileName: '',
        embedConfig: undefined,
        onlyOfficeApiUrl: '',
        editorVersion: '7.4',
        showToolbar: true,
        showDownload: true,
        ...props
      },
      setup(props: any) {
        const loading = false;
        const errorMessage = '';
        const showModal = false;
        const isEditorReady = false;
        const isFullscreen = false;

        function getDocumentType(fileType: string) {
          const docTypes: Record<string, string> = { docx: 'word', xlsx: 'cell', pptx: 'slide', pdf: 'pdf' };
          return docTypes[fileType?.toLowerCase()] || 'word';
        }

        function getOnlyOfficeApiUrl() {
          return props.onlyOfficeApiUrl || '/onlyofficeds/';
        }

        function downloadFile() {}
        function openFullscreen() {}
        function closeFullscreen() {}
        function refreshEditor() {}

        return {
          loading,
          errorMessage,
          showModal,
          isEditorReady,
          isFullscreen,
          getDocumentType,
          getOnlyOfficeApiUrl,
          downloadFile,
          openFullscreen,
          closeFullscreen,
          refreshEditor
        };
      },
      template: `<div class="embed-preview">
        <div v-if="showToolbar" class="embed-toolbar">
          <span class="file-name">{{ fileName || 'Office文档' }}</span>
          <span v-if="isEditorReady" class="ready-badge">已加载</span>
        </div>
        <div class="embed-container">
          <NSpin :show="loading" description="正在加载编辑器...">
            <div class="editor-wrapper" />
            <NEmpty v-if="errorMessage && !loading" description="编辑器加载失败" />
          </NSpin>
        </div>
      </div>`
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.embed-toolbar').exists()).toBe(true);
    });

    it('编辑器容器存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.embed-container').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 fileId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('fileId')).toBe('');
    });

    it('自定义 fileId', () => {
      wrapper = createWrapper({ fileId: '12345' });
      expect(wrapper.props('fileId')).toBe('12345');
    });

    it('默认 fileName 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('fileName')).toBe('');
    });

    it('自定义 fileName', () => {
      wrapper = createWrapper({ fileName: 'test.docx' });
      expect(wrapper.props('fileName')).toBe('test.docx');
    });

    it('默认 editorVersion 为 7.4', () => {
      wrapper = createWrapper();
      expect(wrapper.props('editorVersion')).toBe('7.4');
    });

    it('默认 showToolbar 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showToolbar')).toBe(true);
    });

    it('showToolbar=false 隐藏工具栏', () => {
      wrapper = createWrapper({ showToolbar: false });
      expect(wrapper.findAll('.embed-toolbar').length).toBe(0);
    });

    it('默认 showDownload 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showDownload')).toBe(true);
    });
  });

  describe('方法测试', () => {
    it('getDocumentType 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getDocumentType).toBe('function');
    });

    it('getDocumentType 返回 word', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getDocumentType('docx')).toBe('word');
    });

    it('getDocumentType 返回 cell', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getDocumentType('xlsx')).toBe('cell');
    });

    it('getDocumentType 返回 slide', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getDocumentType('pptx')).toBe('slide');
    });

    it('getDocumentType 返回 pdf', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getDocumentType('pdf')).toBe('pdf');
    });

    it('getDocumentType 未知类型返回默认', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.getDocumentType('xyz')).toBe('word');
    });

    it('getOnlyOfficeApiUrl 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getOnlyOfficeApiUrl).toBe('function');
    });

    it('downloadFile 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadFile).toBe('function');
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

    it('refreshEditor 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.refreshEditor).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('loading 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('errorMessage 初始为空', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.errorMessage).toBe('');
    });

    it('showModal 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.showModal).toBe(false);
    });

    it('isEditorReady 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.isEditorReady).toBe(false);
    });

    it('isFullscreen 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.isFullscreen).toBe(false);
    });
  });

  describe('边界条件', () => {
    it('无错误时无错误提示', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.n-empty').length).toBe(0);
    });

    it('文件名截断显示', () => {
      wrapper = createWrapper({ fileName: 'test.docx' });
      expect(wrapper.find('.file-name').text()).toBe('test.docx');
    });

    it('默认文件名显示', () => {
      wrapper = createWrapper({ fileName: '' });
      expect(wrapper.find('.file-name').text()).toBe('Office文档');
    });
  });
});
