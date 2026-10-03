/**
 * form-designer-List 表单列表页面测试
 * 测试表单列表功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./api/formDesign', () => ({
  getFormList: vi.fn(),
  deleteForm: vi.fn(),
  getFormJson: vi.fn(),
  importFormJson: vi.fn(),
  getFormVersions: vi.fn(),
  saveFormNewVersion: vi.fn(),
  deployForm: vi.fn()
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

describe('form-designer-List', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    const { default: FormDesignerList } = await import('./index.vue');
    wrapper = mount(FormDesignerList, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-data-table': { template: '<div class="n-data-table"><slot /></div>' },
          'n-pagination': { template: '<div class="n-pagination"></div>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-dropdown': { template: '<div class="n-dropdown"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-popconfirm': { template: '<div class="n-popconfirm"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"></div>' },
          'n-modal': { template: '<div class="n-modal"></div>' },
          'n-alert': { template: '<div class="n-alert"></div>' },
          'n-upload': { template: '<div class="n-upload"></div>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab-pane': { template: '<div class="n-tab-pane"><slot /></div>' },
          'n-code': { template: '<code class="n-code"></code>' },
          'n-scrollbar': { template: '<div class="n-scrollbar"><slot /></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('状态初始化', () => {
    it('应该初始化搜索名称为空', () => {
      expect(wrapper.vm.searchName).toBe('');
    });

    it('应该初始化加载状态为 false', () => {
      expect(wrapper.vm.loading).toBe(false);
    });

    it('应该初始化表格数据为空数组', () => {
      expect(wrapper.vm.tableData).toEqual([]);
    });

    it('应该初始化分页配置', () => {
      expect(wrapper.vm.pagination).toBeDefined();
      expect(wrapper.vm.pagination.page).toBe(1);
      expect(wrapper.vm.pagination.pageSize).toBe(10);
    });
  });

  describe('搜索功能', () => {
    it('应该能设置搜索名称', async () => {
      wrapper.vm.searchName = 'test';
      expect(wrapper.vm.searchName).toBe('test');
    });

    it('应该能执行搜索', async () => {
      await wrapper.vm.handleSearch();
    });
  });

  describe('加载数据', () => {
    it('应该能加载表单列表', async () => {
      await wrapper.vm.loadTableData();
    });

    it('应该能刷新列表', async () => {
      await wrapper.vm.loadTableData();
    });
  });

  describe('分页操作', () => {
    it('应该能切换页码', async () => {
      await wrapper.vm.pagination.onUpdatePage(2);
    });

    it('应该能修改每页数量', async () => {
      await wrapper.vm.pagination.onUpdatePageSize(20);
    });
  });

  describe('表单操作', () => {
    it('应该能创建新表单', async () => {
      await wrapper.vm.handleCreate();
    });

    it('应该能编辑表单', async () => {
      await wrapper.vm.handleEdit({ id: '1' });
    });

    it('应该能删除表单', async () => {
      await wrapper.vm.handleDelete({ id: '1' });
    });
  });

  describe('版本管理', () => {
    it('应该能查看版本历史', async () => {
      await wrapper.vm.handleVersionHistory({ id: '1' });
    });
  });

  describe('导入导出', () => {
    it('应该能导入表单JSON', async () => {
      await wrapper.vm.handleImport();
    });

    it('应该能导出表单JSON', async () => {
      await wrapper.vm.handleExport({ id: '1' });
    });
  });

  describe('Emits', () => {
    it('组件应该正常渲染', () => {
      expect(wrapper.exists()).toBe(true);
    });
  });
});
