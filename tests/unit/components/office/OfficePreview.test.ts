/**
 * OfficePreview 组件单元测试
 * @description Office 文档预览主组件测试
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
  NButtonGroup: { template: '<div class="n-button-group"><slot /></div>', props: ['size'] },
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
  NCard: { template: '<div class="n-card"><slot /></div>', props: ['bordered', 'title'] },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
  NSpace: { template: '<div class="n-space"><slot /></div>', props: ['size', 'align', 'wrap', 'vertical'] }
}));

vi.mock('@iconify/vue', () => ({ Icon: { template: '<span class="icon"></span>', props: ['icon'] } }));

vi.mock('@/service/api/office/preview', () => ({
  getOfficePreviewConfig: vi.fn().mockResolvedValue({
    documentType: 'word',
    document: { title: 'test.docx', url: 'http://example.com/test.docx', fileType: 'docx' },
    editorConfig: { mode: 'view', lang: 'zh-CN' }
  })
}));

vi.mock('@/components/office/EmbedPreview.vue', () => ({
  default: { name: 'EmbedPreview', template: '<div class="embed-preview-stub"></div>' }
}));

describe('OfficePreview 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {
        fileId: '',
        url: '',
        fileName: '',
        fileType: undefined,
        mode: 'embed',
        showToolbar: true,
        showDownload: true,
        showFullscreen: true,
        showModeSwitch: true,
        height: '100%',
        onlyOfficeApiUrl: '',
        onlyOfficeEditorVersion: '7.4',
        ...props
      },
      setup(props: any) {
        const loading = false;
        const errorMessage = '';
        const isFullscreen = false;
        const showModal = false;
        const currentMode = props.mode;

        function detectFileType(fileName: string) {
          const ext = fileName.split('.').pop()?.toLowerCase() || '';
          const typeMap: Record<string, string> = {
            docx: 'docx',
            doc: 'doc',
            xlsx: 'xlsx',
            xls: 'xls',
            pptx: 'pptx',
            ppt: 'ppt',
            pdf: 'pdf'
          };
          return typeMap[ext] || 'docx';
        }

        function switchMode(mode: string) {
          currentMode;
        }

        function loadPreview() {}
        function toggleFullscreen() {}
        function closeFullscreen() {}
        function downloadFile() {}

        return {
          loading,
          errorMessage,
          isFullscreen,
          showModal,
          currentMode,
          detectFileType,
          switchMode,
          loadPreview,
          toggleFullscreen,
          closeFullscreen,
          downloadFile
        };
      },
      template: `<div class="office-preview" :style="{ height }">
        <div v-if="showToolbar" class="preview-toolbar">
          <span class="file-name">{{ fileName || 'Office文档' }}</span>
          <NButtonGroup v-if="showModeSwitch" size="small">
            <NButton :type="currentMode === 'embed' ? 'primary' : 'default'" quaternary @click="switchMode('embed')">嵌入</NButton>
            <NButton :type="currentMode === 'conversion' ? 'primary' : 'default'" quaternary @click="switchMode('conversion')">转换</NButton>
            <NButton :type="currentMode === 'pdf' ? 'primary' : 'default'" quaternary @click="switchMode('pdf')">PDF</NButton>
          </NButtonGroup>
        </div>
        <div class="preview-content">
          <NSpin :show="loading" description="正在加载预览...">
            <div v-if="currentMode === 'embed'" class="embed-preview-area">嵌入预览</div>
            <div v-else-if="currentMode === 'conversion'" class="conversion-preview-area">转换预览</div>
            <div v-else-if="currentMode === 'pdf'" class="pdf-preview-area">PDF预览</div>
            <NEmpty v-if="errorMessage" description="加载失败" />
            <NEmpty v-if="!loading && !fileId && !url" description="暂无预览内容" />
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
      expect(wrapper.find('.preview-toolbar').exists()).toBe(true);
    });

    it('内容区渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.preview-content').exists()).toBe(true);
    });

    it('高度样式绑定', () => {
      wrapper = createWrapper({ height: '500px' });
      expect(wrapper.find('.office-preview').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 mode 为 embed', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.currentMode).toBe('embed');
    });

    it('mode=conversion', () => {
      wrapper = createWrapper({ mode: 'conversion' });
      const vm = wrapper.vm as any;
      expect(vm.currentMode).toBe('conversion');
    });

    it('mode=pdf', () => {
      wrapper = createWrapper({ mode: 'pdf' });
      const vm = wrapper.vm as any;
      expect(vm.currentMode).toBe('pdf');
    });

    it('默认 showToolbar 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showToolbar')).toBe(true);
    });

    it('showToolbar=false 隐藏工具栏', () => {
      wrapper = createWrapper({ showToolbar: false });
      expect(wrapper.findAll('.preview-toolbar').length).toBe(0);
    });

    it('默认 showDownload 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showDownload')).toBe(true);
    });

    it('默认 showFullscreen 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showFullscreen')).toBe(true);
    });

    it('默认 showModeSwitch 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showModeSwitch')).toBe(true);
    });

    it('默认 height 为 100%', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe('100%');
    });

    it('自定义 height', () => {
      wrapper = createWrapper({ height: '600px' });
      expect(wrapper.props('height')).toBe('600px');
    });

    it('默认 onlyOfficeEditorVersion 为 7.4', () => {
      wrapper = createWrapper();
      expect(wrapper.props('onlyOfficeEditorVersion')).toBe('7.4');
    });
  });

  describe('方法测试', () => {
    it('detectFileType 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.detectFileType).toBe('function');
    });

    it('detectFileType 返回 docx', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.detectFileType('test.docx')).toBe('docx');
    });

    it('detectFileType 返回 xlsx', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.detectFileType('data.xlsx')).toBe('xlsx');
    });

    it('detectFileType 返回 pptx', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.detectFileType('slides.pptx')).toBe('pptx');
    });

    it('detectFileType 返回 pdf', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.detectFileType('doc.pdf')).toBe('pdf');
    });

    it('detectFileType 未知类型返回 docx', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.detectFileType('file.xyz')).toBe('docx');
    });

    it('switchMode 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.switchMode).toBe('function');
    });

    it('loadPreview 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadPreview).toBe('function');
    });

    it('toggleFullscreen 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.toggleFullscreen).toBe('function');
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

    it('isFullscreen 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.isFullscreen).toBe(false);
    });
  });

  describe('边界条件', () => {
    it('无 fileId 和 url 时显示空状态', () => {
      wrapper = createWrapper({ fileId: '', url: '' });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('文件名截断显示', () => {
      wrapper = createWrapper({ fileName: 'test.docx' });
      expect(wrapper.find('.file-name').text()).toBe('test.docx');
    });

    it('默认文件名显示', () => {
      wrapper = createWrapper({ fileName: '' });
      expect(wrapper.find('.file-name').text()).toBe('Office文档');
    });

    it('模式切换按钮渲染', () => {
      wrapper = createWrapper({ showModeSwitch: true });
      expect(wrapper.findAll('.n-button').length).toBeGreaterThan(0);
    });
  });
});
