/**
 * 通讯录 API 测试
 * @description 测试 address-book.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchBatchDeleteAddressBookUser,
  fetchCreateAddressBookUser,
  fetchDeleteAddressBookUser,
  fetchExportAddressBook,
  fetchGetAddressBookList,
  fetchGetAddressBookUser,
  fetchGetPoliticalList,
  fetchGetPostLevels,
  fetchGetUserPositions,
  fetchGetUserRoles,
  fetchGetUserTypes,
  fetchUpdateAddressBookUser
} from '@/service/api/address-book';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetAddressBookList - 获取通讯录用户列表', () => {
  it('应返回通讯录用户列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: 1, userName: '张三', phonenumber: '13800138001', deptName: '研发部' },
        { id: 2, userName: '李四', phonenumber: '13800138002', deptName: '产品部' }
      ],
      total: 2
    };
    mock.onGet(`${BASE_URL}/addressBook/list`).reply(200, mockData);

    const result = await fetchGetAddressBookList({ pageNum: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('应发送正确的分页参数', async () => {
    mock.onGet(`${BASE_URL}/addressBook/list`).reply(200, { code: 200, data: [], total: 0 });

    await fetchGetAddressBookList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应支持筛选参数', async () => {
    mock.onGet(`${BASE_URL}/addressBook/list`).reply(200, { code: 200, data: [], total: 0 });

    await fetchGetAddressBookList({ name: '张三', deptId: 1, post: '工程师' });
    expect(mock.history.get[0].params.name).toBe('张三');
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/addressBook/list`).reply(200, { code: 200, data: [], total: 0 });

    const result = await fetchGetAddressBookList({});
    expect(result.data.data).toHaveLength(0);
  });
});

describe('fetchGetAddressBookUser - 获取通讯录用户详情', () => {
  it('应返回用户详情', async () => {
    const mockData = {
      code: 200,
      data: { id: 1, userName: '张三', phonenumber: '13800138001', email: 'zhangsan@example.com' }
    };
    mock.onGet(`${BASE_URL}/addressBook/1`).reply(200, mockData);

    const result = await fetchGetAddressBookUser(1);
    expect(result.data.data.userName).toBe('张三');
  });

  it('应支持字符串类型ID', async () => {
    mock.onGet(`${BASE_URL}/addressBook/user-123`).reply(200, { code: 200, data: { id: 'user-123' } });

    const result = await fetchGetAddressBookUser('user-123');
    expect(result.data.data.id).toBe('user-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/addressBook/999`).reply(404, 'Not found');

    await expect(fetchGetAddressBookUser(999)).rejects.toThrow();
  });
});

describe('fetchCreateAddressBookUser - 新增通讯录用户', () => {
  it('应成功新增用户', async () => {
    mock.onPost(`${BASE_URL}/addressBook`).reply(200, { code: 200, msg: 'success' });

    const result = await fetchCreateAddressBookUser({ userName: '新用户', phonenumber: '13800138000' });
    expect(result.data.code).toBe(200);
  });

  it('应发送正确的用户数据', async () => {
    mock.onPost(`${BASE_URL}/addressBook`).reply(200, { code: 200 });

    await fetchCreateAddressBookUser({ userName: '测试用户', deptId: 1 });
    expect(mock.history.post[0].data.userName).toBe('测试用户');
  });

  it('应处理新增失败', async () => {
    mock.onPost(`${BASE_URL}/addressBook`).reply(400, 'Validation failed');

    await expect(fetchCreateAddressBookUser({})).rejects.toThrow();
  });
});

describe('fetchUpdateAddressBookUser - 更新通讯录用户', () => {
  it('应成功更新用户', async () => {
    mock.onPut(`${BASE_URL}/addressBook`).reply(200, { code: 200, msg: 'success' });

    const result = await fetchUpdateAddressBookUser({ id: 1, userName: '更新后的姓名' });
    expect(result.data.code).toBe(200);
  });

  it('应发送正确的更新数据', async () => {
    mock.onPut(`${BASE_URL}/addressBook`).reply(200, { code: 200 });

    await fetchUpdateAddressBookUser({ id: 1, userName: '修改后的名称', phonenumber: '13900139000' });
    expect(mock.history.put[0].data.userName).toBe('修改后的名称');
  });
});

describe('fetchDeleteAddressBookUser - 删除通讯录用户', () => {
  it('应成功删除用户', async () => {
    mock.onDelete(`${BASE_URL}/addressBook/1`).reply(200, { code: 200 });

    await expect(fetchDeleteAddressBookUser(1)).resolves.toBeDefined();
  });

  it('应支持字符串类型ID', async () => {
    mock.onDelete(`${BASE_URL}/addressBook/user-123`).reply(200, { code: 200 });

    await fetchDeleteAddressBookUser('user-123');
    expect(mock.history.delete[0].url).toContain('user-123');
  });
});

describe('fetchBatchDeleteAddressBookUser - 批量删除通讯录用户', () => {
  it('应成功批量删除用户', async () => {
    mock.onDelete(`${BASE_URL}/addressBook/1,2,3`).reply(200, { code: 200 });

    await expect(fetchBatchDeleteAddressBookUser([1, 2, 3])).resolves.toBeDefined();
  });

  it('应使用逗号分隔的ID', async () => {
    mock.onDelete(`${BASE_URL}/addressBook/user-1,user-2`).reply(200, { code: 200 });

    await fetchBatchDeleteAddressBookUser(['user-1', 'user-2']);
    expect(mock.history.delete[0].url).toContain('user-1,user-2');
  });
});

describe('fetchExportAddressBook - 导出通讯录', () => {
  it('应成功导出通讯录', async () => {
    const blobData = new Blob(['name,phone\n张三,13800138001'], { type: 'text/csv' });
    mock.onGet(`${BASE_URL}/addressBook/export`).reply(200, blobData);

    const result = await fetchExportAddressBook();
    expect(result).resolves.toBeDefined();
  });

  it('应支持筛选参数', async () => {
    const blobData = new Blob([''], { type: 'text/csv' });
    mock.onGet(`${BASE_URL}/addressBook/export`).reply(200, blobData);

    await fetchExportAddressBook({ deptId: 1, onTheJob: '1' });
    expect(mock.history.get[0].params.deptId).toBe(1);
  });
});

describe('fetchGetUserPositions - 获取用户岗位列表', () => {
  it('应返回岗位列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { value: 'engineer', name: '工程师' },
        { value: 'manager', name: '经理' }
      ]
    };
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_position`).reply(200, mockData);

    const result = await fetchGetUserPositions();
    expect(result.data.data).toHaveLength(2);
  });
});

describe('fetchGetUserRoles - 获取用户角色列表', () => {
  it('应返回角色列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: 1, name: '管理员' },
        { id: 2, name: '普通用户' }
      ]
    };
    mock.onGet(`${BASE_URL}/system/role/list`).reply(200, mockData);

    const result = await fetchGetUserRoles();
    expect(result.data.data).toHaveLength(2);
  });
});

describe('fetchGetPostLevels - 获取用户岗位级别列表', () => {
  it('应返回岗位级别列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { value: 'P1', name: '初级' },
        { value: 'P2', name: '中级' }
      ]
    };
    mock.onGet(`${BASE_URL}/system/dict/data/type/position_level`).reply(200, mockData);

    const result = await fetchGetPostLevels();
    expect(result.data.data).toHaveLength(2);
  });
});

describe('fetchGetUserTypes - 获取用户类型列表', () => {
  it('应返回用户类型列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { value: 'fulltime', name: '全职' },
        { value: 'parttime', name: '兼职' }
      ]
    };
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_type`).reply(200, mockData);

    const result = await fetchGetUserTypes();
    expect(result.data.data).toHaveLength(2);
  });
});

describe('fetchGetPoliticalList - 获取政治面貌列表', () => {
  it('应返回政治面貌列表', async () => {
    const mockData = {
      code: 200,
      data: [
        { value: 'party', name: '党员' },
        { value: 'member', name: '团员' }
      ]
    };
    mock.onGet(`${BASE_URL}/system/dict/data/type/political_outlook`).reply(200, mockData);

    const result = await fetchGetPoliticalList();
    expect(result.data.data).toHaveLength(2);
  });
});
