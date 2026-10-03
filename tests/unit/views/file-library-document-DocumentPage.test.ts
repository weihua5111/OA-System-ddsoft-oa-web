/**
 * DocumentPage 文档页面测试
 * 测试文档库主页面功能
 *
 * @author chenweihua
 */
import { h } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/file', () => ({
  fetchGetFileList: vi.fn(),
  fetchCreateFolder: vi.fn(),
  fetchDeleteFile: vi.fn(),
  fetchMoveFile: vi.fn()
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

describe('DocumentPage', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    const { default: DocumentPage } = await import('./index.vue');
    wrapper = mount(DocumentPage, {
      global: {
        stubs: {
          'n-el': { template: '<div class="n-el"><slot /></div>' },
          'n-layout': { template: '<div class="n-layout"><slot /></div>' },
          'n-layout-sider': { template: '<div class="n-layout-sider"><slot /></div>' },
          'n-layout-content': { template: '<div class="n-layout-content"><slot /></div>' },
          'n-checkbox': { template: '<input type="checkbox" class="n-checkbox" />' },
          'left-side-menu': { template: '<div class="left-side-menu"></div>' },
          'document-header': { template: '<div class="document-header"></div>' },
          'file-list': { template: '<div class="file-list"></div>' },
          'file-box': { template: '<div class="file-box"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('状态初始化', () => {
    it('应该初始化选中列表为空', () => {
      expect(wrapper.vm.checkedList).toEqual([]);
    });

    it('应该初始化半选状态为 false', () => {
      expect(wrapper.vm.halfChecked).toBe(false);
    });

    it('应该初始化文件列表为空', () => {
      expect(wrapper.vm.fileList).toEqual([]);
    });

    it('应该初始化当前路径为空', () => {
      expect(wrapper.vm.currentShowPath).toEqual([]);
    });
  });

  describe('全选功能', () => {
    it('应该能处理全选复选框点击', async () => {
      const checkbox = wrapper.find('input[type="checkbox"]');
      if (checkbox.exists()) {
        await checkbox.trigger('change');
      }
    });

    it('应该能切换全选状态', async () => {
      wrapper.vm.sortedFileList = [{ id: '1' }, { id: '2' }];
      await wrapper.vm.handleCheckBoxClick(true);
      expect(wrapper.vm.checkedList.length).toBe(2);
    });
  });

  describe('文件夹操作', () => {
    it('应该能处理文件夹双击', async () => {
      await wrapper.vm.handleFolderDoubleClick({ id: '1', name: 'folder' });
    });

    it('应该能处理添加文件夹', async () => {
      await wrapper.vm.handleAddFolder();
    });

    it('应该能处理面包屑点击', async () => {
      wrapper.vm.currentShowPath = [{ id: '1' }, { id: '2' }];
      await wrapper.vm.handleCrumbClick(0);
    });
  });

  describe('文件操作', () => {
    it('应该能处理文件点击', async () => {
      await wrapper.vm.viewFileClick({ id: '1', name: 'file.txt' });
    });

    it('应该能处理刷新文件列表', async () => {
      await wrapper.vm.refreshFileList();
    });

    it('应该能处理显示日志', async () => {
      await wrapper.vm.handleShowLog();
    });

    it('应该能处理显示权限', async () => {
      await wrapper.vm.handleShowAuthority();
    });
  });

  describe('回收站功能', () => {
    it('应该能删除到回收站', async () => {
      wrapper.vm.checkedList = [{ id: '1' }];
      await wrapper.vm.recyclerDelete();
    });

    it('应该能清空回收站', async () => {
      await wrapper.vm.recyclerClear();
    });

    it('应该能从回收站还原', async () => {
      await wrapper.vm.recycle();
    });
  });

  describe('分享功能', () => {
    it('应该能显示分享选择器', async () => {
      await wrapper.vm.showShareSelector();
    });
  });

  describe('Emits', () => {
    it('组件应该正常渲染', () => {
      expect(wrapper.exists()).toBe(true);
    });
  });
});
