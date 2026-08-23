/**
 * 个人档案 API 测试
 * @description 测试 modules/personal-files.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchUserArchive,
  saveUserInfo,
  uploadAvatar,
  uploadSignature,
  saveUserDegree,
  uploadDegreeCertificate,
  saveUserWork,
  saveHomePerson,
  saveOrderMessage,
  fetchDictData,
  fetchEducationOptions,
  fetchPostOptions,
  fetchPostLevelOptions,
  fetchUserTypeOptions,
  fetchUserQrCode,
} from '@/service/api/modules/personal-files';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchUserArchive - 获取用户档案详情', () => {
  it('should return user archive', async () => {
    const mockData = {
      id: 1,
      name: '张三',
      deptName: '技术部',
      avatar: '/uploads/avatar.jpg',
    };
    mock.onGet(`${BASE_URL}/system/user/profile/1`).reply(200, mockData);

    const result = await fetchUserArchive(1);
    expect(result.data.name).toBe('张三');
  });

  it('should handle string userId', async () => {
    const mockData = { id: 'user-123', name: '李四' };
    mock.onGet(`${BASE_URL}/system/user/profile/user-123`).reply(200, mockData);

    const result = await fetchUserArchive('user-123');
    expect(result.data.name).toBe('李四');
  });
});

describe('saveUserInfo - 保存用户基本信息', () => {
  it('should save user info successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile`).reply(200);

    const data = { name: '已更新', phone: '13800138000' };
    await expect(saveUserInfo(data)).resolves.toBeDefined();
  });

  it('should send correct data', async () => {
    mock.onPut(`${BASE_URL}/system/user/profile`).reply(200);

    const data = { nickName: '新昵称' };
    await saveUserInfo(data);
    expect(mock.history.put[0].data).toBeDefined();
  });
});

describe('uploadAvatar - 上传用户头像', () => {
  it('should upload avatar successfully', async () => {
    const mockData = { avatar: '/uploads/new-avatar.jpg' };
    mock.onPost(`${BASE_URL}/system/user/avatar`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['avatar']));
    const result = await uploadAvatar(1, formData);
    expect(result.data.avatar).toBe('/uploads/new-avatar.jpg');
  });
});

describe('uploadSignature - 上传用户签名', () => {
  it('should upload signature successfully', async () => {
    const mockData = { signature: '/uploads/signature.png' };
    mock.onPost(`${BASE_URL}/system/user/signature`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['signature']));
    const result = await uploadSignature(1, formData);
    expect(result.data.signature).toBe('/uploads/signature.png');
  });
});

describe('saveUserDegree - 保存学历信息', () => {
  it('should save degree successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/education`).reply(200);

    const data = {
      userDegreeList: [{ school: '清华大学', degree: '本科' }],
    };
    await expect(saveUserDegree(data)).resolves.toBeDefined();
  });
});

describe('uploadDegreeCertificate - 上传学历证书', () => {
  it('should upload certificate successfully', async () => {
    const mockData = { filePath: '/uploads/certificate.pdf' };
    mock.onPost(`${BASE_URL}/admin/file_upload`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['pdf']));
    const result = await uploadDegreeCertificate(1, formData);
    expect(result.data.filePath).toBe('/uploads/certificate.pdf');
  });
});

describe('saveUserWork - 保存工作经历', () => {
  it('should save work experience successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/job`).reply(200);

    const data = {
      userJobInfoList: [{ company: '公司A', position: '工程师' }],
    };
    await expect(saveUserWork(data)).resolves.toBeDefined();
  });
});

describe('saveHomePerson - 保存家庭联系人', () => {
  it('should save home person successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/contact`).reply(200);

    const data = {
      userContactPersonList: [{ name: '父亲', phone: '13900139000' }],
    };
    await expect(saveHomePerson(data)).resolves.toBeDefined();
  });
});

describe('saveOrderMessage - 保存其他信息', () => {
  it('should save other info successfully', async () => {
    mock.onPut(`${BASE_URL}/system/user/other`).reply(200);

    const data = {
      userOtherInfoList: [{ label: '紧急联系人', value: '张三' }],
    };
    await expect(saveOrderMessage(data)).resolves.toBeDefined();
  });
});

describe('fetchDictData - 获取字典数据', () => {
  it('should return dict data', async () => {
    const mockData = [
      { dictLabel: '博士', dictValue: 'doctor' },
      { dictLabel: '硕士', dictValue: 'master' },
    ];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_education`).reply(200, mockData);

    const result = await fetchDictData('sys_user_education');
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchEducationOptions - 获取学历选项', () => {
  it('should return education options', async () => {
    const mockData = [{ dictLabel: '本科', dictValue: 'bachelor' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_education`).reply(200, mockData);

    const result = await fetchEducationOptions();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchPostOptions - 获取岗位选项', () => {
  it('should return post options', async () => {
    const mockData = [{ dictLabel: '工程师', dictValue: 'engineer' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_position`).reply(200, mockData);

    const result = await fetchPostOptions();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchPostLevelOptions - 获取岗位级别选项', () => {
  it('should return post level options', async () => {
    const mockData = [{ dictLabel: '初级', dictValue: 'junior' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/position_level`).reply(200, mockData);

    const result = await fetchPostLevelOptions();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchUserTypeOptions - 获取用户类型选项', () => {
  it('should return user type options', async () => {
    const mockData = [{ dictLabel: '员工', dictValue: 'employee' }];
    mock.onGet(`${BASE_URL}/system/dict/data/type/sys_user_type`).reply(200, mockData);

    const result = await fetchUserTypeOptions();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchUserQrCode - 获取用户二维码', () => {
  it('should return qr code blob', async () => {
    const blobData = new Blob([''], { type: 'image/png' });
    mock.onGet(`${BASE_URL}/personnel/archive/1/qrcode`).reply(200, blobData);

    const result = await fetchUserQrCode(1);
    expect(result).toBeDefined();
  });
});
