/**
 * 参数配置 API 测试
 * @description 测试 modules/system/config.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetConfigList,
  fetchGetConfigDetail,
  fetchCreateConfig,
  fetchUpdateConfig,
  fetchUpdateConfigByKey,
  fetchBatchDeleteConfig,
  fetchGetConfigByKey,
  fetchRefreshCache,
} from '@/service/api/system/config';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetConfigList - 获取参数配置列表', () => {
  it('should return config list', async () => {
    const mockData = {
      rows: [{ id: 1, configName: '系统名称', configKey: 'sys_name' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, mockData);

    const result = await fetchGetConfigList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, { rows: [], total: 0 });

    await fetchGetConfigList({ configName: '测试' });
    expect(mock.history.get[0].params.configName).toBe('测试');
  });
});

describe('fetchGetConfigDetail - 根据参数键名查询参数值', () => {
  it('should return config detail', async () => {
    const mockData = { id: 1, configKey: 'sys_name', configValue: '系统名称' };
    mock.onGet(`${BASE_URL}/system/config/configKey/sys_name`).reply(200, mockData);

    const result = await fetchGetConfigDetail('sys_name');
    expect(result.data.configKey).toBe('sys_name');
  });
});

describe('fetchCreateConfig - 新增参数配置', () => {
  it('should create config successfully', async () => {
    mock.onPost(`${BASE_URL}/system/config`).reply(200, true);

    const data = { configName: '新配置', configKey: 'new_key', configValue: 'value' };
    const result = await fetchCreateConfig(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchUpdateConfig - 修改参数配置', () => {
  it('should update config successfully', async () => {
    mock.onPut(`${BASE_URL}/system/config`).reply(200, true);

    const data = { id: 1, configName: '已更新', configKey: 'key', configValue: 'new_value' };
    const result = await fetchUpdateConfig(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchUpdateConfigByKey - 根据Key修改值', () => {
  it('should update config by key successfully', async () => {
    mock.onPut(`${BASE_URL}/system/config/updateByKey`).reply(200, true);

    const data = { configKey: 'sys_name', configValue: '新系统名称' };
    const result = await fetchUpdateConfigByKey(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchBatchDeleteConfig - 批量删除参数配置', () => {
  it('should delete configs successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/config/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteConfig([1, 2, 3]);
    expect(result.data).toBe(true);
  });

  it('should handle single id', async () => {
    mock.onDelete(`${BASE_URL}/system/config/1`).reply(200, true);

    const result = await fetchBatchDeleteConfig([1]);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetConfigByKey - 根据Key获取值', () => {
  it('should return config value', async () => {
    mock.onGet(`${BASE_URL}/system/config/configKey/sys_name`).reply(200, '系统名称');

    const result = await fetchGetConfigByKey('sys_name');
    expect(result.data).toBe('系统名称');
  });
});

describe('fetchRefreshCache - 刷新缓存', () => {
  it('should refresh cache successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/config/refreshCache`).reply(200, true);

    const result = await fetchRefreshCache();
    expect(result.data).toBe(true);
  });
});
