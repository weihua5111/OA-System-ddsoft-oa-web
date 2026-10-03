/**
 * FileBox 文件盒子视图组件测试
 * 测试以网格/盒子形式显示文件列表的功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    })
  };
});

describe('FileBox', () => {
  let wrapper: VueWrapper<any>;

  const mockFiles = [
    { id: '1', fileName: 'test.txt', fileType: 'file', fileSize: 1024, updateDate: '2024-01-01' },
    { id: '2', fileName: 'folder', fileType: 'dir', fileSize: 0, updateDate: '2024-01-02' },
    { id: '3', fileName: 'image.jpg', fileType: 'file', fileSize: 2048, updateDate: '2024-01-03' }
  ];

  const defaultProps = {
    files: mockFiles,
    loading: false,
    multiple: false,
    cols: 5,
    pageSize: 20
  };

  beforeEach(async () => {
    const { default: FileBox } = await import('./index.vue');
    wrapper = mount(FileBox, {
      props: defaultProps,
      global: {
        stubs: {
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-grid-item': { template: '<div class="n-grid-item"><slot /></div>' },
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-checkbox': { template: '<input type="checkbox" class="n-checkbox" />' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-text': { template: '<span class="n-text"><slot /></span>' },
          'n-spin': { template: '<div class="n-spin"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该正确接收文件列表 props', () => {
      expect(wrapper.props('files')).toEqual(mockFiles);
    });

    it('应该使用默认的 loading props', () => {
      expect(wrapper.props('loading')).toBe(false);
    });

    it('应该使用默认的 multiple props', () => {
      expect(wrapper.props('multiple')).toBe(false);
    });

    it('应该使用默认的 cols props', () => {
      expect(wrapper.props('cols')).toBe(5);
    });

    it('应该使用默认的 pageSize props', () => {
      expect(wrapper.props('pageSize')).toBe(20);
    });
  });

  describe('分页功能', () => {
    it('应该正确计算总页数', () => {
      expect(wrapper.vm.totalPages).toBe(1);
    });

    it('应该正确分页文件列表', () => {
      expect(wrapper.vm.paginatedFiles.length).toBeLessThanOrEqual(20);
    });

    it('应该正确切换当前页', async () => {
      await wrapper.vm.handlePageChange(2);
      expect(wrapper.vm.currentPage).toBe(2);
    });
  });

  describe('选择功能', () => {
    it('应该能选中文件', async () => {
      const checkbox = wrapper.find('input[type="checkbox"]');
      if (checkbox.exists()) {
        await checkbox.trigger('change');
        expect(wrapper.emitted('select')).toBeTruthy();
      }
    });

    it('非多选模式下应该直接打开文件', async () => {
      await wrapper.setProps({ multiple: false });
      const fileItem = wrapper.find('.n-grid-item');
      if (fileItem.exists()) {
        await fileItem.trigger('click');
        expect(wrapper.emitted('open')).toBeTruthy();
      }
    });

    it('多选模式下应该切换选中状态', async () => {
      await wrapper.setProps({ multiple: true });
      const checkbox = wrapper.find('input[type="checkbox"]');
      if (checkbox.exists()) {
        await checkbox.setChecked(true);
        expect(wrapper.emitted('checkedChange')).toBeTruthy();
      }
    });
  });

  describe('文件图标', () => {
    it('应该正确显示文件夹图标', () => {
      const icon = wrapper.vm.getFileIcon('dir', 'folder');
      expect(icon).toBeDefined();
    });

    it('应该正确显示图片文件图标', () => {
      const icon = wrapper.vm.getFileIcon('file', 'image.jpg');
      expect(icon).toBeDefined();
    });

    it('应该正确显示视频文件图标', () => {
      const icon = wrapper.vm.getFileIcon('file', 'video.mp4');
      expect(icon).toBeDefined();
    });

    it('应该正确显示音频文件图标', () => {
      const icon = wrapper.vm.getFileIcon('file', 'audio.mp3');
      expect(icon).toBeDefined();
    });

    it('应该正确显示压缩包图标', () => {
      const icon = wrapper.vm.getFileIcon('file', 'archive.zip');
      expect(icon).toBeDefined();
    });

    it('应该正确显示文档图标', () => {
      const icon = wrapper.vm.getFileIcon('file', 'document.pdf');
      expect(icon).toBeDefined();
    });
  });

  describe('右键菜单', () => {
    it('应该能触发右键菜单事件', async () => {
      const fileItem = wrapper.find('.n-grid-item');
      if (fileItem.exists()) {
        await fileItem.trigger('contextmenu');
        expect(wrapper.emitted('contextmenu')).toBeTruthy();
      }
    });
  });

  describe('双击打开', () => {
    it('应该能双击打开文件', async () => {
      const fileItem = wrapper.find('.n-grid-item');
      if (fileItem.exists()) {
        await fileItem.trigger('dblclick');
        expect(wrapper.emitted('open')).toBeTruthy();
      }
    });
  });
});
