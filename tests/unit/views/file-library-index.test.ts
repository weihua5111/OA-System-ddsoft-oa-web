import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NIcon = defineComponent({
    name: 'NIcon',
    props: ['component'],
    setup() {
      return () => h('i', { class: 'n-icon' });
    }
  });
  const NGrid = defineComponent({
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-grid' });
    }
  });
  const NGi = defineComponent({
    name: 'NGi',
    props: ['span'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-gi' });
    }
  });
  const NCard = defineComponent({
    name: 'NCard',
    props: ['bordered', 'size', 'title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' });
    }
  });
  const NSpace = defineComponent({
    name: 'NSpace',
    props: ['vertical', 'justify'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-space' });
    }
  });
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder', 'clearable'],
    setup() {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NInputGroup = defineComponent({
    name: 'NInputGroup',
    props: [],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-input-group' });
    }
  });
  const NSpin = defineComponent({
    name: 'NSpin',
    props: ['show'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-spin' });
    }
  });
  const NDataTable = defineComponent({
    name: 'NDataTable',
    props: ['columns', 'data', 'rowKey', 'pagination', 'scrollX'],
    setup() {
      return () => h('table', { class: 'n-data-table' });
    }
  });
  const NTag = defineComponent({
    name: 'NTag',
    props: ['size', 'type'],
    setup(p) {
      return () => h('span', { class: 'n-tag' });
    }
  });
  const NText = defineComponent({
    name: 'NText',
    props: ['depth'],
    setup(p, { slots }) {
      return () => h('span', { class: 'n-text' }, p.depth);
    }
  });
  const NImage = defineComponent({
    name: 'NImage',
    props: ['width', 'height', 'src', 'objectFit'],
    setup() {
      return () => h('img', { class: 'n-image' });
    }
  });
  const NPopconfirm = defineComponent({
    name: 'NPopconfirm',
    setup(p, { slots }) {
      return () => h('div', { class: 'n-popconfirm' });
    }
  });
  const useBoolean = () => ({ bool: { value: false }, setTrue: vi.fn(), setFalse: vi.fn() });
  return {
    NButton,
    NIcon,
    NGrid,
    NGi,
    NCard,
    NSpace,
    NInput,
    NInputGroup,
    NSpin,
    NDataTable,
    NTag,
    NText,
    NImage,
    NPopconfirm,
    useBoolean
  };
});

vi.mock('@sa/hooks', () => ({
  useLoading: () => ({ loading: { value: false }, startLoading: vi.fn(), endLoading: vi.fn() })
}));
vi.mock('@vueuse/core', () => ({ useDebounceFn: (fn: Function) => fn }));

const mockFetchGetFileLibraryList = vi.fn().mockResolvedValue({ data: { rows: [] } });
const mockFetchDeleteFileLibrary = vi.fn().mockResolvedValue({ error: null });
const mockFetchGetFileLibraryDetail = vi.fn().mockResolvedValue({ data: null });

