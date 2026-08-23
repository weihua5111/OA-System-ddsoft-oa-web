/**
 * 菜单管理 API 测试
 * @description 测试 menuManagement.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchGetDesignModuleDataList - 获取设计模块数据列表', () => {
  it('应正确返回设计模块数据列表', async () => {
    const mockData = {
      code: '0000',
      data: [
        { id: 1, name: '模块A', type: 'component' },
        { id: 2, name: '模块B', type: 'layout' },
      ],
    };
    mock.onGet(`${BASE_URL}/design/module/list`).reply(200, mockData);

    const result = await fetchGetDesignModuleDataList();
    expect(result.data.data).toHaveLength(2);
  });

  it('应正确处理空模块列表', async () => {
    mock.onGet(`${BASE_URL}/design/module/list`).reply(200, { code: '0000', data: [] });

    const result = await fetchGetDesignModuleDataList();
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/design/module/list`).reply(500);
    await expect(fetchGetDesignModuleDataList()).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/design/module/list`).reply(404);
    await expect(fetchGetDesignModuleDataList()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/design/module/list`).timeout();
    await expect(fetchGetDesignModuleDataList()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/design/module/list`).networkError();
    await expect(fetchGetDesignModuleDataList()).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/design/module/list`).reply(200, { code: '5000', msg: '获取模块失败' });
    await expect(fetchGetDesignModuleDataList()).rejects.toThrow();
  });

  it('应支持复杂模块数据结构', async () => {
    const mockData = {
      code: '0000',
      data: [
        {
          id: 10,
          name: '复杂模块',
          config: { width: 100, height: 50 },
          children: [{ id: 11, name: '子模块' }],
        },
      ],
    };
    mock.onGet(`${BASE_URL}/design/module/list`).reply(200, mockData);

    const result = await fetchGetDesignModuleDataList();
    expect(result.data.data[0].config.width).toBe(100);
  });
});

describe('fetchSaveDesignModuleData - 保存设计模块数据', () => {
  it('应正确保存设计模块数据', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(200, { code: '0000' });

    const result = await fetchSaveDesignModuleData({ id: 1, name: '模块A' });
    expect(result).toBeDefined();
  });

  it('应发送完整的设计模块数据', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(200, { code: '0000' });

    const data = { id: 5, name: '新模块', type: 'custom', config: { color: '#fff' } };
    await fetchSaveDesignModuleData(data);
    const sent = JSON.parse(mock.history.post[0].data);
    expect(sent.name).toBe('新模块');
    expect(sent.config.color).toBe('#fff');
  });

  it('应支持新建模块（无id）', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(200, { code: '0000' });

    const data = { name: '新建设计模块', type: 'component' };
    await fetchSaveDesignModuleData(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(500);
    await expect(fetchSaveDesignModuleData({ name: 'test' })).rejects.toThrow();
  });

  it('应处理400参数错误', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(400, { code: '4000', msg: '参数错误' });
    await expect(fetchSaveDesignModuleData({})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).timeout();
    await expect(fetchSaveDesignModuleData({ name: 'test' })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).networkError();
    await expect(fetchSaveDesignModuleData({ name: 'test' })).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(200, { code: '5000', msg: '保存失败' });
    await expect(fetchSaveDesignModuleData({ name: 'test' })).rejects.toThrow();
  });

  it('应处理无权限错误', async () => {
    mock.onPost(`${BASE_URL}/design/module/save`).reply(403, { code: '4030', msg: '无权限' });
    await expect(fetchSaveDesignModuleData({ name: 'test' })).rejects.toThrow();
  });
});

describe('fetchDeleteDesignModuleData - 删除设计模块数据', () => {
  it('应正确删除设计模块数据', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(200, { code: '0000' });

    const result = await fetchDeleteDesignModuleData({ mid: 1 });
    expect(result).toBeDefined();
  });

  it('应发送正确的mid参数', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(200, { code: '0000' });

    await fetchDeleteDesignModuleData({ mid: 10 });
    expect(mock.history.delete[0].params.mid).toBe(10);
  });

  it('应处理404模块不存在', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(404);
    await expect(fetchDeleteDesignModuleData({ mid: 9999 })).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(500);
    await expect(fetchDeleteDesignModuleData({ mid: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).timeout();
    await expect(fetchDeleteDesignModuleData({ mid: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).networkError();
    await expect(fetchDeleteDesignModuleData({ mid: 1 })).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(200, { code: '5000', msg: '删除失败' });
    await expect(fetchDeleteDesignModuleData({ mid: 1 })).rejects.toThrow();
  });

  it('应处理无权限错误', async () => {
    mock.onDelete(`${BASE_URL}/design/module/delete`).reply(403, { code: '4030', msg: '无权限' });
    await expect(fetchDeleteDesignModuleData({ mid: 1 })).rejects.toThrow();
  });
});
