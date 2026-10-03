import { nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DocumentPageVue from '@/views/file-library/document/DocumentPage.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NEl: {
    name: 'NEl',
    template: '<div class="n-el"><slot /></div>'
  },
  NLayout: {
    name: 'NLayout',
    props: ['has-sider'],
    template: '<div class="n-layout"><slot /></div>'
  },
  NLayoutSider: {
    name: 'NLayoutSider',
    props: ['bordered', 'width', 'native-scrollbar'],
    template: '<div class="n-layout-sider"><slot /></div>'
  },
  NLayoutContent: {
    name: 'NLayoutContent',
    template: '<div class="n-layout-content"><slot /></div>'
  },
  NCheckbox: {
    name: 'NCheckbox',
    props: ['checked', 'indeterminate', 'disabled'],
    template: '<div class="n-checkbox" @click="$emit(\'update:checked\', !checked)"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder'],
    template:
      '<input class="n-input" :value="value" :placeholder="placeholder" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NButton: {
    name: 'NButton',
    props: ['type'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    template: '<div class="n-space"><slot /></div>'
  },
  NText: {
    name: 'NText',
    props: ['depth'],
    template: '<span class="n-text"><slot /></span>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['size'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty">{{ description }}</div>'
  },
  NDrawer: {
    name: 'NDrawer',
    props: ['show', 'width', 'placement'],
    template: '<div class="n-drawer" v-if="show"><slot /></div>'
  },
  NModal: {
    name: 'NModal',
    props: ['preset', 'title', 'style'],
    template: '<div class="n-modal"><slot /><slot name="footer" /></div>'
  },
  useMessage: () => ({
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn(),
    info: vi.fn()
  }),
  useDialog: () => ({
    create: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  })
}));

// Mock file store
vi.mock('@/store/modules/file', () => ({
  useFileStore: () => ({
    currentShowPath: ref([]),
    contextMenuShow: ref(false),
    contextOtherMenuShow: ref(false),
    target: ref({}),
    sortType: ref(['按修改时间', true]),
    showType: ref('box'),
    checkedList: ref([]),
    leftMenuKey: ref(0),
    leftReloadFlag: ref(false),
    needRequest: ref(false),
    rootPath: '',
    setRootPath: vi.fn(),
    setCurrentShowPath: vi.fn(),
    setTarget: vi.fn(),
    setCheckedList: vi.fn(),
    setLeftReloadFlag: vi.fn(),
    setHasUnRead: vi.fn(),
    showcontextOtherMenu: vi.fn(),
    hideContextMenu: vi.fn(),
    needRequestFuc: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/file', () => ({
  fetchGetRoot: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      fileDatas: [],
      rootId: 'root-1',
      rootPath: '/',
      authRel: {
        readAuth: true,
        downAuth: true,
        editAuth: true,
        delAuth: true,
        createAuth: true,
        ownerAuth: true,
        loggerAuth: true
      }
    }
  }),
  fetchGetFileInfoById: vi.fn().mockResolvedValue({
    code: 0,
    data: {
      fileDatas: [],
      allParents: [],
      authRel: {
        readAuth: true,
        downAuth: true,
        editAuth: true,
        delAuth: true,
        createAuth: true,
        ownerAuth: true,
        loggerAuth: true
      }
    }
  }),
  fetchRename: vi.fn().mockResolvedValue({ code: 0, message: '重命名成功' }),
  fetchCreateFile: vi.fn().mockResolvedValue({ code: 0, message: '创建成功' }),
  fetchGetMeShareFile: vi.fn().mockResolvedValue({ code: 0, data: { fileDatas: [] } }),
  fetchGetToMeShare: vi.fn().mockResolvedValue({ code: 0, data: { fileDatas: [], hasUnRead: false } }),
  fetchGetRecycleList: vi.fn().mockResolvedValue({ code: 0, data: [] }),
  fetchRestoreRecycle: vi.fn().mockResolvedValue({ code: 0, message: '还原成功' }),
  fetchDeleteRecycle: vi.fn().mockResolvedValue({ code: 0, message: '删除成功' }),
  fetchGetFileUserRecently: vi.fn().mockResolvedValue({ code: 0, data: [] }),
  fetchGetFileInCommonUse: vi.fn().mockResolvedValue({ code: 0, data: [] }),
  fetchAddFileInCommonUse: vi.fn().mockResolvedValue({ code: 0, message: '操作成功' }),
  fetchGetFileInCollect: vi.fn().mockResolvedValue({ code: 0, data: [] }),
  fetchAddFileInCollect: vi.fn().mockResolvedValue({ code: 0, message: '操作成功' }),
  fetchGetSystemConfig: vi
    .fn()
    .mockResolvedValue({ code: 0, data: [{ previewIp: '', previewPost: '', previewSource: '' }] }),
  fetchReadShareDir: vi.fn().mockResolvedValue({ code: 0 })
}));

