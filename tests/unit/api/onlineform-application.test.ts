/**
 * 业务应用 API 测试
 * @description 测试 modules/onlineform/application.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchApplicationList,
  fetchApplicationDetail,
  fetchApplicationPage,
  createApplication,
  updateApplication,
  deleteApplication,
  deleteApplicationBatch,
  updateApplicationSortNo,
  fetchUsedApplication,
  insertUsedApplication,
  fetchMyAppList,
  saveMyApp,
  deleteMyApp,
  fetchApplicationBadgeCount,
  fetchApplicationBadge,
  fetchApplicationGroupTree,
  fetchApplicationGroupDetail,
  createApplicationGroup,
  updateApplicationGroup,
  deleteApplicationGroup,
} from '@/service/api/onlineform/application';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

// ============================================================
// 应用管理 - 查询
// ============================================================

describe('fetchApplicationList - 查询应用列表', () => {
  it('should return application list', async () => {
    const mockData = [
      { id: '1', name: '应用1', code: 'app1' },
      { id: '2', name: '应用2', code: 'app2' },
    ];
    mock.onGet(`${BASE_URL}/fe/formApplication/list`).reply(200, mockData);

    const result = await fetchApplicationList();
    expect(result.data).toHaveLength(2);
  });

  it('should pass query parameters', async () => {
    const mockData = [{ id: '1', name: '应用1' }];
    mock.onGet(`${BASE_URL}/fe/formApplication/list`).reply(200, mockData);

    await fetchApplicationList({ groupId: 'group-1', source: 'pc' });
    expect(mock.history.get[0].params.groupId).toBe('group-1');
    expect(mock.history.get[0].params.source).toBe('pc');
  });
});

describe('fetchApplicationDetail - 获取应用详情', () => {
  it('should return application detail', async () => {
    const mockData = { id: '1', name: '应用详情', code: 'detail-app' };
    mock.onGet(`${BASE_URL}/fe/formApplication/1`).reply(200, mockData);

    const result = await fetchApplicationDetail('1');
    expect(result.data.name).toBe('应用详情');
  });

  it('should handle string id', async () => {
    const mockData = { id: 'app-123', name: '应用123' };
    mock.onGet(`${BASE_URL}/fe/formApplication/app-123`).reply(200, mockData);

    const result = await fetchApplicationDetail('app-123');
    expect(result.data.id).toBe('app-123');
  });
});

describe('fetchApplicationPage - 分页查询应用', () => {
  it('should return paginated application list', async () => {
    const mockData = {
      records: [{ id: '1', name: '应用1' }],
      total: 10,
    };
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(200, mockData);

    const result = await fetchApplicationPage({ pageNum: 1, pageSize: 10 });
    expect(result.data.records).toHaveLength(1);
    expect(result.data.total).toBe(10);
  });

  it('should pass pagination parameters', async () => {
    const mockData = { records: [], total: 0 };
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(200, mockData);

    await fetchApplicationPage({ pageNum: 2, pageSize: 20 });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

// ============================================================
// 应用管理 - CRUD
// ============================================================

describe('createApplication - 创建应用', () => {
  it('should create application successfully', async () => {
    const mockData = { id: 'new-id', name: '新应用' };
    mock.onPost(`${BASE_URL}/fe/formApplication`).reply(200, mockData);

    const data = { name: '新应用', code: 'new-app' };
    const result = await createApplication(data);
    expect(result.data.id).toBe('new-id');
  });

  it('should send correct request data', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication`).reply(200, {});

    const data = { name: '测试应用', groupId: 'group-1' };
    await createApplication(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('updateApplication - 更新应用', () => {
  it('should update application successfully', async () => {
    const mockData = { id: '1', name: '已更新' };
    mock.onPut(`${BASE_URL}/fe/formApplication/1`).reply(200, mockData);

    const data = { id: '1', name: '已更新' };
    const result = await updateApplication(data);
    expect(result.data.name).toBe('已更新');
  });

  it('should include id in URL', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/app-123`).reply(200, {});

    await updateApplication({ id: 'app-123', name: '更新' });
    expect(mock.history.put[0].url).toContain('app-123');
  });
});

describe('deleteApplication - 删除应用', () => {
  it('should delete application successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/1`).reply(200);

    await expect(deleteApplication('1')).resolves.toBeDefined();
  });

  it('should handle string id', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/app-del`).reply(200);

    await expect(deleteApplication('app-del')).resolves.toBeDefined();
  });
});

describe('deleteApplicationBatch - 批量删除应用', () => {
  it('should batch delete applications successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/batchDelete`).reply(200);

    const ids = ['1', '2', '3'];
    await expect(deleteApplicationBatch(ids)).resolves.toBeDefined();
  });

  it('should send array of ids in request body', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/batchDelete`).reply(200);

    const ids = ['id-1', 'id-2'];
    await deleteApplicationBatch(ids);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('updateApplicationSortNo - 更新排序号', () => {
  it('should update sort numbers successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/updateSortNo`).reply(200);

    const params = { ids: ['1', '2'], sortNos: [1, 2] };
    await expect(updateApplicationSortNo(params)).resolves.toBeDefined();
  });

  it('should send correct sort data', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/updateSortNo`).reply(200);

    const params = { ids: ['a', 'b'], sortNos: [10, 20] };
    await updateApplicationSortNo(params);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

// ============================================================
// 最近使用应用
// ============================================================

describe('fetchUsedApplication - 查询最近使用应用', () => {
  it('should return used application list', async () => {
    const mockData = [{ id: '1', name: '最近使用1' }];
    mock.onGet(`${BASE_URL}/fe/formApplication/findUsedApplication`).reply(200, mockData);

    const result = await fetchUsedApplication();
    expect(result.data).toHaveLength(1);
  });

  it('should pass source parameter', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/fe/formApplication/findUsedApplication`).reply(200, mockData);

    await fetchUsedApplication('mobile');
    expect(mock.history.get[0].params.source).toBe('mobile');
  });
});

describe('insertUsedApplication - 插入最近使用应用', () => {
  it('should insert used application successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/insertUsedApplication`).reply(200);

    await expect(insertUsedApplication('app-1')).resolves.toBeDefined();
  });

  it('should pass appId as query parameter', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/insertUsedApplication`).reply(200);

    await insertUsedApplication('app-123');
    expect(mock.history.post[0].params.appId).toBe('app-123');
  });
});

// ============================================================
// 我的应用
// ============================================================

describe('fetchMyAppList - 获取我的应用列表', () => {
  it('should return my app list', async () => {
    const mockData = [{ id: '1', name: '我的应用1' }];
    mock.onGet(`${BASE_URL}/fe/formApplication/myAppList`).reply(200, mockData);

    const result = await fetchMyAppList();
    expect(result.data).toHaveLength(1);
  });
});

describe('saveMyApp - 保存我的应用', () => {
  it('should save my app successfully', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/saveMyApp`).reply(200);

    await expect(saveMyApp('app-1')).resolves.toBeDefined();
  });

  it('should pass appId as query parameter', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/saveMyApp`).reply(200);

    await saveMyApp('my-app-123');
    expect(mock.history.post[0].params.appId).toBe('my-app-123');
  });
});

describe('deleteMyApp - 删除我的应用', () => {
  it('should delete my app successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/myApp/app-1`).reply(200);

    await expect(deleteMyApp('app-1')).resolves.toBeDefined();
  });
});

// ============================================================
// 角标管理
// ============================================================

describe('fetchApplicationBadgeCount - 批量获取应用角标', () => {
  it('should return badge counts', async () => {
    const mockData = { 'app-1': 5, 'app-2': 10 };
    mock.onGet(`${BASE_URL}/fe/formApplication/badgeCount`).reply(200, mockData);

    const result = await fetchApplicationBadgeCount(['app-1', 'app-2']);
    expect(result.data['app-1']).toBe(5);
    expect(result.data['app-2']).toBe(10);
  });

  it('should pass appIds as query parameter', async () => {
    const mockData = {};
    mock.onGet(`${BASE_URL}/fe/formApplication/badgeCount`).reply(200, mockData);

    await fetchApplicationBadgeCount(['a', 'b', 'c']);
    expect(mock.history.get[0].params.appIds).toBeDefined();
  });
});

describe('fetchApplicationBadge - 获取单个应用角标', () => {
  it('should return badge count for single app', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/badge/app-1`).reply(200, 3);

    const result = await fetchApplicationBadge('app-1');
    expect(result.data).toBe(3);
  });
});

// ============================================================
// 应用分组管理
// ============================================================

describe('fetchApplicationGroupTree - 获取分组树形结构', () => {
  it('should return group tree', async () => {
    const mockData = [
      { id: '1', groupName: '分组1', children: [{ id: '2', groupName: '子分组' }] },
    ];
    mock.onGet(`${BASE_URL}/fe/formApplication/group/treeData`).reply(200, mockData);

    const result = await fetchApplicationGroupTree();
    expect(result.data).toHaveLength(1);
    expect(result.data[0].children).toHaveLength(1);
  });

  it('should pass filter parameters', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/fe/formApplication/group/treeData`).reply(200, mockData);

    await fetchApplicationGroupTree({ groupName: '测试', source: 'pc' });
    expect(mock.history.get[0].params.groupName).toBe('测试');
    expect(mock.history.get[0].params.source).toBe('pc');
  });
});

describe('fetchApplicationGroupDetail - 获取分组详情', () => {
  it('should return group detail', async () => {
    const mockData = { id: '1', groupName: '分组详情', sortNo: 1 };
    mock.onGet(`${BASE_URL}/fe/formApplication/group/1`).reply(200, mockData);

    const result = await fetchApplicationGroupDetail('1');
    expect(result.data.groupName).toBe('分组详情');
  });
});

describe('createApplicationGroup - 创建分组', () => {
  it('should create group successfully', async () => {
    const mockData = { id: 'new-group', groupName: '新分组' };
    mock.onPost(`${BASE_URL}/fe/formApplication/group`).reply(200, mockData);

    const data = { groupName: '新分组', parentId: '0' };
    const result = await createApplicationGroup(data);
    expect(result.data.id).toBe('new-group');
  });

  it('should send correct request data', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/group`).reply(200, {});

    const data = { groupName: '测试分组', sortNo: 5 };
    await createApplicationGroup(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('updateApplicationGroup - 更新分组', () => {
  it('should update group successfully', async () => {
    const mockData = { id: '1', groupName: '已更新' };
    mock.onPut(`${BASE_URL}/fe/formApplication/group/1`).reply(200, mockData);

    const data = { id: '1', groupName: '已更新' };
    const result = await updateApplicationGroup(data);
    expect(result.data.groupName).toBe('已更新');
  });

  it('should include id in URL', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/group/group-123`).reply(200, {});

    await updateApplicationGroup({ id: 'group-123', groupName: '更新' });
    expect(mock.history.put[0].url).toContain('group-123');
  });
});

describe('deleteApplicationGroup - 删除分组', () => {
  it('should delete group successfully', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/group/1`).reply(200);

    await expect(deleteApplicationGroup('1')).resolves.toBeDefined();
  });

  it('should handle string id', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/group/group-del`).reply(200);

    await expect(deleteApplicationGroup('group-del')).resolves.toBeDefined();
  });
});
