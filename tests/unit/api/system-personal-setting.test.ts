/**
 * 个人设置 API 测试
 * @description 测试 modules/system/personal-setting.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetSystemConfig,
  fetchSaveBasicsConfig,
  fetchUpdateSystemConfig,
  fetchGetHomePageConfig,
  fetchSaveHomePageConfig,
  fetchGetPersonalFlowConfig,
  fetchSavePersonalFlowConfig,
  fetchGetQuickComments,
  fetchSaveQuickComments,
  fetchGetFlowNotifyConfig,
  fetchSaveFlowNotifyConfig,
  fetchGetSignPreference,
  fetchSaveSignPreference,
} from '@/service/api/system/personal-setting';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetSystemConfig - 获取系统设置数据', () => {
  it('should return system config', async () => {
    const mockData = {
      systemName: 'OA系统',
      logo: '/logo.png',
      userLimit: 100,
    };
    mock.onGet(`${BASE_URL}/system/config/getSystemConfig`).reply(200, mockData);

    const result = await fetchGetSystemConfig();
    expect(result.data.systemName).toBe('OA系统');
  });
});

describe('fetchSaveBasicsConfig - 保存系统基础设置', () => {
  it('should save basics config successfully', async () => {
    mock.onPost(`${BASE_URL}/system/config/saveBasicsConfig`).reply(200, true);

    const data = { systemName: '新系统', logo: '/new-logo.png' };
    const result = await fetchSaveBasicsConfig(data);
    expect(result.data).toBe(true);
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/system/config/saveBasicsConfig`).reply(200, true);

    const data = { watermarkEnabled: true, watermarkText: '测试水印' };
    await fetchSaveBasicsConfig(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateSystemConfig - 更新系统设置', () => {
  it('should update system config successfully', async () => {
    mock.onPut(`${BASE_URL}/system/config/updateSystemConfig`).reply(200, true);

    const data = { theme: 'dark', language: 'zh-CN' };
    const result = await fetchUpdateSystemConfig(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetHomePageConfig - 获取首页导航配置', () => {
  it('should return home page config', async () => {
    const mockData = {
      navigation: [{ name: '首页', url: '/' }],
      shortcuts: [],
    };
    mock.onGet(`${BASE_URL}/system/homePage/get`).reply(200, mockData);

    const result = await fetchGetHomePageConfig();
    expect(result.data.navigation).toBeDefined();
  });
});

describe('fetchSaveHomePageConfig - 保存首页导航配置', () => {
  it('should save home page config successfully', async () => {
    mock.onPost(`${BASE_URL}/system/homePage/save`).reply(200, true);

    const data = { navigation: [], shortcuts: [] };
    const result = await fetchSaveHomePageConfig(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetPersonalFlowConfig - 获取个人流程设置', () => {
  it('should return personal flow config', async () => {
    const mockData = {
      defaultStartFlow: 'flow-001',
      autoSaveInterval: 30,
      showProcessDiagram: true,
    };
    mock.onGet(`${BASE_URL}/system/personal/flow/getConfig`).reply(200, mockData);

    const result = await fetchGetPersonalFlowConfig();
    expect(result.data.autoSaveInterval).toBe(30);
  });
});

describe('fetchSavePersonalFlowConfig - 保存个人流程设置', () => {
  it('should save personal flow config successfully', async () => {
    mock.onPost(`${BASE_URL}/system/personal/flow/saveConfig`).reply(200, true);

    const data = { defaultStartFlow: 'flow-002', autoSaveInterval: 60 };
    const result = await fetchSavePersonalFlowConfig(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetQuickComments - 获取快捷意见列表', () => {
  it('should return quick comments list', async () => {
    const mockData = [
      { id: 1, content: '同意', type: 1 },
      { id: 2, content: '不同意', type: 1 },
    ];
    mock.onGet(`${BASE_URL}/system/personal/flow/quickComments`).reply(200, mockData);

    const result = await fetchGetQuickComments();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchSaveQuickComments - 保存快捷意见', () => {
  it('should save quick comments successfully', async () => {
    mock.onPost(`${BASE_URL}/system/personal/flow/saveQuickComments`).reply(200, true);

    const data = [{ content: '已阅', type: 1 }];
    const result = await fetchSaveQuickComments(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetFlowNotifyConfig - 获取流程通知配置', () => {
  it('should return flow notify config', async () => {
    const mockData = {
      enableLetter: true,
      enableEmail: false,
      notifyOnStart: true,
      notifyOnComplete: true,
    };
    mock.onGet(`${BASE_URL}/system/personal/flow/notifyConfig`).reply(200, mockData);

    const result = await fetchGetFlowNotifyConfig();
    expect(result.data.enableLetter).toBe(true);
  });
});

describe('fetchSaveFlowNotifyConfig - 保存流程通知配置', () => {
  it('should save flow notify config successfully', async () => {
    mock.onPost(`${BASE_URL}/system/personal/flow/saveNotifyConfig`).reply(200, true);

    const data = { enableSms: true, notifyOnApproval: true };
    const result = await fetchSaveFlowNotifyConfig(data);
    expect(result.data).toBe(true);
  });
});

describe('fetchGetSignPreference - 获取加签/减签偏好', () => {
  it('should return sign preference', async () => {
    const mockData = {
      allowAddSign: true,
      allowRemoveSign: false,
      maxAddSignCount: 3,
    };
    mock.onGet(`${BASE_URL}/system/personal/flow/signPreference`).reply(200, mockData);

    const result = await fetchGetSignPreference();
    expect(result.data.maxAddSignCount).toBe(3);
  });
});

describe('fetchSaveSignPreference - 保存加签/减签偏好', () => {
  it('should save sign preference successfully', async () => {
    mock.onPost(`${BASE_URL}/system/personal/flow/saveSignPreference`).reply(200, true);

    const data = { allowAddSign: true, maxAddSignCount: 5 };
    const result = await fetchSaveSignPreference(data);
    expect(result.data).toBe(true);
  });
});
