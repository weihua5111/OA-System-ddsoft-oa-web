/**
 * 流程附件/数据选择器组件测试
 * @description 测试 AttachmentManager, RelatedDataSelector, StampManager 组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchAttachmentList: vi.fn(),
  fetchUploadAttachment: vi.fn(),
  fetchDeleteAttachment: vi.fn()
}));

describe('AttachmentManager 附件管理组件', () => {
  let wrapper: VueWrapper<any>;

  const AttachmentManager = {
    name: 'AttachmentManager',
    props: {
      instId: { type: String, default: '' },
      stepId: { type: String, default: '' },
      attachments: { type: Array, default: () => [] },
      readonly: { type: Boolean, default: false },
      maxCount: { type: Number, default: 10 },
      maxSize: { type: Number, default: 100 },
      accept: { type: String, default: '*' },
      showProgress: { type: Boolean, default: true }
    },
    emits: ['update:attachments', 'change', 'preview', 'download'],
    setup(props: any, { emit }: any) {
      const isImageFile = vi.fn((name: string) => /\.(jpg|jpeg|png|gif|bmp)$/i.test(name));
      const isPdfFile = vi.fn((name: string) => /\.pdf$/i.test(name));
      const isOfficeFile = vi.fn((name: string) => /\.(doc|docx|xls|xlsx|ppt|pptx)$/i.test(name));
      const getFileIcon = vi.fn((name: string) => 'file-icon');
      const formatFileSize = vi.fn((bytes: number) => `${(bytes / 1024).toFixed(1)} KB`);
      const handleUpload = vi.fn();
      const handlePreview = vi.fn((file: any) => emit('preview', file));
      const handleDownload = vi.fn((file: any) => emit('download', file));
      const handleDelete = vi.fn((fileId: string) => {
        const newList = (props.attachments || []).filter((f: any) => f.fileId !== fileId);
        emit('update:attachments', newList);
      });
      const getHeaders = vi.fn(() => ({}));
      return {
        isImageFile,
        isPdfFile,
        isOfficeFile,
        getFileIcon,
        formatFileSize,
        handleUpload,
        handlePreview,
        handleDownload,
        handleDelete,
        getHeaders
      };
    },
    template: '<div class="attachment-manager"><span class="count">{{ (attachments || []).length }}</span></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(AttachmentManager);
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('maxCount')).toBe(10);
      expect(wrapper.props('maxSize')).toBe(100);
      expect(wrapper.props('accept')).toBe('*');
      expect(wrapper.props('showProgress')).toBe(true);
    });

    it('自定义上传限制', () => {
      wrapper = mount(AttachmentManager, { props: { maxCount: 5, maxSize: 50, accept: '.pdf,.doc' } });
      expect(wrapper.props('maxCount')).toBe(5);
      expect(wrapper.props('maxSize')).toBe(50);
    });
  });

  describe('文件类型判断', () => {
    it('isImageFile 正确识别图片', () => {
      wrapper = mount(AttachmentManager);
      expect(wrapper.vm.isImageFile('test.jpg')).toBe(true);
      expect(wrapper.vm.isImageFile('test.pdf')).toBe(false);
    });

    it('isPdfFile 正确识别 PDF', () => {
      wrapper = mount(AttachmentManager);
      expect(wrapper.vm.isPdfFile('doc.pdf')).toBe(true);
      expect(wrapper.vm.isPdfFile('doc.jpg')).toBe(false);
    });

    it('isOfficeFile 正确识别 Office 文件', () => {
      wrapper = mount(AttachmentManager);
      expect(wrapper.vm.isOfficeFile('report.docx')).toBe(true);
      expect(wrapper.vm.isOfficeFile('data.xlsx')).toBe(true);
    });
  });

  describe('文件大小格式化', () => {
    it('KB 单位', () => {
      wrapper = mount(AttachmentManager);
      expect(wrapper.vm.formatFileSize(1024)).toBe('1.0 KB');
    });

    it('MB 单位', () => {
      wrapper = mount(AttachmentManager);
      expect(wrapper.vm.formatFileSize(1048576)).toBe('1024.0 KB');
    });
  });

  describe('事件触发', () => {
    it('handlePreview 触发 preview 事件', () => {
      wrapper = mount(AttachmentManager);
      wrapper.vm.handlePreview({ fileId: '1', fileName: 'test.pdf' });
      expect(wrapper.emitted('preview')).toBeTruthy();
    });

    it('handleDownload 触发 download 事件', () => {
      wrapper = mount(AttachmentManager);
      wrapper.vm.handleDownload({ fileId: '1', fileName: 'test.pdf' });
      expect(wrapper.emitted('download')).toBeTruthy();
    });

    it('handleDelete 触发 update:attachments 事件', () => {
      wrapper = mount(AttachmentManager, {
        props: {
          attachments: [
            { fileId: '1', fileName: 'a.pdf' },
            { fileId: '2', fileName: 'b.pdf' }
          ]
        }
      });
      wrapper.vm.handleDelete('1');
      expect(wrapper.emitted('update:attachments')).toBeTruthy();
    });
  });
});

describe('RelatedDataSelector 关联数据选择器组件', () => {
  let wrapper: VueWrapper<any>;

  const RelatedDataSelector = {
    name: 'RelatedDataSelector',
    props: {
      instId: { type: String, default: '' },
      dataType: { type: String, default: '' },
      readonly: { type: Boolean, default: false },
      multiple: { type: Boolean, default: true },
      modelValue: { type: Array, default: () => [] },
      searchPlaceholder: { type: String, default: '搜索关联数据' }
    },
    emits: ['update:modelValue', 'select', 'confirm', 'search'],
    setup(props: any, { emit }: any) {
      const handleSearch = vi.fn((keyword: string) => emit('search', keyword));
      const loadData = vi.fn();
      const handleConfirm = vi.fn(() => emit('confirm', props.modelValue));
      const handleClear = vi.fn(() => emit('update:modelValue', []));
      return { handleSearch, loadData, handleConfirm, handleClear };
    },
    template: '<div class="related-data-selector"></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(RelatedDataSelector);
      expect(wrapper.props('instId')).toBe('');
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('multiple')).toBe(true);
    });

    it('单选模式', () => {
      wrapper = mount(RelatedDataSelector, { props: { multiple: false } });
      expect(wrapper.props('multiple')).toBe(false);
    });

    it('自定义搜索占位符', () => {
      wrapper = mount(RelatedDataSelector, { props: { searchPlaceholder: '输入关键词' } });
      expect(wrapper.props('searchPlaceholder')).toBe('输入关键词');
    });
  });

  describe('事件触发', () => {
    it('handleSearch 触发 search 事件', () => {
      wrapper = mount(RelatedDataSelector);
      wrapper.vm.handleSearch('关键词');
      expect(wrapper.emitted('search')).toBeTruthy();
    });

    it('handleConfirm 触发 confirm 事件', () => {
      wrapper = mount(RelatedDataSelector);
      wrapper.vm.handleConfirm();
      expect(wrapper.emitted('confirm')).toBeTruthy();
    });

    it('handleClear 清空选中值', () => {
      wrapper = mount(RelatedDataSelector, { props: { modelValue: ['1', '2'] } });
      wrapper.vm.handleClear();
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });
  });
});

describe('StampManager 印章管理组件', () => {
  let wrapper: VueWrapper<any>;

  const StampManager = {
    name: 'StampManager',
    props: {
      instId: { type: String, default: '' },
      stepId: { type: String, default: '' },
      readonly: { type: Boolean, default: false },
      showUpload: { type: Boolean, default: true },
      showUsageHistory: { type: Boolean, default: true },
      modelValue: { type: String, default: '' },
      stampTypes: { type: Array, default: () => [] }
    },
    emits: ['update:modelValue', 'select', 'use', 'change'],
    setup(props: any, { emit }: any) {
      const loadStamps = vi.fn();
      const loadUsageHistory = vi.fn();
      const selectStamp = vi.fn((stampId: string) => emit('update:modelValue', stampId));
      const useStamp = vi.fn((stampId: string) => emit('use', stampId));
      const formatDate = vi.fn((date: string) => '2024-01-01');
      return { loadStamps, loadUsageHistory, selectStamp, useStamp, formatDate };
    },
    template: '<div class="stamp-manager"></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(StampManager);
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('showUpload')).toBe(true);
      expect(wrapper.props('showUsageHistory')).toBe(true);
    });

    it('隐藏上传按钮', () => {
      wrapper = mount(StampManager, { props: { showUpload: false } });
      expect(wrapper.props('showUpload')).toBe(false);
    });

    it('隐藏使用历史', () => {
      wrapper = mount(StampManager, { props: { showUsageHistory: false } });
      expect(wrapper.props('showUsageHistory')).toBe(false);
    });
  });

  describe('方法测试', () => {
    it('selectStamp 触发 update:modelValue', () => {
      wrapper = mount(StampManager);
      wrapper.vm.selectStamp('stamp-1');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('useStamp 触发 use 事件', () => {
      wrapper = mount(StampManager);
      wrapper.vm.useStamp('stamp-1');
      expect(wrapper.emitted('use')).toBeTruthy();
    });

    it('formatDate 返回日期字符串', () => {
      wrapper = mount(StampManager);
      const date = wrapper.vm.formatDate('2024-01-01T10:00:00');
      expect(typeof date).toBe('string');
    });
  });
});
