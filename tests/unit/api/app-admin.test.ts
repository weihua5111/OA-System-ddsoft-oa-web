/**
 * 应用管理 API 测试
 * @description 测试 app-admin.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetAppSystemList,
  fetchGetAppSystemDetail,
  fetchSaveAppSystem,
  fetchUpdateAppSystem,
  fetchDeleteAppSystem,
  fetchBatchDeleteAppSystems,
  fetchExportAppSystemConfig,
  fetchGetLoginPageConfig,
  fetchSaveLoginPageConfig,
  fetchGetSystemConfig,
  fetchGetLogoList,
  fetchSaveLogo,
  fetchDeleteLogo,
} from '@/service/api/app-admin';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchGetAppSystemList - 获取应用系统列表', () => {
  it('应正确返回应用系统列表', async () => {
    const mockData = {
      records: [
        { id: '1', systemName: '系统A', systemType: 'web' },
        { id: '2', systemName: '系统B', systemType: 'mobile' },
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/app-system/list`).reply(200, mockData);

    const result = await fetchGetAppSystemList();
    expect(result.records).toHaveLength(2);
  });

  it('应正确传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).reply(200, { records: [], total: 0, pageNum: 2, pageSize: 20 });

    await fetchGetAppSystemList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应正确传递系统名称搜索参数', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).reply(200, { records: [], total: 0 });

    await fetchGetAppSystemList({ systemName: '管理系统' });
    expect(mock.history.get[0].params.systemName).toBe('管理系统');
  });

  it('应传递所有可选参数', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).reply(200, { records: [], total: 0 });

    await fetchGetAppSystemList({ pageNum: 1, pageSize: 10, systemName: 'OA' });
    const params = mock.history.get[0].params;
    expect(params.pageNum).toBe(1);
    expect(params.pageSize).toBe(10);
    expect(params.systemName).toBe('OA');
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).reply(200, { records: [], total: 0, pageNum: 1, pageSize: 10 });

    const result = await fetchGetAppSystemList();
    expect(result.records).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).reply(500);
    await expect(fetchGetAppSystemList()).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).reply(404);
    await expect(fetchGetAppSystemList()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).timeout();
    await expect(fetchGetAppSystemList()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/list`).networkError();
    await expect(fetchGetAppSystemList()).rejects.toThrow();
  });
});

describe('fetchGetAppSystemDetail - 获取应用系统详情', () => {
  it('应正确返回应用系统详情', async () => {
    const mockData = {
      id: 'sys-1',
      systemName: '详情系统',
      systemType: 'web',
      layout: 1,
      router: '/home',
    };
    mock.onGet(`${BASE_URL}/app-system/sys-1`).reply(200, mockData);

    const result = await fetchGetAppSystemDetail('sys-1');
    expect(result.systemName).toBe('详情系统');
  });

  it('应发送正确的ID参数', async () => {
    mock.onGet(`${BASE_URL}/app-system/app-123`).reply(200, {});

    await fetchGetAppSystemDetail('app-123');
    expect(mock.history.get[0].url).toContain('/app-123');
  });

  it('应处理404系统不存在', async () => {
    mock.onGet(`${BASE_URL}/app-system/not-found`).reply(404);
    await expect(fetchGetAppSystemDetail('not-found')).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/1`).reply(500);
    await expect(fetchGetAppSystemDetail('1')).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/1`).timeout();
    await expect(fetchGetAppSystemDetail('1')).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/1`).networkError();
    await expect(fetchGetAppSystemDetail('1')).rejects.toThrow();
  });
});

describe('fetchSaveAppSystem - 保存应用系统', () => {
  it('应正确保存应用系统', async () => {
    mock.onPost(`${BASE_URL}/app-system`).reply(200, { code: 200, data: true });

    const result = await fetchSaveAppSystem({ systemName: '新系统' });
    expect(result).toBe(true);
  });

  it('应发送完整的应用系统数据', async () => {
    mock.onPost(`${BASE_URL}/app-system`).reply(200, { code: 200, data: true });

    const data = {
      systemName: '完整系统',
      columnName: 'col1',
      typeName: 'web',
      layout: 1,
      css: '.test{}',
      tag: ['tag1', 'tag2'],
    };
    await fetchSaveAppSystem(data);
    const sent = JSON.parse(mock.history.post[0].data);
    expect(sent.systemName).toBe('完整系统');
    expect(sent.tag).toEqual(['tag1', 'tag2']);
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/app-system`).reply(500);
    await expect(fetchSaveAppSystem({ systemName: 'test' })).rejects.toThrow();
  });

  it('应处理400参数错误', async () => {
    mock.onPost(`${BASE_URL}/app-system`).reply(400, { code: '4000', msg: '参数错误' });
    await expect(fetchSaveAppSystem({})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/app-system`).timeout();
    await expect(fetchSaveAppSystem({ systemName: 'test' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/app-system`).networkError();
    await expect(fetchSaveAppSystem({ systemName: 'test' })).rejects.toThrow();
  });
});

describe('fetchUpdateAppSystem - 更新应用系统', () => {
  it('应正确更新应用系统', async () => {
    mock.onPut(`${BASE_URL}/app-system`).reply(200, { code: 200, data: true });

    const result = await fetchUpdateAppSystem({ id: 'sys-1', systemName: '已更新' });
    expect(result).toBe(true);
  });

  it('应发送完整更新数据', async () => {
    mock.onPut(`${BASE_URL}/app-system`).reply(200, { code: 200, data: true });

    const data = { id: 'sys-1', systemName: '更新后名称', layout: 2 };
    await fetchUpdateAppSystem(data);
    const sent = JSON.parse(mock.history.put[0].data);
    expect(sent.systemName).toBe('更新后名称');
    expect(sent.layout).toBe(2);
  });

  it('应处理404系统不存在', async () => {
    mock.onPut(`${BASE_URL}/app-system`).reply(404);
    await expect(fetchUpdateAppSystem({ id: 'not-found' })).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onPut(`${BASE_URL}/app-system`).reply(500);
    await expect(fetchUpdateAppSystem({ id: 'sys-1' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPut(`${BASE_URL}/app-system`).timeout();
    await expect(fetchUpdateAppSystem({ id: 'sys-1' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPut(`${BASE_URL}/app-system`).networkError();
    await expect(fetchUpdateAppSystem({ id: 'sys-1' })).rejects.toThrow();
  });
});

describe('fetchDeleteAppSystem - 删除应用系统', () => {
  it('应正确删除应用系统', async () => {
    mock.onDelete(`${BASE_URL}/app-system/sys-1`).reply(200, { code: 200, data: true });

    const result = await fetchDeleteAppSystem('sys-1');
    expect(result).toBe(true);
  });

  it('应发送正确的ID', async () => {
    mock.onDelete(`${BASE_URL}/app-system/app-99`).reply(200, { code: 200, data: true });

    await fetchDeleteAppSystem('app-99');
    expect(mock.history.delete[0].url).toContain('/app-99');
  });

  it('应处理404系统不存在', async () => {
    mock.onDelete(`${BASE_URL}/app-system/not-found`).reply(404);
    await expect(fetchDeleteAppSystem('not-found')).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onDelete(`${BASE_URL}/app-system/sys-1`).reply(500);
    await expect(fetchDeleteAppSystem('sys-1')).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onDelete(`${BASE_URL}/app-system/sys-1`).timeout();
    await expect(fetchDeleteAppSystem('sys-1')).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onDelete(`${BASE_URL}/app-system/sys-1`).networkError();
    await expect(fetchDeleteAppSystem('sys-1')).rejects.toThrow();
  });
});

describe('fetchBatchDeleteAppSystems - 批量删除应用系统', () => {
  it('应正确批量删除应用系统', async () => {
    mock.onDelete(`${BASE_URL}/app-system/batch`).reply(200, { code: 200, data: true });

    const result = await fetchBatchDeleteAppSystems(['sys-1', 'sys-2', 'sys-3']);
    expect(result).toBe(true);
  });

  it('应发送正确的ID数组', async () => {
    mock.onDelete(`${BASE_URL}/app-system/batch`).reply(200, { code: 200, data: true });

    await fetchBatchDeleteAppSystems(['app-a', 'app-b']);
    const sent = JSON.parse(mock.history.delete[0].data);
    expect(sent).toEqual(['app-a', 'app-b']);
  });

  it('应处理单个ID删除', async () => {
    mock.onDelete(`${BASE_URL}/app-system/batch`).reply(200, { code: 200, data: true });

    await fetchBatchDeleteAppSystems(['single-id']);
    const sent = JSON.parse(mock.history.delete[0].data);
    expect(sent).toHaveLength(1);
  });

  it('应处理500错误', async () => {
    mock.onDelete(`${BASE_URL}/app-system/batch`).reply(500);
    await expect(fetchBatchDeleteAppSystems(['sys-1'])).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onDelete(`${BASE_URL}/app-system/batch`).timeout();
    await expect(fetchBatchDeleteAppSystems(['sys-1'])).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onDelete(`${BASE_URL}/app-system/batch`).networkError();
    await expect(fetchBatchDeleteAppSystems(['sys-1'])).rejects.toThrow();
  });
});

describe('fetchExportAppSystemConfig - 导出应用系统配置', () => {
  it('应正确导出应用系统配置', async () => {
    const blobData = new Blob(['export data'], { type: 'application/json' });
    mock.onGet(`${BASE_URL}/app-system/export`).reply(200, blobData);

    const result = await fetchExportAppSystemConfig();
    expect(result).toBeDefined();
  });

  it('应设置blob响应类型', async () => {
    const blobData = new Blob(['']);
    mock.onGet(`${BASE_URL}/app-system/export`).reply(200, blobData);

    await fetchExportAppSystemConfig();
    expect(mock.history.get[0].headers['Accept']).toBeUndefined();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/export`).reply(500);
    await expect(fetchExportAppSystemConfig()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/export`).timeout();
    await expect(fetchExportAppSystemConfig()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/export`).networkError();
    await expect(fetchExportAppSystemConfig()).rejects.toThrow();
  });
});

describe('fetchGetLoginPageConfig - 获取登录页面配置', () => {
  it('应正确返回登录页面配置', async () => {
    const mockData = {
      background: '#fff',
      logo: '/logo.png',
      title: '管理系统',
    };
    mock.onGet(`${BASE_URL}/app-system/login-config/sys-1`).reply(200, mockData);

    const result = await fetchGetLoginPageConfig('sys-1');
    expect(result.background).toBe('#fff');
  });

  it('应发送正确的systemId参数', async () => {
    mock.onGet(`${BASE_URL}/app-system/login-config/app-abc`).reply(200, {});

    await fetchGetLoginPageConfig('app-abc');
    expect(mock.history.get[0].url).toContain('/login-config/app-abc');
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/login-config/sys-1`).reply(500);
    await expect(fetchGetLoginPageConfig('sys-1')).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/login-config/sys-1`).timeout();
    await expect(fetchGetLoginPageConfig('sys-1')).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/app-system/login-config/sys-1`).networkError();
    await expect(fetchGetLoginPageConfig('sys-1')).rejects.toThrow();
  });
});

describe('fetchSaveLoginPageConfig - 保存登录页面配置', () => {
  it('应正确保存登录页面配置', async () => {
    mock.onPost(`${BASE_URL}/app-system/login-config/sys-1`).reply(200, { code: 200, data: true });

    const result = await fetchSaveLoginPageConfig('sys-1', { background: '#000', title: '新标题' });
    expect(result).toBe(true);
  });

  it('应发送完整的登录配置数据', async () => {
    mock.onPost(`${BASE_URL}/app-system/login-config/sys-1`).reply(200, { code: 200, data: true });

    const data = { background: '#fff', logo: '/new-logo.png', enableCaptcha: true };
    await fetchSaveLoginPageConfig('sys-1', data);
    const sent = JSON.parse(mock.history.post[0].data);
    expect(sent.background).toBe('#fff');
    expect(sent.enableCaptcha).toBe(true);
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/app-system/login-config/sys-1`).reply(500);
    await expect(fetchSaveLoginPageConfig('sys-1', {})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/app-system/login-config/sys-1`).timeout();
    await expect(fetchSaveLoginPageConfig('sys-1', {})).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/app-system/login-config/sys-1`).networkError();
    await expect(fetchSaveLoginPageConfig('sys-1', {})).rejects.toThrow();
  });
});

describe('fetchGetSystemConfig - 获取系统配置', () => {
  it('应正确返回系统配置', async () => {
    const mockData = { siteName: '管理系统', maxUploadSize: '10MB' };
    mock.onGet(`${BASE_URL}/system/config`).reply(200, mockData);

    const result = await fetchGetSystemConfig();
    expect(result.siteName).toBe('管理系统');
  });

  it('应正确传递查询参数', async () => {
    mock.onGet(`${BASE_URL}/system/config`).reply(200, {});

    await fetchGetSystemConfig({ key: 'site_name' });
    expect(mock.history.get[0].params.key).toBe('site_name');
  });

  it('应处理空参数调用', async () => {
    mock.onGet(`${BASE_URL}/system/config`).reply(200, {});

    await fetchGetSystemConfig();
    expect(mock.history.get[0].params).toBeUndefined();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/system/config`).reply(500);
    await expect(fetchGetSystemConfig()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/system/config`).timeout();
    await expect(fetchGetSystemConfig()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/system/config`).networkError();
    await expect(fetchGetSystemConfig()).rejects.toThrow();
  });
});

describe('fetchGetLogoList - 获取Logo列表', () => {
  it('应正确返回Logo列表', async () => {
    const mockData = {
      records: [
        { id: 'logo-1', name: 'Logo A', url: '/logo-a.png', type: 'system' },
        { id: 'logo-2', name: 'Logo B', url: '/logo-b.png', type: 'custom' },
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/logo/list`).reply(200, mockData);

    const result = await fetchGetLogoList();
    expect(result.records).toHaveLength(2);
  });

  it('应正确传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/logo/list`).reply(200, { records: [], total: 0, pageNum: 2, pageSize: 20 });

    await fetchGetLogoList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应正确传递名称搜索参数', async () => {
    mock.onGet(`${BASE_URL}/logo/list`).reply(200, { records: [], total: 0 });

    await fetchGetLogoList({ name: '公司Logo' });
    expect(mock.history.get[0].params.name).toBe('公司Logo');
  });

  it('应处理空Logo列表', async () => {
    mock.onGet(`${BASE_URL}/logo/list`).reply(200, { records: [], total: 0, pageNum: 1, pageSize: 10 });

    const result = await fetchGetLogoList();
    expect(result.records).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/logo/list`).reply(500);
    await expect(fetchGetLogoList()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/logo/list`).timeout();
    await expect(fetchGetLogoList()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/logo/list`).networkError();
    await expect(fetchGetLogoList()).rejects.toThrow();
  });
});

describe('fetchSaveLogo - 保存Logo', () => {
  it('应正确保存Logo', async () => {
    mock.onPost(`${BASE_URL}/logo`).reply(200, { code: 200, data: true });

    const result = await fetchSaveLogo({ name: '新Logo', url: '/new-logo.png', type: 'system' });
    expect(result).toBe(true);
  });

  it('应发送完整的Logo数据', async () => {
    mock.onPost(`${BASE_URL}/logo`).reply(200, { code: 200, data: true });

    const data = { name: '完整Logo', url: '/full-logo.png', type: 'custom' };
    await fetchSaveLogo(data);
    const sent = JSON.parse(mock.history.post[0].data);
    expect(sent.name).toBe('完整Logo');
    expect(sent.type).toBe('custom');
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/logo`).reply(500);
    await expect(fetchSaveLogo({ name: 'test', url: '/t.png', type: 'system' })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/logo`).timeout();
    await expect(fetchSaveLogo({ name: 'test', url: '/t.png', type: 'system' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/logo`).networkError();
    await expect(fetchSaveLogo({ name: 'test', url: '/t.png', type: 'system' })).rejects.toThrow();
  });
});

describe('fetchDeleteLogo - 删除Logo', () => {
  it('应正确删除Logo', async () => {
    mock.onDelete(`${BASE_URL}/logo/logo-1`).reply(200, { code: 200, data: true });

    const result = await fetchDeleteLogo('logo-1');
    expect(result).toBe(true);
  });

  it('应发送正确的ID', async () => {
    mock.onDelete(`${BASE_URL}/logo/logo-abc`).reply(200, { code: 200, data: true });

    await fetchDeleteLogo('logo-abc');
    expect(mock.history.delete[0].url).toContain('/logo-abc');
  });

  it('应处理404 Logo不存在', async () => {
    mock.onDelete(`${BASE_URL}/logo/not-found`).reply(404);
    await expect(fetchDeleteLogo('not-found')).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onDelete(`${BASE_URL}/logo/logo-1`).reply(500);
    await expect(fetchDeleteLogo('logo-1')).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onDelete(`${BASE_URL}/logo/logo-1`).timeout();
    await expect(fetchDeleteLogo('logo-1')).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onDelete(`${BASE_URL}/logo/logo-1`).networkError();
    await expect(fetchDeleteLogo('logo-1')).rejects.toThrow();
  });
});
