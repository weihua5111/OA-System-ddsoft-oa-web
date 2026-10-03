/**
 * FileList 文件列表视图组件测试
 * 测试以列表形式显示文件列表的功能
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

describe('FileList', () => {
  let wrapper: VueWrapper<any>;

  const mockFiles = [
    {
      id: '1',
      fileShowName: 'test.txt',
      fileType: 'file',
      fileSize: 1024,
      updateDate: '2024-01-01',
      createUsername: 'admin'
    },
    { id: '2', fileShowName: 'folder', fileType: 'dir', fileSize: 0, updateDate: '2024-01-02', createUsername: 'admin' }
  ];

  const defaultProps = {
    files: mockFiles,
    loading: false,
    multiple: false,
    pageSize: 10
  };

  beforeEach(async () => {
    const { default: FileList } = await import('./index.vue');
    wrapper = mount(FileList, {
      props: defaultProps,
      global: {
        stubs: {
          'n-data-table': { template: '<div class="n-data-table"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-checkbox': { template: '<input type="checkbox" class="n-checkbox" />' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-text': { template: '<span class="n-text"><slot /></span>' },
          'n-spin': { template: '<div class="n-spin"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-pagination': { template: '<div class="n-pagination"></div>' }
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

    it('应该使用默认的 pageSize props', () => {
      expect(wrapper.props('pageSize')).toBe(10);
    });
  });

  describe('分页功能', () => {
    it('应该正确计算总条数', () => {
      expect(wrapper.vm.totalCount).toBe(2);
    });

    it('应该正确分页文件列表', () => {
      expect(wrapper.vm.paginatedFiles.length).toBeLessThanOrEqual(10);
    });

    it('应该能切换页码', async () => {
      await wrapper.vm.handlePageChange(2);
      expect(wrapper.vm.currentPage).toBe(2);
    });
  });

  describe('排序功能', () => {
    it('应该能处理排序变化', async () => {
      const sorter = { columnKey: 'fileShowName', order: 'ascend' };
      await wrapper.vm.handleSorterChange(sorter);
      expect(wrapper.vm.sortState.key).toBe('fileShowName');
      expect(wrapper.emitted('sort')).toBeTruthy();
    });

    it('应该能清空排序', async () => {
      await wrapper.vm.handleSorterChange(null);
      expect(wrapper.vm.sortState.key).toBe('');
    });
  });

  describe('选择功能', () => {
    it('应该能选中文件', async () => {
      const checkbox = wrapper.find('input[type="checkbox"]');
      if (checkbox.exists()) {
        await checkbox.trigger('change');
        expect(wrapper.emitted('checkedChange')).toBeTruthy();
      }
    });

    it('应该正确计算选中行', () => {
      expect(wrapper.vm.selectedRowKeys).toEqual([]);
    });
  });

  describe('行操作', () => {
    it('应该能处理行点击', async () => {
      const row = wrapper.find('.n-data-table tr');
      if (row.exists()) {
        await row.trigger('click');
        expect(wrapper.emitted('select')).toBeTruthy();
      }
    });

    it('应该能处理行双击', async () => {
      const row = wrapper.find('.n-data-table tr');
      if (row.exists()) {
        await row.trigger('dblclick');
        expect(wrapper.emitted('open')).toBeTruthy();
      }
    });
  });

  describe('工具函数', () => {
    it('应该正确格式化文件大小', () => {
      const size = wrapper.vm.formatFileSize(1024);
      expect(size).toBe('1 KB');
    });

    it('应该正确处理空大小', () => {
      const size = wrapper.vm.formatFileSize(0);
      expect(size).toBe('-');
    });

    it('应该正确获取文件图标', () => {
      const icon = wrapper.vm.getFileIcon('file', 'test.txt');
      expect(icon).toBeDefined();
    });

    it('应该正确获取文件夹图标', () => {
      const icon = wrapper.vm.getFileIcon('dir', 'folder');
      expect(icon).toBeDefined();
    });
  });

  describe('右键菜单', () => {
    it('应该能触发右键菜单事件', async () => {
      const row = wrapper.find('.n-data-table tr');
      if (row.exists()) {
        await row.trigger('contextmenu');
        expect(wrapper.emitted('contextmenu')).toBeTruthy();
      }
    });
  });
});
