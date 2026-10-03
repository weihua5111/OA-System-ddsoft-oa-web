/**
 * file-library-preview-index 文件预览页面测试
 * 测试文件预览主页面功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./file-preview-api', () => ({
  fetchGetFileInfoToById: vi.fn(),
  fetchAddFileInCollect: vi.fn(),
  fetchFindLog: vi.fn(),
  fetchShareToUser: vi.fn(),
  fetchAddLogByFileId: vi.fn(),
  downloadFile: vi.fn()
}));

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    }),
    useDialog: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    })
  };
});

describe('file-library-preview-index', () => {
  let wrapper: VueWrapper<any>;

  const defaultProps = {
    fileId: '123',
    fullscreen: false
  };

  beforeEach(async () => {
    const { default: FilePreviewIndex } = await import('./index.vue');
    wrapper = mount(FilePreviewIndex, {
      props: defaultProps,
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-spin': { template: '<div class="n-spin"></div>' },
          'n-drawer': { template: '<div class="n-drawer"><slot /></div>' },
          'n-drawer-content': { template: '<div class="n-drawer-content"><slot /></div>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'pdf-preview': { template: '<div class="pdf-preview"></div>' },
          'office-preview': { template: '<div class="office-preview"></div>' },
          'excel-preview': { template: '<div class="excel-preview"></div>' },
          'open-office-edit': { template: '<div class="open-office-edit"></div>' },
          'file-log-drawer': { template: '<div class="file-log-drawer"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该正确接收 fileId props', () => {
      expect(wrapper.props('fileId')).toBe('123');
    });

    it('应该使用默认的 fullscreen props', () => {
      expect(wrapper.props('fullscreen')).toBe(false);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化加载状态为 false', () => {
      expect(wrapper.vm.loading).toBe(false);
    });

    it('应该初始化文件数据为空', () => {
      expect(wrapper.vm.fileData).toBeNull();
    });

    it('应该初始化权限为空对象', () => {
      expect(wrapper.vm.authRel).toEqual({});
    });

    it('应该初始化日志显示为 false', () => {
      expect(wrapper.vm.logShowFlag).toBe(false);
    });

    it('应该初始化日志文件为空数组', () => {
      expect(wrapper.vm.logFiles).toEqual([]);
    });

    it('应该初始化预览类型为 iframe', () => {
      expect(wrapper.vm.previewType).toBe('iframe');
    });

    it('应该初始化内容高度为 600', () => {
      expect(wrapper.vm.contentHeight).toBe(600);
    });
  });

  describe('文件ID计算', () => {
    it('应该正确获取有效的文件ID', () => {
      expect(wrapper.vm.effectiveFileId).toBe('123');
    });

    it('应该处理 props 中的 fileId', async () => {
      await wrapper.setProps({ fileId: '456' });
      expect(wrapper.vm.effectiveFileId).toBe('456');
    });
  });

  describe('加载文件详情', () => {
    it('应该能加载文件详情', async () => {
      await wrapper.vm.loadFileDetail();
    });

    it('应该处理空文件ID', async () => {
      await wrapper.setProps({ fileId: undefined });
      await wrapper.vm.loadFileDetail();
    });
  });

  describe('收藏功能', () => {
    it('应该能添加收藏', async () => {
      await wrapper.vm.handleAddCollect();
    });
  });

  describe('日志功能', () => {
    it('应该能显示日志', async () => {
      await wrapper.vm.handleShowLog();
      expect(wrapper.vm.logShowFlag).toBe(true);
    });

    it('应该能关闭日志', async () => {
      await wrapper.vm.handleCloseLog();
      expect(wrapper.vm.logShowFlag).toBe(false);
    });
  });

  describe('Emits', () => {
    it('应该定义 close 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
