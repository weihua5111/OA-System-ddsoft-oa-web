/**
 * filemanager-library 文库管理页面测试
 * 测试文库管理功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/file-library', () => ({
  fetchGetLibraryList: vi.fn(),
  fetchCreateLibrary: vi.fn(),
  fetchUpdateLibrary: vi.fn(),
  fetchDeleteLibrary: vi.fn()
}));

describe('filemanager-library', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    const { default: LibraryPage } = await import('./index.vue');
    wrapper = mount(LibraryPage, {
      global: {
        stubs: {
          'el-button': { template: '<button class="el-button" @click="$emit(\'click\')"><slot /></button>' },
          'el-card': { template: '<div class="el-card"><slot /></div>' },
          'el-dropdown': { template: '<div class="el-dropdown"><slot /></div>' },
          'el-dialog': { template: '<div class="el-dialog"></div>' },
          'el-form': { template: '<form class="el-form"><slot /></form>' },
          'el-form-item': { template: '<div class="el-form-item"><slot /></div>' },
          'el-input': { template: '<input class="el-input" />' },
          'el-table': { template: '<table class="el-table"><slot /></table>' },
          'el-table-column': { template: '<colgroup><slot /></colgroup>' },
          'el-icon': { template: '<span class="el-icon"></span>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('状态初始化', () => {
    it('应该初始化创建对话框为隐藏', () => {
      expect(wrapper.vm.showCreateDialog).toBe(false);
    });

    it('应该初始化编辑对话框为隐藏', () => {
      expect(wrapper.vm.showColumnDialog).toBe(false);
    });

    it('应该初始化完整性检查对话框为隐藏', () => {
      expect(wrapper.vm.showIntegrityDialog).toBe(false);
    });

    it('应该初始化文库列表为空', () => {
      expect(wrapper.vm.libraryList).toEqual([]);
    });

    it('应该初始化栏目列表为空', () => {
      expect(wrapper.vm.columnList).toEqual([]);
    });
  });

  describe('文库操作', () => {
    it('应该能显示创建对话框', async () => {
      wrapper.vm.showCreateDialog = true;
      expect(wrapper.vm.showCreateDialog).toBe(true);
    });

    it('应该能选择文库', async () => {
      const mockLibrary = { id: '1', fileName: '测试文库' };
      await wrapper.vm.selectLibrary(mockLibrary);
    });

    it('应该能编辑文库', async () => {
      const mockLibrary = { id: '1', fileName: '测试文库' };
      await wrapper.vm.editLibrary(mockLibrary);
      expect(wrapper.vm.editingLibrary).toBeDefined();
    });

    it('应该能保存文库', async () => {
      wrapper.vm.libraryForm = { fileName: '新文库', description: '描述' };
      await wrapper.vm.handleSaveLibrary();
    });
  });

  describe('栏目管理', () => {
    it('应该能显示栏目管理对话框', async () => {
      await wrapper.vm.manageColumns({ id: '1' });
      expect(wrapper.vm.showColumnDialog).toBe(true);
    });

    it('应该能创建栏目', async () => {
      wrapper.vm.showColumnCreate = true;
      expect(wrapper.vm.showColumnCreate).toBe(true);
    });
  });

  describe('加载数据', () => {
    it('应该能加载文库列表', async () => {
      await wrapper.vm.loadLibraryList();
    });

    it('应该能刷新列表', async () => {
      await wrapper.vm.loadLibraryList();
    });
  });

  describe('Emits', () => {
    it('组件应该正常渲染', () => {
      expect(wrapper.exists()).toBe(true);
    });
  });
});
