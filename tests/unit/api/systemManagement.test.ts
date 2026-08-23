/**
 * 系统管理 API 测试
 * @description 测试 systemManagement.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchGetModuleTree - 获取模块树', () => {
  it('应正确返回模块树', async () => {
    const mockData = {
      code: '0000',
      data: [
        { id: 1, name: '模块A', children: [{ id: 2, name: '子模块A1' }] },
        { id: 3, name: '模块B', children: [] },
      ],
    };
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(200, mockData);

    const result = await fetchGetModuleTree();
    expect(result.data.data).toHaveLength(2);
  });

  it('应正确处理嵌套的模块结构', async () => {
    const mockData = {
      code: '0000',
      data: [
        {
          id: 1,
          name: '根模块',
          children: [
            { id: 2, name: '二级模块', children: [{ id: 3, name: '三级模块' }] },
          ],
        },
      ],
    };
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(200, mockData);

    const result = await fetchGetModuleTree();
    expect(result.data.data[0].children[0].children[0].name).toBe('三级模块');
  });

  it('应处理空模块树', async () => {
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(200, { code: '0000', data: [] });

    const result = await fetchGetModuleTree();
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(500);
    await expect(fetchGetModuleTree()).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(404);
    await expect(fetchGetModuleTree()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/system/module/tree`).timeout();
    await expect(fetchGetModuleTree()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/system/module/tree`).networkError();
    await expect(fetchGetModuleTree()).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/system/module/tree`).reply(200, { code: '5000', msg: '获取模块树失败' });
    await expect(fetchGetModuleTree()).rejects.toThrow();
  });
});

describe('fetchGetSystemConfigList - 获取系统配置列表', () => {
  it('应正确返回系统配置列表', async () => {
    const mockData = {
      code: '0000',
      data: [
        { id: 1, configKey: 'site_name', configValue: '管理系统' },
        { id: 2, configKey: 'max_upload_size', configValue: '10MB' },
      ],
    };
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, mockData);

    const result = await fetchGetSystemConfigList();
    expect(result.data.data).toHaveLength(2);
  });

  it('应正确处理复杂配置数据结构', async () => {
    const mockData = {
      code: '0000',
      data: [
        {
          id: 10,
          configKey: 'theme',
          configValue: '{"primary":"#1890ff","secondary":"#52c41a"}',
          configType: 'json',
          remark: '主题配置',
        },
      ],
    };
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, mockData);

    const result = await fetchGetSystemConfigList();
    expect(result.data.data[0].configType).toBe('json');
  });

  it('应处理空配置列表', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, { code: '0000', data: [] });

    const result = await fetchGetSystemConfigList();
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).reply(500);
    await expect(fetchGetSystemConfigList()).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).reply(404);
    await expect(fetchGetSystemConfigList()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).timeout();
    await expect(fetchGetSystemConfigList()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).networkError();
    await expect(fetchGetSystemConfigList()).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/system/config/list`).reply(200, { code: '5000', msg: '获取配置列表失败' });
    await expect(fetchGetSystemConfigList()).rejects.toThrow();
  });
});

describe('fetchUpdateSystemConfig - 更新系统配置', () => {
  it('应正确更新系统配置', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: '0000' });

    const result = await fetchUpdateSystemConfig({ id: 1, configKey: 'site_name', configValue: '新系统名称' });
    expect(result).toBeDefined();
  });

  it('应发送完整的配置更新数据', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: '0000' });

    const data = { id: 5, configKey: 'max_upload_size', configValue: '20MB', configType: 'string' };
    await fetchUpdateSystemConfig(data);
    const sent = JSON.parse(mock.history.put[0].data);
    expect(sent.configKey).toBe('max_upload_size');
    expect(sent.configValue).toBe('20MB');
  });

  it('应支持更新JSON类型配置', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: '0000' });

    const data = {
      id: 10,
      configKey: 'theme',
      configValue: '{"primary":"#f00","secondary":"#0f0"}',
      configType: 'json',
    };
    await fetchUpdateSystemConfig(data);
    const sent = JSON.parse(mock.history.put[0].data);
    expect(sent.configType).toBe('json');
    expect(sent.configValue).toContain('#f00');
  });

  it('应处理404配置不存在', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(404);
    await expect(fetchUpdateSystemConfig({ id: 9999 })).rejects.toThrow();
  });

  it('应处理400参数错误', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(400, { code: '4000', msg: '参数错误' });
    await expect(fetchUpdateSystemConfig({})).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(500);
    await expect(fetchUpdateSystemConfig({ id: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).timeout();
    await expect(fetchUpdateSystemConfig({ id: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).networkError();
    await expect(fetchUpdateSystemConfig({ id: 1 })).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(200, { code: '5000', msg: '更新配置失败' });
    await expect(fetchUpdateSystemConfig({ id: 1 })).rejects.toThrow();
  });

  it('应处理无权限错误', async () => {
    mock.onPut(`${BASE_URL}/system/config/update`).reply(403, { code: '4030', msg: '无权限' });
    await expect(fetchUpdateSystemConfig({ id: 1 })).rejects.toThrow();
  });
});
