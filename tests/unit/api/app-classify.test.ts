/**
 * 应用分类管理 API 测试
 * @description 测试 app-classify.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetAppClassifyList,
  fetchGetAllAppClassifies,
  fetchGetAppClassify,
  fetchCreateAppClassify,
  fetchUpdateAppClassify,
  fetchDeleteAppClassify,
  fetchBatchDeleteAppClassifies,
  fetchUpdateAppClassifySort,
  fetchUpdateAppClassifyStatus,
  fetchGetClassifyApps,
  fetchAddClassifyApp,
  fetchDeleteClassifyApp,
  fetchUpdateClassifyAppSort,
  fetchBatchAddClassifyApps,
  fetchExportClassifyConfig,
  fetchImportClassifyConfig,
} from '@/service/api/app-classify';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetAppClassifyList - 获取应用分类列表', () => {
  it('应成功返回应用分类列表', async () => {
    const mockData = [
      { id: 1, name: '分类1', code: 'code1', sort: 1, status: 1 },
      { id: 2, name: '分类2', code: 'code2', sort: 2, status: 1 },
    ];
    mock.onPost(`${BASE_URL}/sys/appClassify/list`).reply(200, mockData);

    const result = await fetchGetAppClassifyList({ pageNum: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
    expect(result.data[0].name).toBe('分类1');
  });

  it('应正确传递分页参数', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/list`).reply(200, []);

    await fetchGetAppClassifyList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.post[0].data).toContain('"pageNum":2');
    expect(mock.history.post[0].data).toContain('"pageSize":20');
  });

  it('应正确处理空数据', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/list`).reply(200, []);

    const result = await fetchGetAppClassifyList();
    expect(result.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/list`).reply(500, 'Server error');

    await expect(fetchGetAppClassifyList()).rejects.toThrow();
  });
});

describe('fetchGetAllAppClassifies - 获取所有应用分类树形结构', () => {
  it('应成功返回树形结构数据', async () => {
    const mockData = [
      { id: 1, name: '父分类', children: [{ id: 2, name: '子分类' }] },
    ];
    mock.onPost(`${BASE_URL}/sys/appClassify/getTree`).reply(200, mockData);

    const result = await fetchGetAllAppClassifies();
    expect(result.data).toHaveLength(1);
    expect(result.data[0].children).toHaveLength(1);
  });

  it('应处理错误响应', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/getTree`).reply(401, 'Unauthorized');

    await expect(fetchGetAllAppClassifies()).rejects.toThrow();
  });
});

describe('fetchGetAppClassify - 获取应用分类详情', () => {
  it('应成功返回分类详情', async () => {
    const mockData = { id: 1, name: '分类详情', code: 'detail', icon: 'icon1' };
    mock.onGet(`${BASE_URL}/sys/appClassify/get`).reply(200, mockData);

    const result = await fetchGetAppClassify(1);
    expect(result.data.name).toBe('分类详情');
    expect(mock.history.get[0].params.id).toBe(1);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/sys/appClassify/get`).reply(404, 'Not found');

    await expect(fetchGetAppClassify(999)).rejects.toThrow();
  });
});

describe('fetchCreateAppClassify - 新增应用分类', () => {
  it('应成功创建分类', async () => {
    const mockData = { id: 10, name: '新分类' };
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(200, mockData);

    const result = await fetchCreateAppClassify({ name: '新分类', code: 'new', sort: 1, status: 1 });
    expect(result.data.id).toBe(10);
  });

  it('应正确传递创建数据', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(200, {});

    await fetchCreateAppClassify({ name: '测试', code: 'test', sort: 5, status: 1 });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理验证失败错误', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(400, 'Validation failed');

    await expect(fetchCreateAppClassify({ name: '', code: '', sort: 0, status: 0 })).rejects.toThrow();
  });
});

describe('fetchUpdateAppClassify - 修改应用分类', () => {
  it('应成功更新分类', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(200, {});

    await expect(fetchUpdateAppClassify({ id: 1, name: '更新分类', code: 'updated', sort: 1, status: 1 })).resolves.toBeDefined();
  });
});

describe('fetchDeleteAppClassify - 删除应用分类', () => {
  it('应成功删除分类', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/del`).reply(200, true);

    const result = await fetchDeleteAppClassify(1);
    expect(result.data).toBe(true);
  });

  it('应正确传递删除ID', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/del`).reply(200, true);

    await fetchDeleteAppClassify(5);
    expect(mock.history.post[0].data).toContain('"id":5');
  });

  it('应处理删除失败', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/del`).reply(400, 'Delete failed');

    await expect(fetchDeleteAppClassify(1)).rejects.toThrow();
  });
});

describe('fetchBatchDeleteAppClassifies - 批量删除应用分类', () => {
  it('应成功批量删除', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/delBatch`).reply(200, true);

    const result = await fetchBatchDeleteAppClassifies([1, 2, 3]);
    expect(result.data).toBe(true);
    expect(mock.history.post[0].data).toContain('"ids":[1,2,3]');
  });
});

describe('fetchUpdateAppClassifySort - 修改应用分类排序', () => {
  it('应成功更新排序', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(200, {});

    await expect(fetchUpdateAppClassifySort([{ id: 1, sort: 10 }])).resolves.toBeDefined();
  });
});

describe('fetchUpdateAppClassifyStatus - 修改应用分类状态', () => {
  it('应成功更新状态', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(200, {});

    await expect(fetchUpdateAppClassifyStatus(1, 0)).resolves.toBeDefined();
    expect(mock.history.post[0].data).toContain('"id":1');
    expect(mock.history.post[0].data).toContain('"status":0');
  });
});

describe('fetchGetClassifyApps - 获取分类下的应用列表', () => {
  it('应成功返回应用列表', async () => {
    const mockData = [
      { id: 1, classifyId: 1, appId: 100, appName: '应用1' },
      { id: 2, classifyId: 1, appId: 101, appName: '应用2' },
    ];
    mock.onPost(`${BASE_URL}/sys/appClassify/getListByIds`).reply(200, mockData);

    const result = await fetchGetClassifyApps(1);
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchAddClassifyApp - 添加分类应用关联', () => {
  it('应成功添加关联', async () => {
    mock.onPost(`${BASE_URL}/sys/app/save`).reply(200, true);

    const result = await fetchAddClassifyApp({ classifyId: 1, appId: 100 });
    expect(result.data).toBe(true);
  });
});

describe('fetchDeleteClassifyApp - 删除分类应用关联', () => {
  it('应成功删除关联', async () => {
    mock.onPost(`${BASE_URL}/sys/app/del`).reply(200, true);

    const result = await fetchDeleteClassifyApp(1);
    expect(result.data).toBe(true);
  });
});

describe('fetchUpdateClassifyAppSort - 更新分类应用排序', () => {
  it('应成功更新排序', async () => {
    mock.onPost(`${BASE_URL}/sys/app/save`).reply(200, {});

    await expect(fetchUpdateClassifyAppSort([{ id: 1, sort: 5 }])).resolves.toBeDefined();
  });
});

describe('fetchBatchAddClassifyApps - 批量添加分类应用', () => {
  it('应成功批量添加', async () => {
    mock.onPost(`${BASE_URL}/sys/app/save`).reply(200, true);

    const result = await fetchBatchAddClassifyApps(1, [100, 101, 102]);
    expect(result.data).toBe(true);
  });
});

describe('fetchExportClassifyConfig - 导出分类配置', () => {
  it('应成功导出配置', async () => {
    const blobData = new Blob(['exported'], { type: 'application/vnd.ms-excel' });
    mock.onPost(`${BASE_URL}/sys/appClassify/export`).reply(200, blobData);

    const result = await fetchExportClassifyConfig();
    expect(result.data).toBeInstanceOf(Blob);
  });

  it('应处理导出错误', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/export`).reply(500, 'Export failed');

    await expect(fetchExportClassifyConfig()).rejects.toThrow();
  });
});

describe('fetchImportClassifyConfig - 导入分类配置', () => {
  it('应成功导入配置', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/import`).reply(200, true);

    const mockFile = new File([''], 'config.xlsx', { type: 'application/vnd.ms-excel' });
    const result = await fetchImportClassifyConfig(mockFile);
    expect(result.data).toBe(true);
  });
});