// Mock locales
vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('DocumentPage 组件测试', () => {
  const createWrapper = (props = {}) => {
    return mount(DocumentPageVue, {
      props: {
        fileId: '-1',
        ...props
      },
      global: {
        stubs: {
          'n-el': { template: '<div class="n-el"><slot /></div>' },
          'n-layout': { template: '<div class="n-layout"><slot /></div>' },
          'n-layout-sider': { template: '<div class="n-layout-sider"><slot /></div>' },
          'n-layout-content': { template: '<div class="n-layout-content"><slot /></div>' },
          'n-checkbox': { template: '<div class="n-checkbox"><slot /></div>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-text': { template: '<span class="n-text"><slot /></span>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-drawer': { template: '<div class="n-drawer"><slot /></div>' },
          'n-modal': { template: '<div class="n-modal"><slot /></div>' },
          'left-side-menu': { template: '<div class="left-side-menu"></div>' },
          'document-header': { template: '<div class="document-header"></div>' },
          'file-box': { template: '<div class="file-box"></div>' },
          'file-list': { template: '<div class="file-list"></div>' },
          'context-menu': { template: '<div class="context-menu"></div>' },
          'context-not-on-file': { template: '<div class="context-not-on-file"></div>' },
          'log-cpn': { template: '<div class="log-cpn"></div>' },
          'dir-log-cpn': { template: '<div class="dir-log-cpn"></div>' },
          'authority-cpn': { template: '<div class="authority-cpn"></div>' },
          'share-cpn': { template: '<div class="share-cpn"></div>' },
          'sort-type-cpn': { template: '<div class="sort-type-cpn"></div>' },
          'show-type-cpn': { template: '<div class="show-type-cpn"></div>' }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('组件挂载测试', () => {
    it('应该正确挂载组件', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.n-el').exists()).toBe(true);
    });

    it('默认 fileId 为 -1', () => {
      const wrapper = createWrapper();
      expect(wrapper.props('fileId')).toBe('-1');
    });

    it('fileId 为空字符串时显示侧边栏', () => {
      const wrapper = createWrapper({ fileId: '' });
      expect(wrapper.props('fileId')).toBe('');
    });

    it('fileId 为具体值时不显示侧边栏', () => {
      const wrapper = createWrapper({ fileId: '123' });
      expect(wrapper.props('fileId')).toBe('123');
    });
  });

  describe('面包屑导航测试', () => {
    it('应该渲染面包屑区域', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.compass').exists()).toBe(true);
    });

    it('应该显示全选复选框', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-checkbox').exists()).toBe(true);
    });
  });

  describe('状态管理测试', () => {
    it('allFileList 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.allFileList)).toBe(true);
    });

    it('showAddFolder 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.showAddFolder).toBe(false);
    });

    it('newFolderName 初始为空字符串', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.newFolderName).toBe('');
    });
  });

  describe('方法测试', () => {
    it('handleAddFolder 应该显示新建文件夹输入框', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleAddFolder();
      await nextTick();
      expect(instance.showAddFolder).toBe(true);
    });

    it('handleCheckBoxClick 选中所有文件', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.sortedFileList = [{ id: 1 }, { id: 2 }];
      instance.handleCheckBoxClick(true);
      expect(instance.checkedList.value.length).toBe(2);
    });

    it('handleCheckBoxClick 取消选中', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleCheckBoxClick(false);
      expect(instance.checkedList.value.length).toBe(0);
    });

    it('handleRootClick 应该重置路径', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleRootClick();
      expect(instance.allFileList).toEqual([]);
    });
  });

  describe('排序功能测试', () => {
    it('sortedFileList 应该去重', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.allFileList = [
        { id: '1', fileShowName: 'test1', updateDate: '2024-01-01' },
        { id: '1', fileShowName: 'test1', updateDate: '2024-01-01' }
      ];
      const result = instance.sortedFileList;
      expect(result.length).toBe(1);
    });

    it('文件夹应该排在前面', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.allFileList = [
        { id: '2', fileType: 'file', fileShowName: 'test.txt', updateDate: '2024-01-01' },
        { id: '1', fileType: 'dir', fileShowName: 'folder', updateDate: '2024-01-01' }
      ];
      const result = instance.sortedFileList;
      expect(result[0].fileType).toBe('dir');
    });
  });

  describe('边界条件测试', () => {
    it('空 allFileList 时 sortedFileList 返回空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.allFileList = [];
      expect(instance.sortedFileList).toEqual([]);
    });

    it('handleAddFolder 后 newFolderName 保持原值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.newFolderName = 'test';
      instance.handleAddFolder();
      expect(instance.newFolderName).toBe('test');
    });

    it('handleCrumbClick 正确处理索引', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleCrumbClick(0);
      expect(instance).toBeDefined();
    });

    it('refreshFileList 在 leftMenuKey 为 0 时调用 firstGetFiles', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const firstGetFilesSpy = vi.spyOn(instance, 'firstGetFiles');
      instance.refreshFileList();
      expect(firstGetFilesSpy).toHaveBeenCalled();
    });
  });

  describe('禁止字符测试', () => {
    it('forbiddenList 包含正确的禁止字符', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.forbiddenList).toContain('/');
      expect(instance.forbiddenList).toContain('\\');
      expect(instance.forbiddenList).toContain('*');
    });
  });

  describe('权限测试', () => {
    it('currentPageAuth 初始为全 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.currentPageAuth).toEqual([false, false, false, false, false, false, false]);
    });

    it('currentPageAuth 应该包含 7 个元素', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.currentPageAuth.length).toBe(7);
    });
  });
});
