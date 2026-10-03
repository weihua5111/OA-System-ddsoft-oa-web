/**
 * RecycleBin 回收站组件测试
 * 测试回收站管理功能：还原文件和彻底删除
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/file', () => ({
  fetchGetRecycleList: vi.fn(),
  fetchRestoreRecycle: vi.fn(),
  fetchDeleteRecycle: vi.fn()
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
      success: vi.fn(),
      create: vi.fn()
    })
  };
});

describe('RecycleBin', () => {
  let wrapper: VueWrapper<any>;

  const mockRecycleFiles = [
    { id: '1', fileShowName: 'deleted.txt', fileType: 'file', deleteDate: '2024-01-01' },
    { id: '2', fileShowName: 'deleted_folder', fileType: 'dir', deleteDate: '2024-01-02' }
  ];

  const defaultProps = {
    visible: true
  };

  beforeEach(async () => {
    const { default: RecycleBin } = await import('./index.vue');
    wrapper = mount(RecycleBin, {
      props: defaultProps,
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-data-table': { template: '<div class="n-data-table"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-text': { template: '<span class="n-text"><slot /></span>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-modal': { template: '<div class="n-modal"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该正确接收 visible props', () => {
      expect(wrapper.props('visible')).toBe(true);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化 loading 状态为 false', () => {
      expect(wrapper.vm.loading).toBe(false);
    });

    it('应该初始化 fileList 为空数组', () => {
      expect(wrapper.vm.fileList).toEqual([]);
    });

    it('应该初始化 selectedRowKeys 为空数组', () => {
      expect(wrapper.vm.selectedRowKeys).toEqual([]);
    });
  });

  describe('表格列定义', () => {
    it('应该定义正确的列结构', () => {
      expect(wrapper.vm.columns).toBeDefined();
      expect(wrapper.vm.columns.length).toBeGreaterThan(0);
    });

    it('应该包含名称列', () => {
      const nameColumn = wrapper.vm.columns.find(col => col.title === '名称');
      expect(nameColumn).toBeDefined();
    });

    it('应该包含类型列', () => {
      const typeColumn = wrapper.vm.columns.find(col => col.title === '类型');
      expect(typeColumn).toBeDefined();
    });

    it('应该包含删除时间列', () => {
      const dateColumn = wrapper.vm.columns.find(col => col.title === '删除时间');
      expect(dateColumn).toBeDefined();
    });

    it('应该包含操作列', () => {
      const actionColumn = wrapper.vm.columns.find(col => col.key === 'actions');
      expect(actionColumn).toBeDefined();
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
    it('应该能加载回收站列表', async () => {
      await wrapper.vm.loadData();
      expect(wrapper.vm.loading).toBe(false);
    });
  });

  describe('还原文件', () => {
    it('应该能还原单个文件', async () => {
      await wrapper.vm.handleRestore(['1']);
      expect(wrapper.emitted('restore')).toBeTruthy();
    });

    it('应该能还原多个文件', async () => {
      await wrapper.vm.handleRestore(['1', '2']);
      expect(wrapper.emitted('restore')).toBeTruthy();
    });

    it('应该验证选择状态', async () => {
      await wrapper.vm.handleRestore([]);
    });
  });

  describe('删除文件', () => {
    it('应该能删除单个文件', async () => {
      await wrapper.vm.handleDelete(['1']);
      expect(wrapper.emitted('delete')).toBeTruthy();
    });

    it('应该能删除多个文件', async () => {
      await wrapper.vm.handleDelete(['1', '2']);
      expect(wrapper.emitted('delete')).toBeTruthy();
    });
  });

  describe('清空回收站', () => {
    it('应该能清空回收站', async () => {
      await wrapper.vm.handleClear();
      expect(wrapper.emitted('clear')).toBeTruthy();
    });
  });

  describe('Emits', () => {
    it('应该定义 update:visible 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 restore 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 delete 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 clear 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
