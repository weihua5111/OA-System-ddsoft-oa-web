/**
 * 通讯录 API 测试
 * @description 测试 modules/address-book.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetAddressBookList,
  fetchGetAddressBookUser,
  fetchCreateAddressBookUser,
  fetchUpdateAddressBookUser,
  fetchDeleteAddressBookUser,
  fetchBatchDeleteAddressBookUser,
  fetchExportAddressBook,
  fetchGetUserPositions,
  fetchGetUserRoles,
} from '@/service/api/modules/address-book';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetAddressBookList - 获取通讯录列表', () => {
  it('should return address book list successfully', async () => {
    const mockData = {
      rows: [
        { id: 1, name: '张三', phone: '13800138000', email: 'zhangsan@example.com', deptId: 1 },
        { id: 2, name: '李四', phone: '13800138001', email: 'lisi@example.com', deptId: 1 },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/admin/addressBook/list`).reply(200, mockData);

    const result = await fetchGetAddressBookList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(2);
  });

  it('should pass query parameters', async () => {
    mock.onGet(`${BASE_URL}/admin/addressBook/list`).reply(200, { rows: [], total: 0 });

    await fetchGetAddressBookList({ pageNum: 1, pageSize: 20, name: '张三' });
    expect(mock.history.get[0].params.name).toBe('张三');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/admin/addressBook/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchGetAddressBookList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(0);
  });
});

describe('fetchGetAddressBookUser - 获取通讯录用户详情', () => {
  it('should return user detail successfully', async () => {
    const mockData = {
      id: 1,
      name: '张三',
      phone: '13800138000',
      email: 'zhangsan@example.com',
      deptId: 1,
      position: '经理',
      remark: '备注信息',
    };
    mock.onGet(`${BASE_URL}/admin/addressBook/1`).reply(200, mockData);

    const result = await fetchGetAddressBookUser(1);
    expect(result.data.name).toBe('张三');
    expect(result.data.phone).toBe('13800138000');
  });

  it('should handle user not found error', async () => {
    mock.onGet(`${BASE_URL}/admin/addressBook/999`).reply(404, { msg: '用户不存在' });

    await expect(fetchGetAddressBookUser(999)).rejects.toBeDefined();
  });

  it('should validate user ID parameter', async () => {
    mock.onGet(/\/admin\/addressBook\/\d+/).reply(200, {});

    await fetchGetAddressBookUser(1);
    expect(mock.history.get[0].url).toContain('/admin/addressBook/1');
  });
});

describe('fetchCreateAddressBookUser - 新增通讯录用户', () => {
  it('should create user successfully', async () => {
    mock.onPost(`${BASE_URL}/admin/addressBook`).reply(200, { code: 200, data: 1, msg: '操作成功' });

    const userData = { name: '王五', phone: '13800138002', email: 'wangwu@example.com', deptId: 1 };
    const result = await fetchCreateAddressBookUser(userData);
    expect(result.data).toBe(1);
  });

  it('should handle duplicate phone error', async () => {
    mock.onPost(`${BASE_URL}/admin/addressBook`).reply(500, { msg: '手机号已存在' });

    const userData = { name: '王五', phone: '13800138000', email: 'wangwu@example.com' };
    await expect(fetchCreateAddressBookUser(userData)).rejects.toBeDefined();
  });

  it('should validate required fields', async () => {
    mock.onPost(`${BASE_URL}/admin/addressBook`).reply(200, { data: 1 });

    const userData = { name: '王五', phone: '13800138002' };
    await fetchCreateAddressBookUser(userData);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateAddressBookUser - 更新通讯录用户', () => {
  it('should update user successfully', async () => {
    mock.onPut(`${BASE_URL}/admin/addressBook`).reply(200, { code: 200, msg: '操作成功' });

    const updateData = { id: 1, name: '张三已更新', phone: '13900139000' };
    const result = await fetchUpdateAddressBookUser(updateData);
    expect(result.data).toBeDefined();
  });

  it('should handle update with no changes', async () => {
    mock.onPut(`${BASE_URL}/admin/addressBook`).reply(200, { code: 200, msg: '操作成功' });

    const updateData = { id: 1 };
    const result = await fetchUpdateAddressBookUser(updateData);
    expect(result).toBeDefined();
  });

  it('should validate user ID is required', async () => {
    mock.onPut(`${BASE_URL}/admin/addressBook`).reply(200, {});

    const updateData = { id: 1, name: '测试' };
    await fetchUpdateAddressBookUser(updateData);
    expect(mock.history.put[0].data).toContain('id');
  });
});

describe('fetchDeleteAddressBookUser - 删除通讯录用户', () => {
  it('should delete user successfully', async () => {
    mock.onDelete(`${BASE_URL}/admin/addressBook/1`).reply(200, { code: 200, msg: '删除成功' });

    const result = await fetchDeleteAddressBookUser(1);
    expect(result).toBeDefined();
  });

  it('should handle delete non-existent user', async () => {
    mock.onDelete(`${BASE_URL}/admin/addressBook/999`).reply(404, { msg: '用户不存在' });

    await expect(fetchDeleteAddressBookUser(999)).rejects.toBeDefined();
  });

  it('should pass correct user ID to delete', async () => {
    mock.onDelete(`${BASE_URL}/admin/addressBook/1`).reply(200, { code: 200 });

    await fetchDeleteAddressBookUser(1);
    expect(mock.history.delete[0].url).toContain('/admin/addressBook/1');
  });
});

describe('fetchBatchDeleteAddressBookUser - 批量删除通讯录用户', () => {
  it('should batch delete users successfully', async () => {
    mock.onDelete(`${BASE_URL}/admin/addressBook`).reply(200, { code: 200, msg: '批量删除成功' });

    const userIds = [1, 2, 3];
    const result = await fetchBatchDeleteAddressBookUser(userIds);
    expect(result).toBeDefined();
  });

  it('should handle empty IDs array', async () => {
    mock.onDelete(`${BASE_URL}/admin/addressBook`).reply(200, { code: 200, msg: '删除成功' });

    const result = await fetchBatchDeleteAddressBookUser([]);
    expect(result).toBeDefined();
  });

  it('should pass IDs as query parameters', async () => {
    mock.onDelete(`${BASE_URL}/admin/addressBook`).reply(200, { code: 200 });

    const userIds = [1, 2, 3];
    await fetchBatchDeleteAddressBookUser(userIds);
    expect(mock.history.delete[0].params.ids).toBe('1,2,3');
  });
});

describe('fetchExportAddressBook - 导出通讯录', () => {
  it('should export address book successfully', async () => {
    const mockBlob = new Blob(['姓名,电话,邮箱\n张三,13800138000,zhangsan@example.com'], {
      type: 'text/csv',
    });
    mock.onGet(`${BASE_URL}/admin/addressBook/export`).reply(200, mockBlob);

    const result = await fetchExportAddressBook({});
    expect(result).toBeDefined();
  });

  it('should handle export with filter parameters', async () => {
    const mockBlob = new Blob(['姓名,电话'], { type: 'text/csv' });
    mock.onGet(`${BASE_URL}/admin/addressBook/export`).reply(200, mockBlob);

    await fetchExportAddressBook({ name: '张三', deptId: 1 });
    expect(mock.history.get[0].params.name).toBe('张三');
  });

  it('should validate export parameters', async () => {
    const mockBlob = new Blob([''], { type: 'text/csv' });
    mock.onGet(`${BASE_URL}/admin/addressBook/export`).reply(200, mockBlob);

    await fetchExportAddressBook({ pageNum: 1 });
    expect(mock.history.get[0].url).toContain('/admin/addressBook/export');
  });
});

describe('fetchGetUserPositions - 获取用户岗位列表', () => {
  it('should return user positions successfully', async () => {
    const mockData = [
      { positionId: 1, positionName: '经理', positionLevel: 1 },
      { positionId: 2, positionName: '主管', positionLevel: 2 },
    ];
    mock.onGet(`${BASE_URL}/admin/addressBook/positions`).reply(200, mockData);

    const result = await fetchGetUserPositions(1);
    expect(result.data).toHaveLength(2);
  });

  it('should handle user with no positions', async () => {
    mock.onGet(`${BASE_URL}/admin/addressBook/positions`).reply(200, []);

    const result = await fetchGetUserPositions(999);
    expect(result.data).toHaveLength(0);
  });

  it('should pass user ID parameter', async () => {
    mock.onGet(`${BASE_URL}/admin/addressBook/positions`).reply(200, []);

    await fetchGetUserPositions(1);
    expect(mock.history.get[0].params.userId).toBe(1);
  });
});

describe('fetchGetUserRoles - 获取用户角色列表', () => {
  it('should return user roles successfully', async () => {
    const mockData = [
      { roleId: 1, roleName: '管理员', roleKey: 'admin' },
      { roleId: 2, roleName: '普通用户', roleKey: 'user' },
    ];
    mock.onGet(`${BASE_URL}/admin/addressBook/roles`).reply(200, mockData);

    const result = await fetchGetUserRoles(1);
    expect(result.data).toHaveLength(2);
  });

  it('should handle user with no roles', async () => {
    mock.onGet(`${BASE_URL}/admin/addressBook/roles`).reply(200, []);

    const result = await fetchGetUserRoles(999);
    expect(result.data).toHaveLength(0);
  });

  it('should pass user ID parameter', async () => {
    mock.onGet(`${BASE_URL}/admin/addressBook/roles`).reply(200, []);

    await fetchGetUserRoles(1);
    expect(mock.history.get[0].params.userId).toBe(1);
  });
});