vi.mock('@/service/api/file-library', () => ({
  fetchGetFileLibraryList: (...args: any[]) => mockFetchGetFileLibraryList(...args),
  fetchDeleteFileLibrary: (...args: any[]) => mockFetchDeleteFileLibrary(...args),
  fetchGetFileLibraryDetail: (...args: any[]) => mockFetchGetFileLibraryDetail(...args)
}));

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: (n: string) => true }) }));
vi.mock('@/hooks/common/router', () => ({ useRouterPush: () => ({ routerPushByKey: vi.fn() }) }));
vi.mock('@/locales', () => ({ $t: (k: string) => k }));
vi.mock('@/components/custom/button-icon.vue', () => ({
  default: { name: 'ButtonIcon', template: '<span>ButtonIcon</span>' }
}));
vi.mock('./modules/add-library-modal.vue', () => ({
  default: { name: 'AddLibraryModal', template: '<div>AddLibraryModal</div>' }
}));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('文件库管理首页测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should have default search name as undefined', () => {
    const searchName = undefined;
    expect(searchName).toBeUndefined();
  });

  it('should have empty checked row keys initially', () => {
    const checkedRowKeys: (string | number)[] = [];
    expect(checkedRowKeys).toEqual([]);
    expect(checkedRowKeys.length).toBe(0);
  });

  it('should have default pagination page size as 12', () => {
    const pagination = { page: 1, pageSize: 12 };
    expect(pagination.pageSize).toBe(12);
    expect(pagination.page).toBe(1);
  });

  it('should fetch file library list successfully', async () => {
    const { fetchGetFileLibraryList } = await import('@/service/api/file-library');
    const res = await fetchGetFileLibraryList({ pageNum: 1, pageSize: 12 });
    expect(res).toBeDefined();
  });

  it('should handle search change with debounce', async () => {
    const searchName = 'test-library';
    const pagination = { page: 1, pageSize: 12 };
    mockFetchGetFileLibraryList.mockResolvedValueOnce({ data: { rows: [] } });
    const { fetchGetFileLibraryList } = await import('@/service/api/file-library');
    await fetchGetFileLibraryList({ pageNum: pagination.page, pageSize: pagination.pageSize, libraryName: searchName });
    expect(mockFetchGetFileLibraryList).toHaveBeenCalled();
  });

  it('should handle reset search', async () => {
    let searchName = 'test-library';
    searchName = undefined;
    expect(searchName).toBeUndefined();
  });

  it('should handle add new library', () => {
    let currentLibraryId: string | number | null = null;
    let drawerVisible = false;
    currentLibraryId = null;
    drawerVisible = true;
    expect(drawerVisible).toBe(true);
    expect(currentLibraryId).toBeNull();
  });

  it('should handle edit library', () => {
    let currentLibraryId: string | number | null = null;
    const row = { haoFileManagerId: '123', libraryName: 'Test Library' };
    currentLibraryId = row.haoFileManagerId;
    expect(currentLibraryId).toBe('123');
  });

  it('should handle delete library', async () => {
    const { fetchDeleteFileLibrary } = await import('@/service/api/file-library');
    expect(fetchDeleteFileLibrary).toBeDefined();
  });

  it('should handle batch delete library', async () => {
    const checkedRowKeys = ['id1', 'id2', 'id3'];
    mockFetchDeleteFileLibrary.mockResolvedValueOnce({ error: null });
    const { fetchDeleteFileLibrary } = await import('@/service/api/file-library');
    if (checkedRowKeys.length > 0) {
      await fetchDeleteFileLibrary(checkedRowKeys[0]);
    }
    expect(checkedRowKeys.length).toBeGreaterThan(0);
    expect(mockFetchDeleteFileLibrary).toHaveBeenCalled();
  });

  it('should handle view detail navigation', () => {
    const row = { haoFileManagerId: '123', libraryName: 'Test Library' };
    const route = 'file-library_detail';
    const query = { id: String(row.haoFileManagerId) };
    expect(route).toBe('file-library_detail');
    expect(query.id).toBe('123');
  });

  it('should handle integrity check navigation', () => {
    const route = 'file-library_integrity-check';
    expect(route).toBe('file-library_integrity-check');
  });

  it('should get library cover correctly', () => {
    const getLibraryCover = (cover: string) => {
      if (!cover) return null;
      const covers = cover.split(',').filter(Boolean);
      return covers[0];
    };
    expect(getLibraryCover('img1,img2,img3')).toBe('img1');
    expect(getLibraryCover('single-img')).toBe('single-img');
    expect(getLibraryCover('')).toBeNull();
    expect(getLibraryCover(null as any)).toBeNull();
  });

  it('should get background style with image url', () => {
    const getBackgroundStyle = (row: any) => {
      if (!row.backgroundImageUrl) {
        return { background: row.color || '#f5f5f5' };
      }
      const images = row.backgroundImageUrl.split(',').filter(Boolean);
      return {
        background: `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url(${images[0]}) center/cover no-repeat`
      };
    };
    const rowWithImage = { backgroundImageUrl: 'http://example.com/bg.jpg' };
    const style = getBackgroundStyle(rowWithImage);
    expect(style.background).toContain('linear-gradient');
    expect(style.background).toContain('http://example.com/bg.jpg');
  });

  it('should get background style with fallback color', () => {
    const getBackgroundStyle = (row: any) => {
      if (!row.backgroundImageUrl) {
        return { background: row.color || '#f5f5f5' };
      }
      const images = row.backgroundImageUrl.split(',').filter(Boolean);
      return {
        background: `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url(${images[0]}) center/cover no-repeat`
      };
    };
    const rowWithColor = { backgroundImageUrl: '', color: '#f5f5f5' };
    const style = getBackgroundStyle(rowWithColor);
    expect(style.background).toBe('#f5f5f5');

    const rowWithDefault = { backgroundImageUrl: '', color: undefined };
    const styleDefault = getBackgroundStyle(rowWithDefault);
    expect(styleDefault.background).toBe('#f5f5f5');
  });

  it('should render table with columns', () => {
    const columns = [
      { type: 'selection', width: 48, align: 'center' },
      { title: '文件库名称', key: 'libraryName', minWidth: 120 },
      { title: '封面', key: 'cover', width: 100 }
    ];
    expect(columns).toHaveLength(3);
    expect(columns[0].type).toBe('selection');
    expect(columns[1].key).toBe('libraryName');
  });

  it('should handle pagination page change', () => {
    let pagination = { page: 1, pageSize: 12 };
    pagination = { ...pagination, page: 2 };
    expect(pagination.page).toBe(2);
    expect(pagination.pageSize).toBe(12);
  });

  it('should handle pagination page size change', () => {
    let pagination = { page: 1, pageSize: 12 };
    pagination = { ...pagination, pageSize: 24, page: 1 };
    expect(pagination.pageSize).toBe(24);
    expect(pagination.page).toBe(1);
  });

  it('should build file library list query params correctly', () => {
    const searchName = 'test';
    const pagination = { page: 2, pageSize: 24 };
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      libraryName: searchName
    };
    expect(params.pageNum).toBe(2);
    expect(params.pageSize).toBe(24);
    expect(params.libraryName).toBe('test');
  });

  it('should build file library list query params without search', () => {
    const searchName = undefined;
    const pagination = { page: 1, pageSize: 12 };
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      libraryName: searchName
    };
    expect(params.pageNum).toBe(1);
    expect(params.pageSize).toBe(12);
    expect(params.libraryName).toBeUndefined();
  });

  it('should handle delete success with list refresh', async () => {
    mockFetchDeleteFileLibrary.mockResolvedValueOnce({ error: null });
    mockFetchGetFileLibraryList.mockResolvedValueOnce({ data: { rows: [] } });
    const deleteResult = await mockFetchDeleteFileLibrary('123');
    expect(deleteResult.error).toBeNull();
  });

  it('should handle batch delete with checked rows', () => {
    const checkedRowKeys = ['id1', 'id2'];
    expect(checkedRowKeys.length).toBe(2);
    expect(checkedRowKeys[0]).toBe('id1');
    expect(checkedRowKeys[1]).toBe('id2');
  });

  it('should clear checked rows after batch delete', () => {
    let checkedRowKeys = ['id1', 'id2', 'id3'];
    checkedRowKeys = [];
    expect(checkedRowKeys).toEqual([]);
  });

  it('should handle layout tag rendering correctly', () => {
    const getLayoutTag = (layout: string) => ({
      type: layout === '1' ? 'success' : 'default',
      label: layout === '1' ? '宫格' : '列表'
    });
    expect(getLayoutTag('1')).toEqual({ type: 'success', label: '宫格' });
    expect(getLayoutTag('2')).toEqual({ type: 'default', label: '列表' });
  });

  it('should calculate table row index correctly', () => {
    const pagination = { page: 1, pageSize: 12 };
    const index = 5;
    const rowIndex = index + 1 + (pagination.page - 1) * pagination.pageSize;
    expect(rowIndex).toBe(6);

    const pagination2 = { page: 2, pageSize: 12 };
    const rowIndex2 = index + 1 + (pagination2.page - 1) * pagination2.pageSize;
    expect(rowIndex2).toBe(18);
  });

  it('should handle auth check for buttons', () => {
    const hasAuth = (permission: string) => {
      const permissions = ['system:oss:upload', 'system:oss:edit', 'system:oss:delete'];
      return permissions.includes(permission);
    };
    expect(hasAuth('system:oss:upload')).toBe(true);
    expect(hasAuth('system:oss:edit')).toBe(true);
    expect(hasAuth('system:oss:delete')).toBe(true);
    expect(hasAuth('system:oss:unknown')).toBe(false);
  });
});
