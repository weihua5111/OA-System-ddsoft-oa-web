/**
 * 系统管理 API 测试
 * @description 测试 systemManagement.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetModuleTree,
  fetchGetSystemConfigList,
  fetchUpdateSystemConfig,
} from '@/service/api/systemManagement';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetModuleTree - 获取模块树', () => {
  it('should return module tree', async () => {
    const mockData = {
      code: 200,
      data: [
        {
          id: 1,
          name: '系统模块',
          children: [
            { id: 2, name: '用户模块' },
            { id: 3, name: '角色模块' },
          ],
        },
      ],
    };
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(200, mockData);

    const result = await fetchGetModuleTree();
    expect(result.data.data).toHaveLength(1);
    expect(result.data.data[0].children).toHaveLength(2);
  });

  it('should handle nested tree structure', async () => {
    const mockData = {
      code: 200,
      data: [
        {
          id: 1,
          name: '根模块',
          children: [
            {
              id: 2,
              name: '子模块',
              children: [{ id: 3, name: '孙模块' }],
            },
          ],
        },
      ],
    };
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(200, mockData);

    const result = await fetchGetModuleTree();
    expect(result.data.data[0].children[0].children[0].name).toBe('孙模块');
  });

  it('should handle empty tree', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(200, mockData);

    const result = await fetchGetModuleTree();
    expect(result.data.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(500, 'Server error');

    await expect(fetchGetModuleTree()).rejects.toThrow();
  });
});

describe('fetchGetSystemConfigList - 获取系统配置列表', () => {
  it('should return system config list', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: 1, configKey: 'system.name', configValue: 'FlowEngine', configType: 'string' },
        { id: 2, configKey: 'system.version', configValue: '1.0.0', configType: 'string' },
      ],
    };
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, mockData);

    const result = await fetchGetSystemConfigList();
    expect(result.data.data).toHaveLength(2);
  });

  it('should return config with different types', async () => {
    const mockData = {
      code: 200,
      data: [
        { id: 1, configKey: 'bool.setting', configValue: 'true', configType: 'boolean' },
        { id: 2, configKey: 'number.setting', configValue: '100', configType: 'number' },
        { id: 3, configKey: 'json.setting', configValue: '{"key":"value"}', configType: 'json' },
      ],
    };
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, mockData);

    const result = await fetchGetSystemConfigList();
    expect(result.data.data[0].configType).toBe('boolean');
    expect(result.data.data[1].configType).toBe('number');
    expect(result.data.data[2].configType).toBe('json');
  });

  it('should handle empty config list', async () => {
    const mockData = { code: 200, data: [] };
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, mockData);

    const result = await fetchGetSystemConfigList();
    expect(result.data.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).reply(500, 'Server error');

    await expect(fetchGetSystemConfigList()).rejects.toThrow();
  });
});

describe('fetchUpdateSystemConfig - 更新系统配置', () => {
  it('should update config successfully', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: 200 });

    const data = { id: 1, configKey: 'system.name', configValue: 'NewName' };
    await expect(fetchUpdateSystemConfig(data)).resolves.toBeDefined();
  });

  it('should send correct data', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: 200 });

    const data = { id: 1, configValue: 'updated-value' };
    await fetchUpdateSystemConfig(data);
    expect(mock.history.put[0].data).toBeDefined();
  });

  it('should handle update with new config', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: 200 });

    const data = { configKey: 'new.config.key', configValue: 'new-value', configType: 'string' };
    await expect(fetchUpdateSystemConfig(data)).resolves.toBeDefined();
  });

  it('should handle update error', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(500, 'Update failed');

    await expect(fetchUpdateSystemConfig({ id: 1, configValue: 'test' })).rejects.toThrow();
  });

  it('should update multiple configs', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: 200 });

    const data = [
      { id: 1, configValue: 'value1' },
      { id: 2, configValue: 'value2' },
    ];
    await fetchUpdateSystemConfig(data);
    expect(mock.history.put[0].data).toBeDefined();
  });
});
