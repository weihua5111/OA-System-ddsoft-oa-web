/**
 * 桌面配置 API 测试
 * @description 测试 desktop/index.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  deleteDesktopConfig,
  fetchDefaultConfig,
  fetchDesktopConfigList,
  fetchPublicConfigs,
  saveDesktopConfig,
  setDefaultConfig
} from '@/service/api/desktop';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchDesktopConfigList - 获取桌面配置列表', () => {
  it('应返回桌面配置列表', async () => {
    const mockData = [
      { id: 1, configType: 1, userId: 'user-1', configContent: '{}' },
      { id: 2, configType: 1, userId: 'user-1', configContent: '{}' }
    ];
    mock.onGet(`${BASE_URL}/portal/desktop/list`).reply(200, mockData);

    const result = await fetchDesktopConfigList('user-1', 1);
    expect(result.data).toHaveLength(2);
  });

  it('应传递 userId 和 configType 参数', async () => {
    mock.onGet(`${BASE_URL}/portal/desktop/list`).reply(200, []);

    await fetchDesktopConfigList('user-123', 2);
    expect(mock.history.get[0].params.userId).toBe('user-123');
    expect(mock.history.get[0].params.configType).toBe(2);
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/portal/desktop/list`).reply(200, []);

    const result = await fetchDesktopConfigList('user-1', 1);
    expect(result.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/portal/desktop/list`).reply(500, 'Server error');

    await expect(fetchDesktopConfigList('user-1', 1)).rejects.toThrow();
  });
});

describe('fetchDefaultConfig - 获取默认配置', () => {
  it('应返回默认配置', async () => {
    const mockData = { id: 1, configType: 1, userId: 'user-1', configContent: '{}' };
    mock.onGet(`${BASE_URL}/portal/desktop/default`).reply(200, mockData);

    const result = await fetchDefaultConfig('user-1', 1);
    expect(result.data.id).toBe(1);
  });

  it('应传递正确的参数', async () => {
    mock.onGet(`${BASE_URL}/portal/desktop/default`).reply(200, null);

    await fetchDefaultConfig('user-456', 3);
    expect(mock.history.get[0].params.userId).toBe('user-456');
    expect(mock.history.get[0].params.configType).toBe(3);
  });

  it('应处理空配置', async () => {
    mock.onGet(`${BASE_URL}/portal/desktop/default`).reply(200, null);

    const result = await fetchDefaultConfig('user-1', 1);
    expect(result.data).toBeNull();
  });
});

describe('fetchPublicConfigs - 获取公共配置', () => {
  it('应返回公共配置列表', async () => {
    const mockData = [{ id: 1, configType: 1, configContent: '{}', isPublic: true }];
    mock.onGet(`${BASE_URL}/portal/desktop/public`).reply(200, mockData);

    const result = await fetchPublicConfigs(1);
    expect(result.data).toHaveLength(1);
  });

  it('应传递 configType 参数', async () => {
    mock.onGet(`${BASE_URL}/portal/desktop/public`).reply(200, []);

    await fetchPublicConfigs(2);
    expect(mock.history.get[0].params.configType).toBe(2);
  });

  it('应处理空配置列表', async () => {
    mock.onGet(`${BASE_URL}/portal/desktop/public`).reply(200, []);

    const result = await fetchPublicConfigs(1);
    expect(result.data).toHaveLength(0);
  });
});

describe('saveDesktopConfig - 保存配置', () => {
  it('应成功保存配置', async () => {
    mock.onPost(`${BASE_URL}/portal/desktop`).reply(200, 1);

    const result = await saveDesktopConfig({
      configType: 1,
      configContent: '{}'
    });
    expect(result.data).toBe(1);
  });

  it('应发送正确的配置数据', async () => {
    mock.onPost(`${BASE_URL}/portal/desktop`).reply(200, 1);

    await saveDesktopConfig({
      configType: 1,
      configContent: '{"theme":"dark"}'
    });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/portal/desktop`).reply(400, 'Validation failed');

    await expect(
      saveDesktopConfig({
        configType: 1,
        configContent: '{}'
      })
    ).rejects.toThrow();
  });
});

describe('deleteDesktopConfig - 删除配置', () => {
  it('应成功删除配置', async () => {
    mock.onDelete(`${BASE_URL}/portal/desktop/1`).reply(200);

    await expect(deleteDesktopConfig(1, 'user-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onDelete(`${BASE_URL}/portal/desktop/2`).reply(200);

    await deleteDesktopConfig(2, 'user-123');
    expect(mock.history.delete[0].params.userId).toBe('user-123');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/portal/desktop/999`).reply(404, 'Not found');

    await expect(deleteDesktopConfig(999, 'user-1')).rejects.toThrow();
  });
});

describe('setDefaultConfig - 设置默认配置', () => {
  it('应成功设置默认配置', async () => {
    mock.onPut(`${BASE_URL}/portal/desktop/1/default`).reply(200);

    await expect(setDefaultConfig(1, 'user-1', 1)).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onPut(`${BASE_URL}/portal/desktop/2/default`).reply(200);

    await setDefaultConfig(2, 'user-456', 3);
    const params = mock.history.put[0].params;
    expect(params.userId).toBe('user-456');
    expect(params.configType).toBe(3);
  });

  it('应处理设置失败', async () => {
    mock.onPut(`${BASE_URL}/portal/desktop/999/default`).reply(404, 'Not found');

    await expect(setDefaultConfig(999, 'user-1', 1)).rejects.toThrow();
  });
});
