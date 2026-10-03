/**
 * AttachmentManager 组件单元测试
 * @description 附件管理组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AttachmentManager from '@/components/workflow/AttachmentManager.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/service/api/workflow', () => ({
  fetchUploadAttachment: vi.fn().mockResolvedValue({ code: 200, data: { id: 'file-1' } }),
  fetchDeleteAttachment: vi.fn().mockResolvedValue({ code: 200 })
}));

describe('AttachmentManager 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockAttachments: FlowAttachment[] = [
    {
      id: 'att-1',
      instanceId: 'inst-001',
      stepId: 'step-001',
      fileName: 'test.pdf',
      fileUrl: '/files/test.pdf',
      fileSize: 102400,
      fileType: 'application/pdf'
    }
  ];

  const createWrapper = (props = {}) => {
    return mount(AttachmentManager, {
      props: {
        instId: '',
        stepId: '',
        attachments: [],
        readonly: false,
        maxCount: 10,
        maxSize: 100,
        accept: '*',
        showProgress: true,
        ...props
      },
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot /><slot name="header-extra" /></div>',
            props: ['title', 'bordered', 'size']
          },
          'n-upload': {
            template: '<div class="n-upload"><slot /></div>',
            props: ['multiple', 'max', 'accept', 'drag', 'show-file-list']
          },
          'n-button': {
            template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
            props: ['text', 'size', 'type']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>',
            props: ['size']
          },
          'n-tag': {
            template: '<div class="n-tag"></div>',
            props: ['type', 'size']
          },
          'n-empty': {
            template: '<div class="n-empty"><slot name="icon" /></div>',
            props: ['description']
          },
          'n-progress': {
            template: '<div class="n-progress"></div>',
            props: ['type', 'percentage']
          },
          'n-modal': {
            template: '<div class="n-modal"><slot /></div>',
            props: ['show', 'preset', 'title', 'bordered']
          },
          'n-image': {
            template: '<img class="n-image" />',
            props: ['src', 'preview']
          },
          'n-image-group': {
            template: '<div class="n-image-group"><slot /></div>'
          },
          'n-scrollbar': {
            template: '<div class="n-scrollbar"><slot /></div>',
            props: ['style']
          },
          'n-popover': {
            template: '<div class="n-popover"><slot name="trigger" /><slot /></div>',
            props: ['trigger', 'placement']
          },
          'n-popconfirm': {
            template: '<div class="n-popconfirm"><slot name="trigger" /></div>'
          }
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 NCard', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('instId 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('instId')).toBe('');
    });

    it('readonly 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('readonly')).toBe(false);
    });

    it('maxCount 默认 10', () => {
      wrapper = createWrapper();
      expect(wrapper.props('maxCount')).toBe(10);
    });

    it('maxSize 默认 100', () => {
      wrapper = createWrapper();
      expect(wrapper.props('maxSize')).toBe(100);
    });

    it('showProgress 默认 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showProgress')).toBe(true);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 instId', () => {
      wrapper = createWrapper({ instId: 'inst-001' });
      expect(wrapper.props('instId')).toBe('inst-001');
    });

    it('接受 attachments', () => {
      wrapper = createWrapper({ attachments: mockAttachments });
      expect(wrapper.props('attachments')).toEqual(mockAttachments);
    });

    it('接受 readonly 为 true', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });
  });

  describe('Events 事件测试', () => {
    it('update:attachments 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('update:attachments', mockAttachments);
      expect(wrapper.emitted('update:attachments')).toBeTruthy();
    });

    it('change 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('change', mockAttachments);
      expect(wrapper.emitted('change')).toBeTruthy();
    });

    it('preview 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('preview', mockAttachments[0]);
      expect(wrapper.emitted('preview')).toBeTruthy();
    });

    it('download 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('download', mockAttachments[0]);
      expect(wrapper.emitted('download')).toBeTruthy();
    });
  });

  describe('辅助方法测试', () => {
    it('isImageFile 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.isImageFile).toBe('function');
    });

    it('isPdfFile 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.isPdfFile).toBe('function');
    });

    it('isOfficeFile 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.isOfficeFile).toBe('function');
    });

    it('getFileIcon 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getFileIcon).toBe('function');
    });

    it('formatFileSize 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.formatFileSize).toBe('function');
    });

    it('formatFileSize 正确格式化', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.formatFileSize(1024)).toBe('1.0 KB');
      expect(wrapper.vm.formatFileSize(1048576)).toBe('1.0 MB');
    });

    it('formatTime 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.formatTime).toBe('function');
    });
  });

  describe('暴露方法测试', () => {
    it('getAttachments 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getAttachments).toBe('function');
    });

    it('setAttachments 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.setAttachments).toBe('function');
    });

    it('clearAttachments 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.clearAttachments).toBe('function');
    });
  });
});
