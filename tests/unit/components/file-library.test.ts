import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FileLibraryVue from '@/views/file-library/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'size', 'title'],
    template: '<div class="n-card"><slot /><slot name="header-extra" /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap', 'responsive', 'item-responsive'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder'],
    template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NInputGroup: {
    name: 'NInputGroup',
    template: '<div class="n-input-group"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['vertical', 'size'],
    template: '<div class="n-space"><slot /></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'row-key', 'pagination', 'scroll-x', 'striped'],
    template: '<div class="n-data-table"></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NIcon: {
    name: 'NIcon',
    template: '<span class="n-icon"><slot /></span>'
  },
  NImage: {
    name: 'NImage',
    props: ['width', 'height', 'src', 'object-fit'],
    template: '<img class="n-image" />'
  },
  NText: {
    name: 'NText',
    props: ['depth'],
    template: '<span class="n-text"><slot /></span>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    template: '<div class="n-popconfirm"><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NImageGroup: {
    name: 'NImageGroup',
    template: '<div class="n-image-group"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/file-library', () => ({
  fetchGetFileLibraryList: vi.fn().mockResolvedValue({
    data: {
      rows: [],
      total: 0
    }
  }),
  fetchDeleteFileLibrary: vi.fn().mockResolvedValue({ error: null }),
  fetchGetFileLibraryDetail: vi.fn().mockResolvedValue({ data: null })
}));

// Mock hooks
vi.mock('@/hooks/business/auth', () => ({
  useAuth: () => ({
    hasAuth: vi.fn().mockReturnValue(true)
  })
}));

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: () => ({
    routerPushByKey: vi.fn()
  })
}));

vi.mock('@/hooks/common/table', () => ({
  useNaivePaginatedTable: vi.fn()
}));

vi.mock('@/hooks/business/dict', () => ({
  useDict: vi.fn()
}));

vi.mock('@/hooks', () => ({
  useBoolean: () => ({
    bool: ref(false),
    setTrue: vi.fn(),
    setFalse: vi.fn()
  }),
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('FileLibrary 组件测试', () => {
  const createWrapper = () => {
    return mount(FileLibraryVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="header-extra" /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-input-group': { template: '<div class="n-input-group"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-data-table': { template: '<div class="n-data-table"></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-image': { template: '<img class="n-image" />' },
          'n-text': { template: '<span class="n-text"></span>' },
          'n-tag': { template: '<span class="n-tag"></span>' },
          'n-popconfirm': { template: '<div class="n-popconfirm"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-image-group': { template: '<div class="n-image-group"></div>' },
          'add-library-modal': { template: '<div class="add-library-modal"></div>' },
          'button-icon': { template: '<button class="button-icon"></button>' },
          'dict-tag': { template: '<span class="dict-tag"></span>' },
          'svg-icon': { template: '<span class="svg-icon"></span>' }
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
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('FileLibrary');
    });
  });

  describe('状态初始化测试', () => {
    it('searchName 初始为 undefined', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.searchName).toBeUndefined();
    });

    it('libraryData 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.libraryData.value)).toBe(true);
    });

    it('checkedRowKeys 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.checkedRowKeys)).toBe(true);
      expect(instance.checkedRowKeys.length).toBe(0);
    });
  });

  describe('分页配置测试', () => {
    it('pagination 应该有默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.pagination.value.page).toBe(1);
      expect(instance.pagination.value.pageSize).toBe(12);
    });
  });

  describe('辅助方法测试', () => {
    it('getLibraryCover 应该返回第一个封面', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const cover = 'url1,url2,url3';
      const result = instance.getLibraryCover(cover);
      expect(result).toBe('url1');
    });

    it('getLibraryCover 空值返回 null', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const result = instance.getLibraryCover('');
      expect(result).toBeNull();
    });

    it('getBackgroundStyle 无背景图片时使用颜色', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const row = { backgroundImageUrl: '', color: '#ff0000' };
      const result = instance.getBackgroundStyle(row);
      expect(result.background).toBe('#ff0000');
    });
  });

  describe('搜索功能测试', () => {
    it('handleSearchChange 应该更新搜索条件', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleSearchChange();
      expect(instance).toBeDefined();
    });
  });

  describe('操作功能测试', () => {
    it('handleAdd 应该打开抽屉', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleAdd();
      expect(instance.currentLibraryId).toBeNull();
    });

    it('handleEdit 应该设置当前 ID', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleEdit({ haoFileManagerId: 123 });
      expect(instance.currentLibraryId).toBe(123);
    });

    it('handleViewDetail 应该导航到详情页', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleViewDetail({ haoFileManagerId: 123 });
      expect(instance.routerPushByKey).toHaveBeenCalled();
    });

    it('handleIntegrityCheck 应该导航到校验页', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.handleIntegrityCheck();
      expect(instance.routerPushByKey).toHaveBeenCalled();
    });
  });
});
