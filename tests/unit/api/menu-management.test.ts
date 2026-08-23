/**
 * 菜单管理 API 测试
 * @description 测试 menuManagement.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetDesignModuleDataList,
  fetchSaveDesignModuleData,
  fetchDeleteDesignModuleData,
} from '@/service/api/menuManagement';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetDesignModuleDataList - 获取设计模块数据列表', () => {
  it('should return design module data list', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: 1, moduleName: '模块1', config: {} },
        { id: 2, moduleName: '模块2', config: {} },
      ],
    };
    mock.onGet(`${BASE_URL}/design/module/list`).reply(200, mockData);

    const result = await fetchGetDesignModuleDataList();
    expect(result.data.data).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/design/module/list`).reply(200, mockData);

    const result = await fetchGetDesignModuleDataList();
    expect(result.data.data).toHaveLength(0);
  });

  it('should return module with config', async () => {
    const mockData = {
      code: 200,
      data: [{ id: 1, moduleName: '导航模块', config: { style: 'horizontal' } }],
    };
    mock.onGet(`${BASE_URL}/design/module/list`).reply(200, mockData);

    const result = await fetchGetDesignModuleDataList();
    expect(result.data.data[0].config.style).toBe('horizontal');
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/design/module/list`).reply(500, 'Server error');

    await expect(fetchGetDesignModuleDataList()).rejects.toThrow();
  });
});

describe('fetchSaveDesignModuleData - 保存设计模块数据', () => {
  it('should save design module successfully', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(200, { code: 200 });

    const data = { moduleName: '新模块', config: { style: 'vertical' } };
    await expect(fetchSaveDesignModuleData(data)).resolves.toBeDefined();
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(200, { code: 200 });

    const data = { id: 1, moduleName: '更新模块', config: { bgColor: '#fff' } };
    await fetchSaveDesignModuleData(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should handle save with new module', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(200, { code: 200, data: { id: 10 } });

    const data = { moduleName: '全新模块', config: {} };
    const result = await fetchSaveDesignModuleData(data);
    expect(result).toBeDefined();
  });

  it('should handle save error', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(500, 'Save failed');

    await expect(fetchSaveDesignModuleData({ moduleName: 'test' })).rejects.toThrow();
  });
});

describe('fetchDeleteDesignModuleData - 删除设计模块数据', () => {
  it('should delete design module successfully', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(200, { code: 200 });

    await expect(fetchDeleteDesignModuleData({ mid: 1 })).resolves.toBeDefined();
  });

  it('should pass mid parameter correctly', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(200, { code: 200 });

    await fetchDeleteDesignModuleData({ mid: 123 });
    expect(mock.history.delete[0].params.mid).toBe(123);
  });

  it('should handle delete non-existent module', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(404, { code: 404, message: 'Module not found' });

    await expect(fetchDeleteDesignModuleData({ mid: 999 })).rejects.toThrow();
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(500, 'Delete failed');

    await expect(fetchDeleteDesignModuleData({ mid: 1 })).rejects.toThrow();
  });
});
