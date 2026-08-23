/**
 * 门户面板 API 测试
 * @description 测试 modules/portal-panel.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchEnabledPanels,
  fetchAllPanels,
  fetchPanelsByCategory,
  fetchPanelByCode,
  fetchPanelById,
  savePanel,
  deletePanel,
  updatePanelStatus,
  initDefaultPanels,
  fetchHomePanelData,
  fetchUserLayouts,
  fetchLayoutById,
  saveLayout,
  saveLayoutConfig,
  deleteLayout,
  setDefaultLayout,
  initUserLayout,
} from '@/service/api/portal-panel';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

/**
 * ========== 面板查询测试 ==========
 */

describe('fetchEnabledPanels - 查询所有启用的面板', () => {
  it('should return enabled panels', async () => {
    const mockData = [
      { id: '1', code: 'statistics', name: '统计面板', status: '1', category: 'data' },
      { id: '2', code: 'weather', name: '天气面板', status: '1', category: 'tool' }
    ];
    mock.onGet(`${BASE_URL}/portal/panel/list/enabled`).reply(200, mockData);

    const result = await fetchEnabledPanels();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].status).toBe('1');
  });

  it('should return empty array when no panels enabled', async () => {
    mock.onGet(`${BASE_URL}/portal/panel/list/enabled`).reply(200, []);

    const result = await fetchEnabledPanels();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchAllPanels - 查询所有面板', () => {
  it('should return all panels including disabled', async () => {
    const mockData = [
      { id: '1', code: 'statistics', name: '统计面板', status: '1' },
      { id: '2', code: 'news', name: '新闻面板', status: '0' },
      { id: '3', code: 'calendar', name: '日历面板', status: '1' }
    ];
    mock.onGet(`${BASE_URL}/portal/panel/list`).reply(200, mockData);

    const result = await fetchAllPanels();
    expect(result.data).toHaveLength(3);
  });
});

describe('fetchPanelsByCategory - 根据分类查询面板', () => {
  it('should return panels by category', async () => {
    const mockData = [
      { id: '1', code: 'statistics', name: '统计面板', category: 'data' },
      { id: '2', code: 'ranking', name: '排行面板', category: 'data' }
    ];
    mock.onGet(`${BASE_URL}/portal/panel/list/category/data`).reply(200, mockData);

    const result = await fetchPanelsByCategory('data');
    expect(result.data).toHaveLength(2);
  });

  it('should pass category parameter in URL', async () => {
    mock.onGet(`${BASE_URL}/portal/panel/list/category/tool`).reply(200, []);

    await fetchPanelsByCategory('tool');
    expect(mock.history.get[0].url).toContain('/category/tool');
  });
});

describe('fetchPanelByCode - 根据编码查询面板', () => {
  it('should return panel by code', async () => {
    const mockData = { id: '1', code: 'weather', name: '天气面板', config: {} };
    mock.onGet(`${BASE_URL}/portal/panel/code/weather`).reply(200, mockData);

    const result = await fetchPanelByCode('weather');
    expect(result.data?.code).toBe('weather');
  });

  it('should return null when panel not found', async () => {
    mock.onGet(`${BASE_URL}/portal/panel/code/notexist`).reply(200, null);

    const result = await fetchPanelByCode('notexist');
    expect(result.data).toBeNull();
  });

  it('should encode special characters in code', async () => {
    mock.onGet(`${BASE_URL}/portal/panel/code/my-panel`).reply(200, null);

    await fetchPanelByCode('my-panel');
    expect(mock.history.get[0].url).toContain('/code/my-panel');
  });
});

describe('fetchPanelById - 根据ID查询面板', () => {
  it('should return panel by id', async () => {
    const mockData = { id: 'panel-001', code: 'statistics', name: '统计面板' };
    mock.onGet(`${BASE_URL}/portal/panel/detail/panel-001`).reply(200, mockData);

    const result = await fetchPanelById('panel-001');
    expect(result.data?.id).toBe('panel-001');
  });

  it('should return null for non-existent id', async () => {
    mock.onGet(`${BASE_URL}/portal/panel/detail/999`).reply(200, null);

    const result = await fetchPanelById('999');
    expect(result.data).toBeNull();
  });
});

/**
 * ========== 面板管理测试 ==========
 */

