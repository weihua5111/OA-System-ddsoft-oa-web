/**
 * 面板设置 API 测试
 * @description 测试 modules/panelSettings.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  getSettingList,
  getSettingDetail,
  createSetting,
  updateSetting,
  deleteSetting,
  saveSetting,
} from '@/service/api/panelSettings';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('getSettingList - 获取面板设置列表', () => {
  it('should return setting list with pagination', async () => {
    const mockData = {
      code: 0,
      msg: '操作成功',
      data: [
        { id: '1', name: '应用面板', type: 'appPanel' },
        { id: '2', name: '日历面板', type: 'calendarPanel' },
      ],
      totalCount: 2,
    };
    mock.onGet(`${BASE_URL}/oa/panel/settings`).reply(200, mockData);

    const result = await getSettingList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
    expect(result.totalCount).toBe(2);
  });

  it('should pass pagination parameters', async () => {
    mock.onGet(`${BASE_URL}/oa/panel/settings`).reply(200, { code: 0, data: [] });

    await getSettingList({ pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('should handle empty result', async () => {
    mock.onGet(`${BASE_URL}/oa/panel/settings`).reply(200, {
      code: 0,
      data: [],
      totalCount: 0,
    });

    const result = await getSettingList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(0);
    expect(result.totalCount).toBe(0);
  });
});

describe('getSettingDetail - 获取面板设置详情', () => {
  it('should return setting detail', async () => {
    const mockData = {
      code: 0,
      data: {
        id: '1',
        name: '应用面板',
        type: 'appPanel',
        parameter: '{"apps":["app1","app2"]}',
      },
    };
    mock.onGet(`${BASE_URL}/oa/panel/settings/1`).reply(200, mockData);

    const result = await getSettingDetail('1');
    expect(result.data.id).toBe('1');
    expect(result.data.name).toBe('应用面板');
  });

  it('should handle different setting types', async () => {
    const mockData = {
      code: 0,
      data: {
        id: '2',
        name: '日历面板',
        type: 'calendarPanel',
        parameter: '{"showEvents":true}',
      },
    };
    mock.onGet(`${BASE_URL}/oa/panel/settings/2`).reply(200, mockData);

    const result = await getSettingDetail('2');
    expect(result.data.type).toBe('calendarPanel');
  });
});

describe('createSetting - 创建面板设置', () => {
  it('should create setting successfully', async () => {
    const mockData = { code: 0, msg: '操作成功', data: { id: 'new-123' } };
    mock.onPost(`${BASE_URL}/oa/panel/settings`).reply(200, mockData);

    const data = {
      name: '新面板',
      type: 'appPanel',
      parameter: '{}',
    };
    const result = await createSetting(data);
    expect(result.data.id).toBe('new-123');
  });

  it('should send correct request body', async () => {
    mock.onPost(`${BASE_URL}/oa/panel/settings`).reply(200, { code: 0 });

    const data = { name: '测试面板', type: 'columnPanel' };
    await createSetting(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should create different panel types', async () => {
    const types = ['appPanel', 'calendarPanel', 'atlasPanel', 'messagePanel'];

    for (const type of types) {
      mock.onPost(`${BASE_URL}/oa/panel/settings`).reply(200, { code: 0, data: { id: `new-${type}` } });

      const data = { name: `${type}测试`, type };
      const result = await createSetting(data);
      expect(result.data.id).toBe(`new-${type}`);
    }
  });
});

describe('updateSetting - 更新面板设置', () => {
  it('should update setting successfully', async () => {
    mock.onPut(`${BASE_URL}/oa/panel/settings/1`).reply(200, { code: 0, msg: '更新成功' });

    const data = { name: '已更新面板', type: 'appPanel' };
    const result = await updateSetting('1', data);
    expect(result.data.code).toBe(0);
  });

  it('should include id in URL', async () => {
    mock.onPut(`${BASE_URL}/oa/panel/settings/test-id`).reply(200, { code: 0 });

    const data = { name: '更新' };
    await updateSetting('test-id', data);
    expect(mock.history.put[0].url).toContain('test-id');
  });

  it('should send correct update data', async () => {
    mock.onPut(`${BASE_URL}/oa/panel/settings/1`).reply(200, { code: 0 });

    const data = { name: '新名称', parameter: '{"key":"value"}' };
    await updateSetting('1', data);
    expect(mock.history.put[0].data).toBeDefined();
  });
});

describe('deleteSetting - 删除面板设置', () => {
  it('should delete setting successfully', async () => {
    mock.onDelete(`${BASE_URL}/oa/panel/settings/1`).reply(200, { code: 0, msg: '删除成功' });

    const result = await deleteSetting('1');
    expect(result.data.code).toBe(0);
  });

  it('should include id in URL', async () => {
    mock.onDelete(`${BASE_URL}/oa/panel/settings/del-123`).reply(200, { code: 0 });

    await deleteSetting('del-123');
    expect(mock.history.delete[0].url).toContain('del-123');
  });

  it('should handle concurrent deletes', async () => {
    mock.onDelete(/\/oa\/panel\/settings\/.+/).reply(200, { code: 0 });

    await Promise.all([
      deleteSetting('1'),
      deleteSetting('2'),
      deleteSetting('3'),
    ]);
    expect(mock.history.delete).toHaveLength(3);
  });
});

describe('saveSetting - 保存面板设置', () => {
  it('should create new setting when id is not provided', async () => {
    mock.onPost(`${BASE_URL}/oa/panel/settings`).reply(200, { code: 0, data: { id: 'created-1' } });

    const data = { name: '新建设置', type: 'appPanel' };
    const result = await saveSetting(data);
    expect(result.data.id).toBe('created-1');
    expect(mock.history.post).toHaveLength(1);
    expect(mock.history.put).toHaveLength(0);
  });

  it('should update existing setting when id is provided', async () => {
    mock.onPut(`${BASE_URL}/oa/panel/settings/existing-1`).reply(200, { code: 0 });

    const data = { id: 'existing-1', name: '已更新', type: 'calendarPanel' };
    await saveSetting(data);
    expect(mock.history.put).toHaveLength(1);
    expect(mock.history.post).toHaveLength(0);
  });

  it('should route to correct endpoint based on id presence', async () => {
    mock.onPost(`${BASE_URL}/oa/panel/settings`).reply(200, { code: 0, data: { id: 'new' } });
    mock.onPut(`${BASE_URL}/oa/panel/settings/existing`).reply(200, { code: 0 });

    await saveSetting({ name: '新建' });
    await saveSetting({ id: 'existing', name: '更新' });

    expect(mock.history.post).toHaveLength(1);
    expect(mock.history.put).toHaveLength(1);
  });
});

describe('面板类型常量测试', () => {
  it('PANEL_TYPE_OPTIONS should contain all panel types', async () => {
    const { PANEL_TYPE_OPTIONS } = await import('@/service/api/panelSettings');

    expect(PANEL_TYPE_OPTIONS).toContainEqual({ label: '应用面板', value: 'appPanel' });
    expect(PANEL_TYPE_OPTIONS).toContainEqual({ label: '日历面板', value: 'calendarPanel' });
    expect(PANEL_TYPE_OPTIONS).toContainEqual({ label: '图册面板', value: 'atlasPanel' });
    expect(PANEL_TYPE_OPTIONS).toContainEqual({ label: '组合面板', value: 'composePanel' });
  });

  it('PANEL_TYPE_MAP should map all panel types correctly', async () => {
    const { PANEL_TYPE_MAP } = await import('@/service/api/panelSettings');

    expect(PANEL_TYPE_MAP.appPanel).toBe('应用面板');
    expect(PANEL_TYPE_MAP.calendarPanel).toBe('日历面板');
    expect(PANEL_TYPE_MAP.atlasPanel).toBe('图册面板');
    expect(PANEL_TYPE_MAP.composePanel).toBe('组合面板');
  });
});

describe('错误处理测试', () => {
  it('should handle server error on getSettingList', async () => {
    mock.onGet(`${BASE_URL}/oa/panel/settings`).reply(500, { code: 500, msg: '服务器错误' });

    await expect(getSettingList({})).rejects.toThrow();
  });

  it('should handle server error on createSetting', async () => {
    mock.onPost(`${BASE_URL}/oa/panel/settings`).reply(400, { code: 400, msg: '参数错误' });

    await expect(createSetting({})).rejects.toThrow();
  });

  it('should handle network error on getSettingDetail', async () => {
    mock.onGet(`${BASE_URL}/oa/panel/settings/1`).networkErrorOnce();

    await expect(getSettingDetail('1')).rejects.toThrow();
  });
});
