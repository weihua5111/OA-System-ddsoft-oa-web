/**
 * 笔记页面 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NotesIndex from '@/views/portal/notes/index.vue';

vi.mock('@/service/api/notes', () => ({
  fetchNoteList: vi.fn(),
  fetchTopNotes: vi.fn(),
  fetchStarNotes: vi.fn(),
  fetchNoteDetail: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
  restoreNote: vi.fn(),
  toggleNoteTop: vi.fn(),
  toggleNoteStar: vi.fn(),
  searchNotes: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() })
}));

describe('NotesIndex - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示笔记页面容器', () => {
    expect(wrapper.find('.notes-page').exists()).toBe(true);
  });

  it('应该初始化加载状态', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该默认显示全部标签', () => {
    expect(wrapper.vm.activeTab).toBe('all');
  });

  it('应该初始化分页数据', () => {
    expect(wrapper.vm.pagination).toBeDefined();
    expect(wrapper.vm.pagination.page).toBe(1);
    expect(wrapper.vm.pagination.pageSize).toBe(20);
  });

  it('应该显示搜索输入框', () => {
    expect(wrapper.find('input, n-input').exists()).toBe(true);
  });

  it('应该显示标签页', () => {
    expect(wrapper.findAll('n-tab-pane, .n-tab-pane').length).toBeGreaterThan(0);
  });
});

describe('NotesIndex - 数据加载', () => {
  it('应该正确加载笔记列表', async () => {
    const mockNotes = [
      { id: 1, title: '笔记1', content: '内容1', isTop: 0, isStar: 0 },
      { id: 2, title: '笔记2', content: '内容2', isTop: 1, isStar: 1 }
    ];
    const { fetchNoteList } = await import('@/service/api/notes');
    fetchNoteList.mockResolvedValue(mockNotes);

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.noteList).toHaveLength(2);
  });

  it('应该正确加载置顶笔记', async () => {
    const mockNotes = [{ id: 1, title: '置顶笔记', isTop: 1 }];
    const { fetchTopNotes } = await import('@/service/api/notes');
    fetchTopNotes.mockResolvedValue(mockNotes);

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.activeTab = 'top';
    await wrapper.vm.loadData();
    expect(fetchTopNotes).toHaveBeenCalled();
  });

  it('应该正确加载星标笔记', async () => {
    const mockNotes = [{ id: 1, title: '星标笔记', isStar: 1 }];
    const { fetchStarNotes } = await import('@/service/api/notes');
    fetchStarNotes.mockResolvedValue(mockNotes);

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.activeTab = 'star';
    await wrapper.vm.loadData();
    expect(fetchStarNotes).toHaveBeenCalled();
  });

  it('应该正确处理搜索结果', async () => {
    const mockNotes = [{ id: 1, title: '搜索结果' }];
    const { searchNotes } = await import('@/service/api/notes');
    searchNotes.mockResolvedValue(mockNotes);

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.searchKeyword = '测试';
    await wrapper.vm.handleSearch();
    expect(searchNotes).toHaveBeenCalled();
  });

  it('应该处理空搜索关键词', async () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.searchKeyword = '';
    await wrapper.vm.handleSearch();
    expect(wrapper.vm.noteList).toHaveLength(0);
  });

  it('应该处理加载错误', async () => {
    const { fetchNoteList } = await import('@/service/api/notes');
    fetchNoteList.mockRejectedValue(new Error('加载失败'));

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.noteList).toHaveLength(0);
  });
});

describe('NotesIndex - 笔记操作', () => {
  it('应该打开新建笔记弹窗', () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    wrapper.vm.handleCreate();
    expect(wrapper.vm.editorVisible).toBe(true);
    expect(wrapper.vm.isCreating).toBe(true);
    expect(wrapper.vm.currentNote).toBeNull();
  });

  it('应该打开编辑笔记弹窗', async () => {
    const mockNote = { id: 1, title: '测试笔记' };
    const { fetchNoteDetail } = await import('@/service/api/notes');
    fetchNoteDetail.mockResolvedValue(mockNote);

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleEdit(mockNote);
    expect(wrapper.vm.editorVisible).toBe(true);
    expect(wrapper.vm.isCreating).toBe(false);
  });

  it('应该执行删除笔记', async () => {
    const { deleteNote } = await import('@/service/api/notes');
    deleteNote.mockResolvedValue({ data: true });

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleDelete({ id: 1 });
    expect(deleteNote).toHaveBeenCalledWith(1, 'admin');
  });

  it('应该执行恢复笔记', async () => {
    const { restoreNote } = await import('@/service/api/notes');
    restoreNote.mockResolvedValue({ data: true });

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleRecover({ id: 1 });
    expect(restoreNote).toHaveBeenCalledWith(1, 'admin');
  });

  it('应该切换置顶状态', async () => {
    const { toggleNoteTop } = await import('@/service/api/notes');
    toggleNoteTop.mockResolvedValue({ data: true });

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleToggleTop({ id: 1, isTop: 0 });
    expect(toggleNoteTop).toHaveBeenCalledWith(1, 'admin');
  });

  it('应该切换星标状态', async () => {
    const { toggleNoteStar } = await import('@/service/api/notes');
    toggleNoteStar.mockResolvedValue({ data: true });

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleToggleStar({ id: 1, isStar: 0 });
    expect(toggleNoteStar).toHaveBeenCalledWith(1, 'admin');
  });

  it('应该打开分享弹窗', () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    wrapper.vm.handleShare({ id: 1 });
    expect(wrapper.vm.shareModalVisible).toBe(true);
    expect(wrapper.vm.shareNoteId).toBe(1);
  });

  it('应该打开日志弹窗', () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    wrapper.vm.handleLogs({ id: 1 });
    expect(wrapper.vm.recordsModalVisible).toBe(true);
    expect(wrapper.vm.recordsNoteId).toBe(1);
  });
});

describe('NotesIndex - 状态管理', () => {
  it('应该正确切换标签页', async () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.handleTabChange('star');
    expect(wrapper.vm.activeTab).toBe('star');
    expect(wrapper.vm.pagination.page).toBe(1);
  });

  it('应该正确处理分页切换', async () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.handlePageChange(3);
    expect(wrapper.vm.pagination.page).toBe(3);
  });

  it('应该关闭编辑弹窗', () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    wrapper.vm.editorVisible = true;
    wrapper.vm.currentNote = { id: 1 };
    wrapper.vm.handleEditorClose();
    expect(wrapper.vm.editorVisible).toBe(false);
    expect(wrapper.vm.currentNote).toBeNull();
  });

  it('应该正确保存笔记', async () => {
    const { createNote } = await import('@/service/api/notes');
    createNote.mockResolvedValue({ data: true });

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.isCreating = true;
    await wrapper.vm.handleSaveNote({ title: '新笔记', content: '内容', labels: [] });
    expect(createNote).toHaveBeenCalled();
  });
});

describe('NotesIndex - 工具函数', () => {
  it('应该正确获取颜色样式', () => {
    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    expect(wrapper.vm.getColorStyle('red')).toBe('#f5222d');
    expect(wrapper.vm.getColorStyle('blue')).toBe('#1890ff');
    expect(wrapper.vm.getColorStyle('invalid')).toBe('#1890ff');
  });
});

describe('NotesIndex - 错误处理', () => {
  it('应该处理删除失败', async () => {
    const { deleteNote } = await import('@/service/api/notes');
    deleteNote.mockRejectedValue(new Error('删除失败'));

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleDelete({ id: 1 });
    } catch {}
    expect(deleteNote).toHaveBeenCalled();
  });

  it('应该处理编辑加载失败', async () => {
    const { fetchNoteDetail } = await import('@/service/api/notes');
    fetchNoteDetail.mockRejectedValue(new Error('加载失败'));

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleEdit({ id: 1 });
    } catch {}
    expect(fetchNoteDetail).toHaveBeenCalled();
  });

  it('应该处理保存失败', async () => {
    const { createNote } = await import('@/service/api/notes');
    createNote.mockRejectedValue(new Error('保存失败'));

    const wrapper = mount(NotesIndex, {
      global: {
        stubs: {
          'n-space': true,
          'n-card': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-data-table': true,
          'n-spin': true,
          'n-empty': true,
          'n-modal': true
        }
      }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleSaveNote({ title: '笔记', content: '内容', labels: [] });
    } catch {}
    expect(createNote).toHaveBeenCalled();
  });
});
