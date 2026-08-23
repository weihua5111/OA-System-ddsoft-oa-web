/**
 * 角色管理 API 测试
 * @description 测试 system/role.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetRoleList,
  fetchGetAllRoleList,
  fetchGetRoleDetail,
  fetchCreateRole,
  fetchUpdateRole,
  fetchDeleteRole,
  fetchBatchDeleteRole,
  fetchUpdateRoleStatus,
  fetchGetRoleMenuTreeSelect,
  fetchGetAssignUserList,
  fetchRemoveRoleUser,
  fetchBatchAuthUser,
  fetchGetRoleDeptTree,
  fetchUpdateDataScope,
  fetchGetRoleOptionselect,
  DataScope,
} from '@/service/api/system/role';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetRoleList - 获取角色列表', () => {
  it('should return role list with pagination', async () => {
    const mockData = {
      rows: [
        { roleId: 1, roleName: '管理员', roleKey: 'admin' },
        { roleId: 2, roleName: '普通用户', roleKey: 'user' },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/system/role/list`).reply(200, mockData);

    const result = await fetchGetRoleList({ pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/system/role/list`).reply(200, { rows: [], total: 0 });

    await fetchGetRoleList({ roleName: '管理员', status: '0' });
    expect(mock.history.get[0].params.roleName).toBe('管理员');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/system/role/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchGetRoleList();
    expect(result.data.rows).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/role/list`).reply(500, 'Server error');

    await expect(fetchGetRoleList()).rejects.toThrow();
  });
});

describe('fetchGetAllRoleList - 获取所有角色列表', () => {
  it('should return all roles without pagination', async () => {
    const mockData = [
      { roleId: 1, roleName: '管理员' },
      { roleId: 2, roleName: '普通用户' },
      { roleId: 3, roleName: '访客' },
    ];
    mock.onGet(`${BASE_URL}/system/role/list`).reply(200, mockData);

    const result = await fetchGetAllRoleList();
    expect(result.data).toHaveLength(3);
  });
});

describe('fetchGetRoleDetail - 获取角色详情', () => {
  it('should return role detail', async () => {
    const mockData = {
      roleId: 1,
      roleName: '管理员',
      roleKey: 'admin',
      dataScope: 1,
      menuCheckStrictly: true,
    };
    mock.onGet(`${BASE_URL}/system/role/1`).reply(200, mockData);

    const result = await fetchGetRoleDetail(1);
    expect(result.data.roleName).toBe('管理员');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/system/role/999`).reply(404, 'Not found');

    await expect(fetchGetRoleDetail(999)).rejects.toThrow();
  });
});

describe('fetchCreateRole - 新增角色', () => {
  it('should create role successfully', async () => {
    const mockData = { roleId: 3, roleName: '新角色' };
    mock.onPost(`${BASE_URL}/system/role`).reply(200, mockData);

    const result = await fetchCreateRole({ roleName: '新角色', roleKey: 'new_role' });
    expect(result.data.roleId).toBe(3);
  });

  it('should send complete role data', async () => {
    mock.onPost(`${BASE_URL}/system/role`).reply(200, {});

    await fetchCreateRole({
      roleName: '完整角色',
      roleKey: 'complete',
      roleSort: 1,
      dataScope: DataScope.DEPT,
      menuCheckStrictly: true,
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateRole - 修改角色', () => {
  it('should update role successfully', async () => {
    mock.onPut(`${BASE_URL}/system/role`).reply(200, {});

    await expect(fetchUpdateRole({ roleId: 1, roleName: '已更新' })).resolves.toBeDefined();
  });

  it('should handle update error', async () => {
    mock.onPut(`${BASE_URL}/system/role`).reply(400, 'Validation failed');

    await expect(fetchUpdateRole({ roleId: 1, roleName: '' })).rejects.toThrow();
  });
});

describe('fetchDeleteRole - 删除角色', () => {
  it('should delete role successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/role/1`).reply(200);

    await expect(fetchDeleteRole(1)).resolves.toBeDefined();
  });
});

describe('fetchBatchDeleteRole - 批量删除角色', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/role/1,2,3`).reply(200);

    await expect(fetchBatchDeleteRole([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/system/role/1,2`).reply(200);

    await fetchBatchDeleteRole(['1', '2']);
    expect(mock.history.delete[0].url).toContain('1,2');
  });
});

describe('fetchUpdateRoleStatus - 修改角色状态', () => {
  it('should update status successfully', async () => {
    mock.onPut(`${BASE_URL}/system/role/changeStatus`).reply(200);

    await expect(fetchUpdateRoleStatus({ roleId: 1, status: '0' })).resolves.toBeDefined();
  });
});

describe('fetchGetRoleMenuTreeSelect - 获取角色菜单权限', () => {
  it('should return menu tree select', async () => {
    const mockData = {
      checkedKeys: [1, 2, 3],
      menus: [
        { menuId: 1, menuName: '系统管理', children: [{ menuId: 2, menuName: '用户管理' }] },
      ],
    };
    mock.onGet(`${BASE_URL}/system/menu/roleMenuTreeselect/1`).reply(200, mockData);

    const result = await fetchGetRoleMenuTreeSelect(1);
    expect(result.data.checkedKeys).toHaveLength(3);
  });
});

describe('fetchGetAssignUserList - 获取角色已分配用户列表', () => {
  it('should return assigned user list', async () => {
    const mockData = {
      rows: [
        { userId: 1, userName: '张三', deptName: '技术部' },
        { userId: 2, userName: '李四', deptName: '技术部' },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/system/role/authUser/allocatedList`).reply(200, mockData);

    const result = await fetchGetAssignUserList({ roleId: 1, pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });
});

describe('fetchRemoveRoleUser - 取消授权用户', () => {
  it('should remove user successfully', async () => {
    mock.onPut(`${BASE_URL}/system/role/authUser/cancel`).reply(200);

    await expect(fetchRemoveRoleUser({ roleId: 1, userId: 2 })).resolves.toBeDefined();
  });
});

describe('fetchBatchAuthUser - 批量选择用户授权', () => {
  it('should batch auth user successfully', async () => {
    mock.onPut(`${BASE_URL}/system/role/authUser/selectAll`).reply(200);

    await expect(fetchBatchAuthUser({ roleId: 1, userIds: [3, 4, 5] })).resolves.toBeDefined();
  });

  it('should send comma-separated user ids', async () => {
    mock.onPut(`${BASE_URL}/system/role/authUser/selectAll`).reply(200);

    await fetchBatchAuthUser({ roleId: 1, userIds: [3, 4] });
    expect(mock.history.put[0].params.userIds).toContain('3');
  });
});

describe('fetchGetRoleDeptTree - 获取角色部门树', () => {
  it('should return dept tree', async () => {
    const mockData = {
      checkedKeys: [1, 2],
      depts: [
        { deptId: 1, deptName: '总公司', children: [{ deptId: 2, deptName: '分公司' }] },
      ],
    };
    mock.onGet(`${BASE_URL}/system/role/deptTree/1`).reply(200, mockData);

    const result = await fetchGetRoleDeptTree(1);
    expect(result.data.checkedKeys).toHaveLength(2);
  });
});

describe('fetchUpdateDataScope - 修改数据权限', () => {
  it('should update data scope successfully', async () => {
    mock.onPut(`${BASE_URL}/system/role/dataScope`).reply(200);

    await expect(fetchUpdateDataScope({
      roleId: 1,
      dataScope: DataScope.DEPT_FOLLOWING,
      deptIds: [1, 2, 3],
    })).resolves.toBeDefined();
  });

  it('should handle all data scope', async () => {
    mock.onPut(`${BASE_URL}/system/role/dataScope`).reply(200);

    await fetchUpdateDataScope({ roleId: 1, dataScope: DataScope.ALL_DATA });
    expect(mock.history.put[0].data).toBeDefined();
  });
});

describe('fetchGetRoleOptionselect - 获取角色选择框列表', () => {
  it('should return role options', async () => {
    const mockData = [
      { roleId: 1, roleName: '管理员' },
      { roleId: 2, roleName: '普通用户' },
    ];
    mock.onGet(`${BASE_URL}/system/role/optionselect`).reply(200, mockData);

    const result = await fetchGetRoleOptionselect();
    expect(result.data).toHaveLength(2);
  });
});

describe('DataScope - 数据范围枚举', () => {
  it('should have correct enum values', () => {
    expect(DataScope.ALL_DATA).toBe(1);
    expect(DataScope.COMPANY_FOLLOWING).toBe(2);
    expect(DataScope.COMPANY).toBe(3);
    expect(DataScope.DEPT_FOLLOWING).toBe(4);
    expect(DataScope.DEPT).toBe(5);
    expect(DataScope.PERSONAL).toBe(8);
    expect(DataScope.CUSTOM).toBe(9);
  });
});
