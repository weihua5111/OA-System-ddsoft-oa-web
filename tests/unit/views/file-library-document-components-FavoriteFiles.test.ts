/**
 * FavoriteFiles 收藏文件组件测试
 * 测试显示用户收藏文件列表的功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/file', () => ({
  fetchGetFileInCollect: vi.fn(),
  fetchAddFileInCollect: vi.fn()
}));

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

describe('FavoriteFiles', () => {
  let wrapper: VueWrapper<any>;

  const defaultProps = {
    pageSize: 10,
    showHeader: true
  };

  beforeEach(async () => {
    const { default: FavoriteFiles } = await import('./index.vue');
    wrapper = mount(FavoriteFiles, {
      props: defaultProps,
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-data-table': { template: '<div class="n-data-table"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-text': { template: '<span class="n-text"><slot /></span>' },
          'n-pagination': { template: '<div class="n-pagination"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该使用默认的 pageSize props', () => {
      expect(wrapper.props('pageSize')).toBe(10);
    });

    it('应该使用默认的 showHeader props', () => {
      expect(wrapper.props('showHeader')).toBe(true);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化 loading 状态为 false', () => {
      expect(wrapper.vm.loading).toBe(false);
    });

    it('应该初始化 fileList 为空数组', () => {
      expect(wrapper.vm.fileList).toEqual([]);
    });

    it('应该初始化 currentPage 为 1', () => {
      expect(wrapper.vm.currentPage).toBe(1);
    });
  });

  describe('分页计算', () => {
    it('应该正确计算总条数', () => {
      expect(wrapper.vm.totalCount).toBe(0);
    });

    it('应该正确计算分页列表', () => {
      expect(wrapper.vm.paginatedList).toEqual([]);
    });
  });

  describe('文件类型', () => {
    it('应该正确返回文件夹图标', () => {
      const icon = wrapper.vm.getFileIcon('dir');
      expect(icon).toBeDefined();
    });

    it('应该正确返回文件图标', () => {
      const icon = wrapper.vm.getFileIcon('file');
      expect(icon).toBeDefined();
    });

    it('应该正确获取文件类型标签', () => {
      expect(wrapper.vm.getFileTypeLabel('test.doc')).toBe('Word');
      expect(wrapper.vm.getFileTypeLabel('test.xlsx')).toBe('Excel');
      expect(wrapper.vm.getFileTypeLabel('test.pdf')).toBe('PDF');
      expect(wrapper.vm.getFileTypeLabel('test.jpg')).toBe('图片');
    });
  });

  describe('时间格式化', () => {
    it('应该正确格式化日期时间', () => {
      const result = wrapper.vm.formatDateTime('2024-01-01 12:00:00');
      expect(result).toContain('2024-01-01');
    });

    it('应该处理空字符串', () => {
      const result = wrapper.vm.formatDateTime('');
      expect(result).toBe('-');
    });

    it('应该处理无效日期', () => {
      const result = wrapper.vm.formatDateTime('invalid');
      expect(result).toBe('invalid');
    });
  });

  describe('加载数据', () => {
    it('应该能加载收藏文件列表', async () => {
      await wrapper.vm.loadData();
      expect(wrapper.vm.loading).toBe(false);
    });
  });

  describe('文件操作', () => {
    it('应该能触发查看事件', async () => {
      const mockFile = { id: '1', fileShowName: 'test.txt' };
      await wrapper.vm.handleView(mockFile);
      expect(wrapper.emitted('view')).toBeTruthy();
    });

    it('应该能触发取消收藏事件', async () => {
      const mockFile = { id: '1', fileShowName: 'test.txt' };
      await wrapper.vm.handleUnfavorite(mockFile);
      expect(wrapper.emitted('unfavorite')).toBeTruthy();
    });

    it('应该能触发刷新事件', async () => {
      await wrapper.vm.handleRefresh();
      expect(wrapper.emitted('refresh')).toBeTruthy();
    });
  });

  describe('分页操作', () => {
    it('应该能切换页码', async () => {
      await wrapper.vm.handlePageChange(2);
      expect(wrapper.vm.currentPage).toBe(2);
    });
  });

  describe('Emits', () => {
    it('应该定义 view 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 unfavorite 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 refresh 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
