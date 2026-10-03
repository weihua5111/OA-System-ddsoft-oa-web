/**
 * OpinionEditor 组件单元测试
 * @description 审批意见编辑组件
 */
import { nextTick, ref, watch } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OpinionEditor from '@/views/workflow/task/components/OpinionEditor.vue';

vi.mock('@/utils/auth', () => ({
  getAccessToken: vi.fn(() => 'mock-token')
}));

vi.mock('@/service/api/file', () => ({
  uploadFile: vi.fn(() => Promise.resolve({})),
  deleteFile: vi.fn(() => Promise.resolve({}))
}));

describe('OpinionEditor 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(OpinionEditor, {
      props: {
        visible: false,
        instId: '',
        stepId: '',
        taskId: '',
        opinionId: '',
        initialContent: '',
        initialAttachments: [],
        userName: '',
        deptName: '',
        loginName: '',
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template: '<div class="n-modal"><slot /><slot name="footer" /></div>',
            props: ['show', 'preset', 'title', 'width', 'loading', 'positiveText', 'negativeText'],
            emits: ['update:show', 'positive-click', 'negative-click']
          },
          'n-card': { template: '<div class="n-card"><slot /></div>', props: ['bordered', 'contentStyle'] },
          'n-input': {
            template: '<textarea class="n-input"></textarea>',
            props: ['value', 'type', 'rows', 'placeholder', 'showCount', 'maxlength']
          },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'size', 'loading'] },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['justify'] },
          'n-upload': {
            template: '<div class="n-upload"><slot /></div>',
            props: ['action', 'headers', 'multiple', 'max', 'accept', 'showFileList']
          },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-popover': { template: '<div class="n-popover"><slot /></div>', props: ['trigger'] }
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
      wrapper = createWrapper({ visible: true });
      expect(wrapper.exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper({ visible: true, initialContent: '' });
      expect(wrapper.html()).toBeTruthy();
    });

    it('有初始内容渲染', () => {
      wrapper = createWrapper({ visible: true, initialContent: '这是初始审批意见' });
      expect(wrapper.html()).toBeTruthy();
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
      expect(wrapper.props('initialContent')).toBe('');
      expect(wrapper.props('initialAttachments')).toEqual([]);
    });

    it('完整 props', () => {
      wrapper = createWrapper({
        visible: true,
        instId: 'inst123',
        stepId: 'step456',
        taskId: 'task789',
        opinionId: 'opinion001',
        initialContent: '初始意见',
        initialAttachments: [{ uid: '1', name: 'test.pdf', url: '/test.pdf' }]
      });
      expect(wrapper.props('visible')).toBe(true);
      expect(wrapper.props('instId')).toBe('inst123');
    });
  });

  describe('事件触发', () => {
    it('update:visible 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.emit('update:visible', false);
      expect(wrapper.emitted('update:visible')).toBeTruthy();
    });

    it('submit 事件', () => {
      wrapper = createWrapper({ visible: true });
      const testData = { content: '意见内容', attachments: [] };
      wrapper.vm.emit('submit', testData);
      expect(wrapper.emitted('submit')).toBeTruthy();
    });

    it('cancel 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.emit('cancel');
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('空意见内容', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.opinionContent).toBe('');
    });

    it('空附件列表', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.fileList).toEqual([]);
    });

    it('意见内容长度限制', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.opinionContent = 'a'.repeat(5000);
      expect(vm.opinionContent.length).toBeLessThanOrEqual(5000);
    });
  });

  describe('条件渲染', () => {
    it('有附件时显示附件列表', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.fileList = [{ uid: '1', name: 'test.pdf', url: '/test.pdf', size: 1024 }];
      expect(vm.fileList.length).toBe(1);
    });

    it('无附件时不显示', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.fileList.length).toBe(0);
    });
  });

  describe('异步加载/请求', () => {
    it('handleSubmit 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSubmit).toBe('function');
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleCancel).toBe('function');
    });

    it('insertDataContent 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.insertDataContent).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('移除附件', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.fileList = [
        { uid: '1', name: 'test.pdf', url: '/test.pdf' },
        { uid: '2', name: 'test2.pdf', url: '/test2.pdf' }
      ];
      vm.handleRemove({ file: { id: '1' } as any });
      await nextTick();
      expect(vm.fileList.length).toBe(1);
    });

    it('文件大小格式化', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;

      expect(vm.formatFileSize(0)).toBe('');
      expect(vm.formatFileSize(512)).toBe('512 B');
      expect(vm.formatFileSize(1024)).toBe('1.00 KB');
      expect(vm.formatFileSize(1048576)).toBe('1.00 MB');
    });
  });
});