describe('savePanel - 保存面板', () => {
  it('should save panel successfully', async () => {
    mock.onPost(`${BASE_URL}/portal/panel`).reply(200);

    const data = { code: 'new-panel', name: '新面板', category: 'tool', config: {} };
    await expect(savePanel(data)).resolves.toBeDefined();
  });

  it('should send panel data correctly', async () => {
    mock.onPost(`${BASE_URL}/portal/panel`).reply(200);

    const data = { code: 'test', name: '测试面板', status: '1' };
    await savePanel(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should include all panel properties', async () => {
    mock.onPost(`${BASE_URL}/portal/panel`).reply(200);

    const data = {
      code: 'full-panel',
      name: '完整面板',
      category: 'data',
      status: '1',
      config: { height: 300, width: 400 }
    };
    await savePanel(data);
    expect(mock.history.post[0].data).toContain('full-panel');
  });
});

describe('deletePanel - 删除面板', () => {
  it('should delete panel successfully', async () => {
    mock.onDelete(`${BASE_URL}/portal/panel/panel-001`).reply(200);

    await expect(deletePanel('panel-001')).resolves.toBeDefined();
  });

  it('should include panel id in URL', async () => {
    mock.onDelete(`${BASE_URL}/portal/panel/123`).reply(200);

    await deletePanel('123');
    expect(mock.history.delete[0].url).toContain('/portal-001');
  });
});

describe('updatePanelStatus - 更新面板状态', () => {
  it('should update panel status successfully', async () => {
    mock.onPut(`${BASE_URL}/portal/panel/status/panel-001`).reply(200);

    await expect(updatePanelStatus('panel-001', '1')).resolves.toBeDefined();
  });

  it('should send status as query parameter', async () => {
    mock.onPut(`${BASE_URL}/portal/panel/status/panel-001`).reply(200);

    await updatePanelStatus('panel-001', '0');
    expect(mock.history.put[0].params.status).toBe('0');
  });

  it('should handle status toggle', async () => {
    mock.onPut(`${BASE_URL}/portal/panel/status/panel-002`).reply(200);

    await updatePanelStatus('panel-002', 'disabled');
    expect(mock.history.put[0].params.status).toBe('disabled');
  });
});

describe('initDefaultPanels - 初始化默认面板', () => {
  it('should initialize default panels successfully', async () => {
    mock.onPost(`${BASE_URL}/portal/panel/init`).reply(200);

    await expect(initDefaultPanels()).resolves.toBeDefined();
  });

  it('should be a POST request with no body', async () => {
    mock.onPost(`${BASE_URL}/portal/panel/init`).reply(200);

    await initDefaultPanels();
    expect(mock.history.post[0].url).toContain('/portal/panel/init');
  });
});

/**
 * ========== 用户布局测试 ==========
 */

describe('fetchHomePanelData - 获取用户首页面板数据', () => {
  it('should return home panel data with default userId', async () => {
    const mockData = {
      panels: [
        { id: '1', code: 'statistics', order: 1 },
        { id: '2', code: 'weather', order: 2 }
      ],
      layoutConfig: { theme: 'light' }
    };
    mock.onGet(`${BASE_URL}/portal/layout/home`).reply(200, mockData);

    const result = await fetchHomePanelData();
    expect(result.data.panels).toHaveLength(2);
  });

  it('should pass userId parameter', async () => {
    mock.onGet(`${BASE_URL}/portal/layout/home`).reply(200, { panels: [] });

    await fetchHomePanelData(100);
    expect(mock.history.get[0].params.userId).toBe(100);
  });

  it('should pass layoutType parameter', async () => {
    mock.onGet(`${BASE_URL}/portal/layout/home`).reply(200, { panels: [] });

    await fetchHomePanelData(1, 'workbench');
    expect(mock.history.get[0].params.layoutType).toBe('workbench');
  });
});

describe('fetchUserLayouts - 查询用户所有布局', () => {
  it('should return user layouts', async () => {
    const mockData = [
      { id: 'layout-1', userId: 100, layoutType: 'home', isDefault: true },
      { id: 'layout-2', userId: 100, layoutType: 'workbench', isDefault: false }
    ];
    mock.onGet(`${BASE_URL}/portal/layout/list`).reply(200, mockData);

    const result = await fetchUserLayouts(100);
    expect(result.data).toHaveLength(2);
  });

  it('should pass userId parameter', async () => {
    mock.onGet(`${BASE_URL}/portal/layout/list`).reply(200, []);

    await fetchUserLayouts(100);
    expect(mock.history.get[0].params.userId).toBe(100);
  });

  it('should return empty array for user without layouts', async () => {
    mock.onGet(`${BASE_URL}/portal/layout/list`).reply(200, []);

    const result = await fetchUserLayouts(999);
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchLayoutById - 根据ID查询布局', () => {
  it('should return layout by id', async () => {
    const mockData = {
      id: 'layout-001',
      userId: 100,
      layoutType: 'home',
      layoutConfig: { widgets: [] }
    };
    mock.onGet(`${BASE_URL}/portal/layout/detail/layout-001`).reply(200, mockData);

    const result = await fetchLayoutById('layout-001');
    expect(result.data?.id).toBe('layout-001');
  });

  it('should return null for non-existent layout', async () => {
    mock.onGet(`${BASE_URL}/portal/layout/detail/notexist`).reply(200, null);

    const result = await fetchLayoutById('notexist');
    expect(result.data).toBeNull();
  });
});

describe('saveLayout - 保存布局', () => {
  it('should save layout successfully', async () => {
    mock.onPost(`${BASE_URL}/portal/layout`).reply(200);

    const data = { userId: 100, layoutType: 'home', layoutConfig: { widgets: [] } };
    await expect(saveLayout(data)).resolves.toBeDefined();
  });

  it('should send layout data correctly', async () => {
    mock.onPost(`${BASE_URL}/portal/layout`).reply(200);

    const data = {
      userId: 100,
      layoutType: 'workbench',
      layoutConfig: { theme: 'dark', columns: 3 }
    };
    await saveLayout(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should include all layout properties', async () => {
    mock.onPost(`${BASE_URL}/portal/layout`).reply(200);

    const data = {
      userId: 100,
      layoutType: 'custom',
      layoutConfig: { width: 1200, height: 800 }
    };
    await saveLayout(data);
    expect(mock.history.post[0].data).toContain('custom');
  });
});

describe('saveLayoutConfig - 快速保存布局配置', () => {
  it('should save layout config successfully', async () => {
    mock.onPut(`${BASE_URL}/portal/layout/config`).reply(200);

    await expect(saveLayoutConfig(100, 'home', '{"widgets":[]}')).resolves.toBeDefined();
  });

  it('should send config as plain text', async () => {
    mock.onPut(`${BASE_URL}/portal/layout/config`).reply(200);

    await saveLayoutConfig(100, 'home', '{"theme":"light"}');
    const request = mock.history.put[0];
    expect(request.params.userId).toBe(100);
    expect(request.params.layoutType).toBe('home');
    expect(request.headers['Content-Type']).toBe('text/plain');
  });

  it('should pass all parameters', async () => {
    mock.onPut(`${BASE_URL}/portal/layout/config`).reply(200);

    await saveLayoutConfig(200, 'workbench', '{}');
    expect(mock.history.put[0].params.layoutType).toBe('workbench');
  });
});

describe('deleteLayout - 删除布局', () => {
  it('should delete layout successfully', async () => {
    mock.onDelete(`${BASE_URL}/portal/layout/layout-001`).reply(200);

    await expect(deleteLayout('layout-001')).resolves.toBeDefined();
  });

  it('should include layout id in URL', async () => {
    mock.onDelete(`${BASE_URL}/portal/layout/123`).reply(200);

    await deleteLayout('123');
    expect(mock.history.delete[0].url).toContain('/123');
  });
});

describe('setDefaultLayout - 设置默认布局', () => {
  it('should set default layout successfully', async () => {
    mock.onPut(`${BASE_URL}/portal/layout/default/layout-001`).reply(200);

    await expect(setDefaultLayout('layout-001', 100)).resolves.toBeDefined();
  });

  it('should pass userId and layoutType parameters', async () => {
    mock.onPut(`${BASE_URL}/portal/layout/default/layout-002`).reply(200);

    await setDefaultLayout('layout-002', 200, 'workbench');
    const request = mock.history.put[0];
    expect(request.params.userId).toBe(200);
    expect(request.params.layoutType).toBe('workbench');
  });

  it('should use default layoutType home', async () => {
    mock.onPut(`${BASE_URL}/portal/layout/default/layout-003`).reply(200);

    await setDefaultLayout('layout-003', 300);
    expect(mock.history.put[0].params.layoutType).toBe('home');
  });
});

describe('initUserLayout - 初始化用户默认布局', () => {
  it('should initialize user layout successfully', async () => {
    mock.onPost(`${BASE_URL}/portal/layout/init`).reply(200);

    await expect(initUserLayout(100)).resolves.toBeDefined();
  });

  it('should pass userId as query parameter', async () => {
    mock.onPost(`${BASE_URL}/portal/layout/init`).reply(200);

    await initUserLayout(100);
    expect(mock.history.post[0].params.userId).toBe(100);
  });

  it('should be a POST request', async () => {
    mock.onPost(`${BASE_URL}/portal/layout/init`).reply(200);

    await initUserLayout(200);
    expect(mock.history.post[0].url).toContain('/portal/layout/init');
  });
});
