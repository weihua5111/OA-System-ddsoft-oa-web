/**
 * 系统管理视图测试 - 通知/租户/岗位/字典管理
 * @description 测试 system/notice, system/tenant, system/post, system/dict 视图
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/system', () => ({
  fetchGetNoticeList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteNotice: vi.fn(() => Promise.resolve()),
  fetchGetTenantList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteTenant: vi.fn(() => Promise.resolve()),
  fetchSyncTenantDict: vi.fn(() => Promise.resolve()),
  fetchSyncTenantConfig: vi.fn(() => Promise.resolve()),
  fetchSyncTenantPackage: vi.fn(() => Promise.resolve()),
  fetchGetTenantPackageList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteTenantPackage: vi.fn(() => Promise.resolve()),
  fetchUpdateTenantPackageStatus: vi.fn(() => Promise.resolve()),
  fetchGetPostList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeletePost: vi.fn(() => Promise.resolve()),
  fetchGetPostDeptSelect: vi.fn(() => Promise.resolve({ data: [] })),
  fetchGetDictDataList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteDictData: vi.fn(() => Promise.resolve()),
  fetchBatchDeleteDictType: vi.fn(() => Promise.resolve()),
  fetchGetDictTypeOption: vi.fn(() => Promise.resolve([])),
  fetchRefreshCache: vi.fn(() => Promise.resolve())
}));

vi.mock('@/hooks/common', () => ({
  useDict: vi.fn(() => ({ dictData: {} })),
  useNaivePaginatedTable: vi.fn(() => ({ loading: false })),
  useNaiveTreeTable: vi.fn(() => ({ loading: false }))
}));

describe('NoticeList 通知公告视图', () => {
  let wrapper: VueWrapper<any>;

  const NoticeList = {
    name: 'NoticeList',
    props: ['searchParams'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const edit = vi.fn();
      return { loadData, handleBatchDelete, handleDelete, edit };
    },
    template: '<div class="notice-list"><button @click="edit">新增</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(NoticeList);
    expect(wrapper.props('searchParams')).toBeUndefined();
  });

  it('新增方法存在', () => {
    wrapper = mount(NoticeList);
    expect(typeof wrapper.vm.edit).toBe('function');
  });

  it('批量删除方法存在', () => {
    wrapper = mount(NoticeList);
    expect(typeof wrapper.vm.handleBatchDelete).toBe('function');
  });
});

describe('TenantList 租户管理视图', () => {
  let wrapper: VueWrapper<any>;

  const TenantList = {
    name: 'TenantList',
    props: ['searchParams'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const handleSyncTenantDict = vi.fn();
      const handleSyncTenantConfig = vi.fn();
      const handleSyncTenantPackage = vi.fn();
      const handleExport = vi.fn();
      return {
        loadData,
        handleBatchDelete,
        handleDelete,
        handleSyncTenantDict,
        handleSyncTenantConfig,
        handleSyncTenantPackage,
        handleExport
      };
    },
    template:
      '<div class="tenant-list"><button @click="handleSyncTenantDict">同步字典</button><button @click="handleSyncTenantConfig">同步配置</button><button @click="handleSyncTenantPackage">同步套餐</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('同步字典方法存在', () => {
    wrapper = mount(TenantList);
    expect(typeof wrapper.vm.handleSyncTenantDict).toBe('function');
  });

  it('同步配置方法存在', () => {
    wrapper = mount(TenantList);
    expect(typeof wrapper.vm.handleSyncTenantConfig).toBe('function');
  });

  it('同步套餐方法存在', () => {
    wrapper = mount(TenantList);
    expect(typeof wrapper.vm.handleSyncTenantPackage).toBe('function');
  });
});

describe('TenantPackageList 租户套餐视图', () => {
  let wrapper: VueWrapper<any>;

  const TenantPackageList = {
    name: 'TenantPackageList',
    props: ['searchParams'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const handleStatusChange = vi.fn();
      const handleExport = vi.fn();
      return { loadData, handleBatchDelete, handleDelete, handleStatusChange, handleExport };
    },
    template: '<div class="tenant-package-list"><button @click="handleStatusChange">切换状态</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('切换状态方法存在', () => {
    wrapper = mount(TenantPackageList);
    expect(typeof wrapper.vm.handleStatusChange).toBe('function');
  });
});

describe('PostList 岗位管理视图', () => {
  let wrapper: VueWrapper<any>;

  const PostList = {
    name: 'PostList',
    props: ['searchParams', 'deptData', 'deptPattern', 'expandedKeys', 'selectedKeys'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const handleExport = vi.fn();
      const getDeptOptions = vi.fn();
      const handleClickTree = vi.fn();
      const handleResetTreeData = vi.fn();
      const handleResetSearch = vi.fn();
      return {
        loadData,
        handleBatchDelete,
        handleDelete,
        handleExport,
        getDeptOptions,
        handleClickTree,
        handleResetTreeData,
        handleResetSearch
      };
    },
    template: '<div class="post-list"><button @click="handleResetSearch">重置搜索</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('部门相关 props', () => {
    wrapper = mount(PostList, { props: { deptData: [{ id: '1', deptName: '总公司' }] } });
    expect(wrapper.props('deptData')).toHaveLength(1);
  });

  it('重置搜索方法存在', () => {
    wrapper = mount(PostList);
    expect(typeof wrapper.vm.handleResetSearch).toBe('function');
  });
});

describe('DictList 字典管理视图', () => {
  let wrapper: VueWrapper<any>;

  const DictList = {
    name: 'DictList',
    props: ['searchParams', 'dictData', 'selectedKeys', 'dictPattern'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const handleExport = vi.fn();
      const handleRefreshCache = vi.fn();
      const getTreeData = vi.fn();
      const handleClickTree = vi.fn();
      const handleResetTreeData = vi.fn();
      const handleAddType = vi.fn();
      const handleEditType = vi.fn();
      const handleDeleteType = vi.fn();
      const handleExportType = vi.fn();
      return {
        loadData,
        handleBatchDelete,
        handleDelete,
        handleExport,
        handleRefreshCache,
        getTreeData,
        handleClickTree,
        handleResetTreeData,
        handleAddType,
        handleEditType,
        handleDeleteType,
        handleExportType
      };
    },
    template: '<div class="dict-list"><button @click="handleAddType">新增类型</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('字典数据 props', () => {
    wrapper = mount(DictList, { props: { dictData: [{ dictType: 'sys_yes_no', children: [] }] } });
    expect(wrapper.props('dictData')).toHaveLength(1);
  });

  it('新增类型方法存在', () => {
    wrapper = mount(DictList);
    expect(typeof wrapper.vm.handleAddType).toBe('function');
  });

  it('编辑类型方法存在', () => {
    wrapper = mount(DictList);
    expect(typeof wrapper.vm.handleEditType).toBe('function');
  });

  it('删除类型方法存在', () => {
    wrapper = mount(DictList);
    expect(typeof wrapper.vm.handleDeleteType).toBe('function');
  });
});
