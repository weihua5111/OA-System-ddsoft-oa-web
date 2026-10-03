/**
 * 用户管理 API 测试
 * @description 测试 system/user.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchAuthUserRole,
  fetchBatchDeleteUser,
  fetchCreateUser,
  fetchGetAuthRole,
  fetchGetDeptTree,
  fetchGetDeptUserList,
  fetchGetUserInfo,
  fetchGetUserList,
  fetchGetUserSelect,
  fetchResetUserPassword,
  fetchUpdateUser,
  fetchUpdateUserAvatar,
  fetchUpdateUserPassword,
  fetchUpdateUserProfile,
  fetchUpdateUserStatus
} from '@/service/api/system/user';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetUserList - 获取用户信息列表', () => {
  it('should return user list', async () => {
    const mockData = {
      rows: [
        { userId: 1, userName: '张三', deptName: '技术部' },
        { userId: 2, userName: '李四', deptName: '运营部' }
      ],
      total: 2
    };
    mock.onGet(`${BASE_URL}/system/user/list`).reply(200, mockData);

    const result = await fetchGetUserList({ pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/system/user/list`).reply(200, { rows: [], total: 0 });

    await fetchGetUserList({ userName: '张', deptId: 1 });
    expect(mock.history.get[0].params.userName).toBe('张');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/system/user/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchGetUserList();
    expect(result.data.rows).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/user/list`).reply(500, 'Server error');

    await expect(fetchGetUserList()).rejects.toThrow();
  });
});

describe('fetchGetDeptUserList - 获取部门用户信息列表', () => {
  it('should return dept user list', async () => {
    const mockData = [
      { userId: 1, userName: '张三' },
      { userId: 2, userName: '李四' }
    ];
    mock.onGet(`${BASE_URL}/system/user/list/dept/1`).reply(200, mockData);

    const result = await fetchGetDeptUserList(1);
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchCreateUser - 新增用户信息', () => {
  it('should create user successfully', async () => {
    mock.onPost(`${BASE_URL}/system/user`).reply(200, true);

    await expect(
      fetchCreateUser({
        userName: '新用户',
        nickName: '昵称',
        email: 'test@example.com',
        phonenumber: '13800138000'
      })
    ).resolves.toBeDefined();
  });
});

describe('fetchUpdateUser - 修改用户信息', () => {
  it('should update user successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user`).reply(200, true);

    await expect(fetchUpdateUser({ userId: 1, userName: '已更新' })).resolves.toBeDefined();
  });
});

describe('fetchGetUserSelect - 获取用户选择框列表', () => {
  it('should return user select list', async () => {
    const mockData = [
      { userId: 1, userName: '张三' },
      { userId: 2, userName: '李四' }
    ];
    mock.onGet(`${BASE_URL}/system/user/optionselect`).reply(200, mockData);

    const result = await fetchGetUserSelect();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchUpdateUserStatus - 修改用户状态', () => {
  it('should update status successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/changeStatus`).reply(200, true);

    await expect(fetchUpdateUserStatus({ userId: 1, status: '0' })).resolves.toBeDefined();
  });
});

describe('fetchBatchDeleteUser - 批量删除用户', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/user/1,2,3`).reply(200, true);

    await expect(fetchBatchDeleteUser([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/system/user/1,2`).reply(200, true);

    await fetchBatchDeleteUser(['1', '2']);
    expect(mock.history.delete[0].url).toContain('1,2');
  });
});

describe('fetchGetUserInfo - 获取用户详细信息', () => {
  it('should return user info', async () => {
    const mockData = {
      userId: 1,
      userName: '张三',
      email: 'zhangsan@example.com',
      deptName: '技术部'
    };
    mock.onGet(`${BASE_URL}/system/user/1`).reply(200, mockData);

    const result = await fetchGetUserInfo(1);
    expect(result.data.userName).toBe('张三');
  });
});

describe('fetchGetDeptTree - 获取部门树列表', () => {
  it('should return dept tree', async () => {
    const mockData = [{ id: 1, name: '总公司', children: [{ id: 2, name: '分公司' }] }];
    mock.onGet(`${BASE_URL}/system/user/deptTree`).reply(200, mockData);

    const result = await fetchGetDeptTree();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchResetUserPassword - 重置用户密码', () => {
  it('should reset password successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/resetPwd`).reply(200, true);

    await expect(fetchResetUserPassword(1, 'newPassword123')).resolves.toBeDefined();
  });

  it('should send encrypted data', async () => {
    mock.onPut(`${BASE_URL}/system/user/resetPwd`).reply(200, true);

    await fetchResetUserPassword(1, 'password');
    expect(mock.history.put[0].headers.isEncrypt).toBe(true);
  });
});

describe('fetchGetAuthRole - 获取授权角色', () => {
  it('should return auth role', async () => {
    const mockData = {
      roles: [{ roleId: 1, roleName: '管理员' }],
      user: { userId: 1, userName: '张三' }
    };
    mock.onGet(`${BASE_URL}/system/user/authRole/1`).reply(200, mockData);

    const result = await fetchGetAuthRole(1);
    expect(result.data.roles).toHaveLength(1);
  });
});

describe('fetchAuthUserRole - 用户授权角色', () => {
  it('should auth user role successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/authRole`).reply(200, true);

    await expect(fetchAuthUserRole(1, [1, 2, 3])).resolves.toBeDefined();
  });

  it('should send correct data', async () => {
    mock.onPut(`${BASE_URL}/system/user/authRole`).reply(200, true);

    await fetchAuthUserRole(1, [1, 2]);
    expect(mock.history.put[0].data).toContain('userId');
  });
});

describe('fetchUpdateUserProfile - 修改用户基本信息', () => {
  it('should update profile successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile`).reply(200, true);

    await expect(fetchUpdateUserProfile({ nickName: '新昵称', email: 'new@example.com' })).resolves.toBeDefined();
  });
});

describe('fetchUpdateUserPassword - 修改用户密码', () => {
  it('should update password successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile/updatePwd`).reply(200, true);

    await expect(
      fetchUpdateUserPassword({
        oldPassword: 'old123',
        newPassword: 'new123'
      })
    ).resolves.toBeDefined();
  });

  it('should send encrypted data', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile/updatePwd`).reply(200, true);

    await fetchUpdateUserPassword({ oldPassword: 'old', newPassword: 'new' });
    expect(mock.history.put[0].headers.isEncrypt).toBe(true);
  });
});

describe('fetchUpdateUserAvatar - 修改用户头像', () => {
  it('should update avatar successfully', async () => {
    mock.onPost(`${BASE_URL}/system/user/profile/avatar`).reply(200, true);

    const formData = new FormData();
    formData.append('avatar', new Blob(['image']));
    await expect(fetchUpdateUserAvatar(formData)).resolves.toBeDefined();
  });
});
