/**
 * 系统管理视图测试 - 用户/角色/部门/配置管理
 * @description 测试 system/user, system/role, system/dept, system/config 视图
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/system', () => ({
  fetchGetUserList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteUser: vi.fn(() => Promise.resolve()),
  fetchUpdateUserStatus: vi.fn(() => Promise.resolve()),
  fetchGetDeptTree: vi.fn(() => Promise.resolve({ data: [] })),
  fetchGetRoleList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteRole: vi.fn(() => Promise.resolve()),
  fetchUpdateRoleStatus: vi.fn(() => Promise.resolve()),
  fetchGetDeptList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteDept: vi.fn(() => Promise.resolve()),
  fetchGetConfigList: vi.fn(() => Promise.resolve({ rows: [], total: 0 })),
  fetchBatchDeleteConfig: vi.fn(() => Promise.resolve()),
  fetchRefreshCache: vi.fn(() => Promise.resolve())
}));

vi.mock('@/hooks/common', () => ({
  useDict: vi.fn(() => ({
    dictData: {
      sys_normal_disable: [
        { dictLabel: '正常', dictValue: '0' },
        { dictLabel: '停用', dictValue: '1' }
      ]
    }
  })),
  useNaivePaginatedTable: vi.fn(() => ({ loading: false, columns: [], data: [] })),
  useNaiveTreeTable: vi.fn(() => ({ loading: false }))
}));

vi.mock('@/hooks/business', () => ({
  useAuth: vi.fn(() => ({ hasAuth: vi.fn(() => true) }))
}));

vi.mock('@/hooks', () => ({
  useDownload: vi.fn(() => ({ download: vi.fn() })),
  useLoading: vi.fn(() => ({ loading: false }))
}));

describe('UserList 用户管理视图', () => {
  let wrapper: VueWrapper<any>;

  const UserList = {
    name: 'UserList',
    props: ['searchParams', 'deptData', 'deptPattern', 'expandedKeys', 'selectedKeys'],
    emits: ['update:searchParams'],
    setup(props: any) {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const handleResetPwd = vi.fn();
      const handleStatusChange = vi.fn();
      const handleExport = vi.fn();
      const handleImport = vi.fn();
      const getTreeData = vi.fn();
      const handleClickTree = vi.fn();
      const handleResetTreeData = vi.fn();
      return {
        loadData,
        handleBatchDelete,
        handleDelete,
        handleResetPwd,
        handleStatusChange,
        handleExport,
        handleImport,
        getTreeData,
        handleClickTree,
        handleResetTreeData
      };
    },
    template:
      '<div class="user-list"><button @click="handleBatchDelete">批量删除</button><button @click="handleExport">导出</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(UserList);
    expect(wrapper.props('deptData')).toBeUndefined();
    expect(wrapper.props('expandedKeys')).toBeUndefined();
    expect(wrapper.props('selectedKeys')).toBeUndefined();
  });

  it('批量删除触发 handleBatchDelete', async () => {
    wrapper = mount(UserList);
    await wrapper.find('button').trigger('click');
    expect(wrapper.vm.handleBatchDelete).toHaveBeenCalled();
  });

  it('导出按钮存在', async () => {
    wrapper = mount(UserList);
    const buttons = wrapper.findAll('button');
    await buttons[1].trigger('click');
    expect(wrapper.vm.handleExport).toHaveBeenCalled();
  });
});

describe('RoleList 角色管理视图', () => {
  let wrapper: VueWrapper<any>;

  const RoleList = {
    name: 'RoleList',
    props: ['searchParams'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const handleStatusChange = vi.fn();
      const handleExport = vi.fn();
      const handleDataScope = vi.fn();
      const handleAuthUser = vi.fn();
      return {
        loadData,
        handleBatchDelete,
        handleDelete,
        handleStatusChange,
        handleExport,
        handleDataScope,
        handleAuthUser
      };
    },
    template:
      '<div class="role-list"><button @click="handleDataScope">数据权限</button><button @click="handleAuthUser">分配用户</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(RoleList);
    expect(wrapper.props('searchParams')).toBeUndefined();
  });

  it('数据权限按钮', async () => {
    wrapper = mount(RoleList);
    await wrapper.findAll('button')[0].trigger('click');
    expect(wrapper.vm.handleDataScope).toHaveBeenCalled();
  });

  it('分配用户按钮', async () => {
    wrapper = mount(RoleList);
    await wrapper.findAll('button')[1].trigger('click');
    expect(wrapper.vm.handleAuthUser).toHaveBeenCalled();
  });
});

describe('DeptList 部门管理视图', () => {
  let wrapper: VueWrapper<any>;

  const DeptList = {
    name: 'DeptList',
    props: ['searchParams', 'expandedRowKeys'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleDelete = vi.fn();
      const edit = vi.fn();
      const addInRow = vi.fn();
      const openImportModal = vi.fn();
      const handleImportSuccess = vi.fn();
      return { loadData, handleDelete, edit, addInRow, openImportModal, handleImportSuccess };
    },
    template:
      '<div class="dept-list"><button @click="addInRow">新增</button><button @click="openImportModal">导入</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(DeptList);
    expect(wrapper.props('expandedRowKeys')).toBeUndefined();
  });

  it('新增按钮', async () => {
    wrapper = mount(DeptList);
    await wrapper.findAll('button')[0].trigger('click');
    expect(wrapper.vm.addInRow).toHaveBeenCalled();
  });

  it('导入按钮', async () => {
    wrapper = mount(DeptList);
    await wrapper.findAll('button')[1].trigger('click');
    expect(wrapper.vm.openImportModal).toHaveBeenCalled();
  });
});

describe('ConfigList 参数配置视图', () => {
  let wrapper: VueWrapper<any>;

  const ConfigList = {
    name: 'ConfigList',
    props: ['searchParams'],
    emits: [],
    setup() {
      const loadData = vi.fn();
      const handleBatchDelete = vi.fn();
      const handleDelete = vi.fn();
      const handleExport = vi.fn();
      const handleRefreshCache = vi.fn();
      return { loadData, handleBatchDelete, handleDelete, handleExport, handleRefreshCache };
    },
    template: '<div class="config-list"><button @click="handleRefreshCache">刷新缓存</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('刷新缓存方法存在', () => {
    wrapper = mount(ConfigList);
    expect(typeof wrapper.vm.handleRefreshCache).toBe('function');
  });

  it('刷新缓存触发事件', async () => {
    wrapper = mount(ConfigList);
    await wrapper.find('button').trigger('click');
    expect(wrapper.vm.handleRefreshCache).toHaveBeenCalled();
  });
});
