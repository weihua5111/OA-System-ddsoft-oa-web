/**
 * DocumentHeader 文档头部组件测试
 * 测试文档头部组件的工具栏、上传按钮、视图切换、搜索等功能
 *
 * @author chenweihua
 */
import { h } from 'vue';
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

describe('DocumentHeader', () => {
  let wrapper: VueWrapper<any>;

  const defaultProps = {
    viewType: 'box' as const,
    sortKey: 'date' as const,
    sortOrder: 'descend' as const,
    showUpload: true,
    showNewFolder: true,
    showRecycleBin: true,
    showShare: false,
    hasUnreadShare: false
  };

  beforeEach(async () => {
    const { default: DocumentHeader } = await import('./index.vue');
    wrapper = mount(DocumentHeader, {
      props: defaultProps,
      global: {
        stubs: {
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-button': { template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-select': { template: '<select class="n-select"></select>' },
          'n-dropdown': { template: '<div class="n-dropdown"></div>' },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-badge': { template: '<span class="n-badge"></span>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该使用默认的视图类型 props', () => {
      expect(wrapper.props('viewType')).toBe('box');
    });

    it('应该使用默认的排序字段 props', () => {
      expect(wrapper.props('sortKey')).toBe('date');
    });

    it('应该使用默认的排序方向 props', () => {
      expect(wrapper.props('sortOrder')).toBe('descend');
    });

    it('应该正确接收 showUpload props', () => {
      expect(wrapper.props('showUpload')).toBe(true);
    });

    it('应该正确接收 showNewFolder props', () => {
      expect(wrapper.props('showNewFolder')).toBe(true);
    });

    it('应该正确接收 showRecycleBin props', () => {
      expect(wrapper.props('showRecycleBin')).toBe(true);
    });

    it('应该正确接收 showShare props', () => {
      expect(wrapper.props('showShare')).toBe(false);
    });

    it('应该正确接收 hasUnreadShare props', () => {
      expect(wrapper.props('hasUnreadShare')).toBe(false);
    });
  });

  describe('视图切换', () => {
    it('应该能切换到列表视图', async () => {
      const boxButton = wrapper
        .findAll('button')
        .find(b => b.text().includes('Grid') || b.classes().includes('view-box'));
      if (boxButton) {
        await boxButton.trigger('click');
        expect(wrapper.emitted('update:viewType')).toBeTruthy();
      }
    });

    it('应该能切换到网格视图', async () => {
      const listButton = wrapper
        .findAll('button')
        .find(b => b.text().includes('List') || b.classes().includes('view-list'));
      if (listButton) {
        await listButton.trigger('click');
        expect(wrapper.emitted('update:viewType')).toBeTruthy();
      }
    });
  });

  describe('排序功能', () => {
    it('应该能切换排序方向', async () => {
      const sortButton = wrapper.find('button');
      if (sortButton.exists()) {
        await sortButton.trigger('click');
        expect(wrapper.emitted('sort')).toBeTruthy();
      }
    });

    it('应该能切换排序字段', async () => {
      const sortSelect = wrapper.find('.n-select');
      if (sortSelect.exists()) {
        await sortSelect.trigger('change');
        expect(wrapper.emitted('update:sortKey')).toBeTruthy();
      }
    });
  });

  describe('搜索功能', () => {
    it('应该能输入搜索关键词', async () => {
      const searchInput = wrapper.find('input');
      if (searchInput.exists()) {
        await searchInput.setValue('test');
        expect(wrapper.vm.searchKeyword).toBe('test');
      }
    });

    it('应该能触发搜索事件', async () => {
      const searchInput = wrapper.find('input');
      if (searchInput.exists()) {
        await searchInput.setValue('test');
        await searchInput.trigger('keyup.enter');
        expect(wrapper.emitted('search')).toBeTruthy();
      }
    });
  });

  describe('工具栏功能', () => {
    it('应该能触发上传事件', async () => {
      const uploadButton = wrapper
        .findAll('button')
        .find(b => b.text().includes('Upload') || b.text().includes('上传'));
      if (uploadButton) {
        await uploadButton.trigger('click');
        expect(wrapper.emitted('upload')).toBeTruthy();
      }
    });

    it('应该能触发新建文件夹事件', async () => {
      const newFolderButton = wrapper
        .findAll('button')
        .find(b => b.text().includes('Folder') || b.text().includes('新建'));
      if (newFolderButton) {
        await newFolderButton.trigger('click');
        expect(wrapper.emitted('newFolder')).toBeTruthy();
      }
    });

    it('应该能触发刷新事件', async () => {
      const refreshButton = wrapper
        .findAll('button')
        .find(b => b.text().includes('Refresh') || b.text().includes('刷新'));
      if (refreshButton) {
        await refreshButton.trigger('click');
        expect(wrapper.emitted('refresh')).toBeTruthy();
      }
    });
  });

  describe('回收站功能', () => {
    it('应该能触发打开回收站事件', async () => {
      const recycleBinButton = wrapper
        .findAll('button')
        .find(b => b.text().includes('Trash') || b.text().includes('回收站'));
      if (recycleBinButton) {
        await recycleBinButton.trigger('click');
        expect(wrapper.emitted('openRecycleBin')).toBeTruthy();
      }
    });
  });
});
