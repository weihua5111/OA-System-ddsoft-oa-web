/**
 * 个人档案 API 测试
 * @description 测试 modules/personal-files.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchDictData,
  fetchEducationOptions,
  fetchPostLevelOptions,
  fetchPostOptions,
  fetchUserArchive,
  fetchUserQrCode,
  fetchUserTypeOptions,
  saveHomePerson,
  saveOrderMessage,
  saveUserDegree,
  saveUserInfo,
  saveUserWork,
  uploadAvatar,
  uploadDegreeCertificate,
  uploadSignature
} from '@/service/api/modules/personal-files';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchUserArchive - 获取用户档案详情', () => {
  it('应正确返回用户档案', async () => {
    const mockData = { id: 1, name: '张三', deptName: '研发部' };
    mock.onGet(`${BASE_URL}/system/user/profile/1`).reply(200, mockData);
    const result = await fetchUserArchive(1);
    expect(result.data.name).toBe('张三');
  });

  it('应支持字符串类型ID', async () => {
    mock.onGet(`${BASE_URL}/system/user/profile/user-123`).reply(200, { id: 'user-123' });
    const result = await fetchUserArchive('user-123');
    expect(result.data.id).toBe('user-123');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/system/user/profile/999`).reply(404);
    await expect(fetchUserArchive(999)).rejects.toThrow();
  });
});

describe('saveUserInfo - 保存用户基本信息', () => {
  it('应正确保存用户信息', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile`).reply(200, { code: 200 });
    const result = await saveUserInfo({ nickName: '昵称', phone: '13800138000' });
    expect(result).toBeDefined();
  });

  it('应发送用户信息数据', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile`).reply(200, { code: 200 });
    await saveUserInfo({ nickName: '新昵称', email: 'test@example.com' });
    expect(mock.history.put[0].data.nickName).toBe('新昵称');
  });

  it('应处理保存失败', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile`).reply(500);
    await expect(saveUserInfo({ nickName: '失败' })).rejects.toThrow();
  });
});

describe('uploadAvatar - 上传用户头像', () => {
  it('应正确上传头像', async () => {
    const mockData = { avatar: '/uploads/avatar.png' };
    mock.onPost(`${BASE_URL}/system/user/avatar`).reply(200, mockData);
    const formData = new FormData();
    formData.append('file', new Blob(['avatar']));
    const result = await uploadAvatar(1, formData);
    expect(result.data.avatar).toBe('/uploads/avatar.png');
  });

  it('应传递用户ID', async () => {
    mock.onPost(`${BASE_URL}/system/user/avatar`).reply(200, { avatar: '' });
    const formData = new FormData();
    formData.append('file', new Blob(['']));
    await uploadAvatar(123, formData);
    expect(mock.history.post[0].url).toContain('123');
  });

  it('应处理上传失败', async () => {
    mock.onPost(`${BASE_URL}/system/user/avatar`).reply(500);
    const formData = new FormData();
    formData.append('file', new Blob(['']));
    await expect(uploadAvatar(1, formData)).rejects.toThrow();
  });
});

describe('uploadSignature - 上传用户签名', () => {
  it('应正确上传签名', async () => {
    const mockData = { signature: '/uploads/signature.png' };
    mock.onPost(`${BASE_URL}/system/user/signature`).reply(200, mockData);
    const formData = new FormData();
    formData.append('file', new Blob(['signature']));
    const result = await uploadSignature(1, formData);
    expect(result.data.signature).toBe('/uploads/signature.png');
  });
});

describe('saveUserDegree - 保存学历信息', () => {
  it('应正确保存学历信息', async () => {
    mock.onPut(`${BASE_URL}/system/user/education`).reply(200, { code: 200 });
    const result = await saveUserDegree({ userDegreeList: [] });
    expect(result).toBeDefined();
  });

  it('应发送学历数据', async () => {
    mock.onPut(`${BASE_URL}/system/user/education`).reply(200, { code: 200 });
    await saveUserDegree({ userDegreeList: [{ school: '清华大学', degree: '本科' }] as any });
    expect(mock.history.put[0].data.userDegreeList).toBeDefined();
  });
});

describe('uploadDegreeCertificate - 上传学历证书', () => {
  it('应正确上传证书', async () => {
    const mockData = { fileUrl: '/uploads/cert.pdf' };
    mock.onPost(`${BASE_URL}/admin/file_upload`).reply(200, mockData);
    const formData = new FormData();
    formData.append('file', new Blob(['cert']));
    const result = await uploadDegreeCertificate(1, formData);
    expect(result.data.fileUrl).toBe('/uploads/cert.pdf');
  });
});

describe('saveUserWork - 保存工作经历', () => {
  it('应正确保存工作经历', async () => {
    mock.onPut(`${BASE_URL}/system/user/job`).reply(200, { code: 200 });
    const result = await saveUserWork({ userJobInfoList: [] });
    expect(result).toBeDefined();
  });
});

describe('saveHomePerson - 保存家庭联系人', () => {
  it('应正确保存家庭联系人', async () => {
    mock.onPut(`${BASE_URL}/system/user/contact`).reply(200, { code: 200 });
    const result = await saveHomePerson({ userContactPersonList: [] });
    expect(result).toBeDefined();
  });
});

describe('saveOrderMessage - 保存其他信息', () => {
  it('应正确保存其他信息', async () => {
    mock.onPut(`${BASE_URL}/system/user/other`).reply(200, { code: 200 });
    const result = await saveOrderMessage({ userOtherInfoList: [] });
    expect(result).toBeDefined();
  });
});

describe('fetchDictData - 获取字典数据', () => {
  it('应正确返回字典数据', async () => {
    const mockData = [
      { label: '男', value: '1' },
      { label: '女', value: '0' }
    ];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_sex`).reply(200, mockData);
    const result = await fetchDictData('sys_user_sex');
    expect(result.data).toHaveLength(2);
  });

  it('应传递字典类型', async () => {
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_position`).reply(200, []);
    await fetchDictData('sys_user_position');
    expect(mock.history.get[0].url).toContain('sys_user_position');
  });
});

describe('fetchEducationOptions - 获取学历选项', () => {
  it('应正确返回学历选项', async () => {
    const mockData = [{ label: '博士', value: '4' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_education`).reply(200, mockData);
    const result = await fetchEducationOptions();
    expect(result).toBeDefined();
  });
});

describe('fetchPostOptions - 获取岗位选项', () => {
  it('应正确返回岗位选项', async () => {
    const mockData = [{ label: '工程师', value: 'engineer' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_position`).reply(200, mockData);
    const result = await fetchPostOptions();
    expect(result).toBeDefined();
  });
});

describe('fetchPostLevelOptions - 获取岗位级别选项', () => {
  it('应正确返回岗位级别选项', async () => {
    const mockData = [{ label: 'P1', value: '1' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/position_level`).reply(200, mockData);
    const result = await fetchPostLevelOptions();
    expect(result).toBeDefined();
  });
});

describe('fetchUserTypeOptions - 获取用户类型选项', () => {
  it('应正确返回用户类型选项', async () => {
    const mockData = [{ label: '正式员工', value: 'fulltime' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_type`).reply(200, mockData);
    const result = await fetchUserTypeOptions();
    expect(result).toBeDefined();
  });
});

describe('fetchUserQrCode - 获取用户二维码', () => {
  it('应正确返回二维码', async () => {
    const blobData = new Blob(['qrcode'], { type: 'image/png' });
    mock.onGet(`${BASE_URL}/personnel/archive/1/qrcode`).reply(200, blobData);
    const result = await fetchUserQrCode(1);
    expect(result).toBeDefined();
  });

  it('应传递用户ID', async () => {
    const blobData = new Blob([''], { type: 'image/png' });
    mock.onGet(`${BASE_URL}/personnel/archive/user-123/qrcode`).reply(200, blobData);
    await fetchUserQrCode('user-123');
    expect(mock.history.get[0].url).toContain('user-123');
  });
});
