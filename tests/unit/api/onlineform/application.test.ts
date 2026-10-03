/**
 * 业务应用 API 测试
 * @description 测试 src/service/api/onlineform/application.ts 中的所有 API 方法
 */
import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  createApplication,
  createApplicationGroup,
  deleteApplication,
  deleteApplicationBatch,
  deleteApplicationGroup,
  deleteMyApp,
  fetchApplicationBadge,
  fetchApplicationBadgeCount,
  fetchApplicationDetail,
  fetchApplicationGroupDetail,
  fetchApplicationGroupTree,
  fetchApplicationList,
  fetchApplicationPage,
  fetchMyAppList,
  fetchUsedApplication,
  insertUsedApplication,
  saveMyApp,
  updateApplication,
  updateApplicationGroup,
  updateApplicationSortNo
} from '@/service/api/onlineform/application';

const BASE_URL = '/api';
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

// ============================================================
// 应用管理 - 查询
// ============================================================

describe('fetchApplicationList - 查询应用列表', () => {
  it('应返回应用列表', async () => {
    const mockData = [
      { id: '1', appName: '应用1', appCode: 'app1' },
      { id: '2', appName: '应用2', appCode: 'app2' }
    ];
    mock.onGet(`${BASE_URL}/fe/formApplication/list`).reply(200, mockData);

    const result = await fetchApplicationList();

    expect(result.data).toHaveLength(2);
  });

  it('应传递查询参数', async () => {
    const mockData = [{ id: '1', appName: '应用1' }];
    mock.onGet(`${BASE_URL}/fe/formApplication/list`).reply(200, mockData);

    await fetchApplicationList({ appGroup: 'group-1', source: 'pc' });

    expect(mock.history.get[0].params.appGroup).toBe('group-1');
    expect(mock.history.get[0].params.source).toBe('pc');
  });

  it('应支持空查询参数', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/list`).reply(200, []);

    const result = await fetchApplicationList();

    expect(result.data).toEqual([]);
  });

  it('应支持分页参数', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/list`).reply(200, []);

    await fetchApplicationList({ pageNum: 2, pageSize: 20 });

    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/list`).reply(500);
    await expect(fetchApplicationList()).rejects.toThrow();
  });
});

describe('fetchApplicationDetail - 获取应用详情', () => {
  it('应返回应用详情', async () => {
    const mockData = { id: '1', appName: '应用详情', appCode: 'detail-app', icon: 'icon.png' };
    mock.onGet(`${BASE_URL}/fe/formApplication/1`).reply(200, mockData);

    const result = await fetchApplicationDetail('1');

    expect(result.data.appName).toBe('应用详情');
    expect(result.data.icon).toBe('icon.png');
  });

  it('应处理字符串ID', async () => {
    const mockData = { id: 'app-123', appName: '应用123' };
    mock.onGet(`${BASE_URL}/fe/formApplication/app-123`).reply(200, mockData);

    const result = await fetchApplicationDetail('app-123');

    expect(result.data.id).toBe('app-123');
  });

  it('应包含工作流关联字段', async () => {
    const mockData = {
      id: '1',
      appName: '审批应用',
      tableFormId: 'form-123',
      busFlowId: 'flow-456',
      busFlowStepId: 'step-789'
    };
    mock.onGet(`${BASE_URL}/fe/formApplication/1`).reply(200, mockData);

    const result = await fetchApplicationDetail('1');

    expect(result.data.tableFormId).toBe('form-123');
    expect(result.data.busFlowId).toBe('flow-456');
    expect(result.data.busFlowStepId).toBe('step-789');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/not-found`).reply(404);
    await expect(fetchApplicationDetail('not-found')).rejects.toThrow();
  });
});

describe('fetchApplicationPage - 分页查询应用', () => {
  it('应返回分页应用列表', async () => {
    const mockData = {
      records: [
        { id: '1', appName: '应用1' },
        { id: '2', appName: '应用2' }
      ],
      total: 50
    };
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(200, mockData);

    const result = await fetchApplicationPage({ pageNum: 1, pageSize: 10 });

    expect(result.data.records).toHaveLength(2);
    expect(result.data.total).toBe(50);
  });

  it('应传递分页参数', async () => {
    const mockData = { records: [], total: 0 };
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(200, mockData);

    await fetchApplicationPage({ pageNum: 2, pageSize: 20 });

    const body = JSON.parse(mock.history.post[0].data);
    expect(body.pageNum).toBe(2);
    expect(body.pageSize).toBe(20);
  });

  it('应支持排序参数', async () => {
    const mockData = { records: [], total: 0 };
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(200, mockData);

    await fetchApplicationPage({ orderByColumn: 'createTime', isAsc: 'desc' });

    const body = JSON.parse(mock.history.post[0].data);
    expect(body.orderByColumn).toBe('createTime');
    expect(body.isAsc).toBe('desc');
  });

  it('应支持筛选条件', async () => {
    const mockData = { records: [], total: 0 };
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(200, mockData);

    await fetchApplicationPage({ appType: '1', appShowStatus: '1', recommend: '1' });

    const body = JSON.parse(mock.history.post[0].data);
    expect(body.appType).toBe('1');
    expect(body.recommend).toBe('1');
  });

  it('应处理空数据', async () => {
    const mockData = { records: [], total: 0 };
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(200, mockData);

    const result = await fetchApplicationPage({ pageNum: 1, pageSize: 10 });

    expect(result.data.records).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('应处理服务器错误', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/page`).reply(500);
    await expect(fetchApplicationPage({ pageNum: 1, pageSize: 10 })).rejects.toThrow();
  });
});

// ============================================================
// 应用管理 - CRUD
// ============================================================

describe('createApplication - 创建应用', () => {
  it('应成功创建应用', async () => {
    const mockData = { id: 'new-id', appName: '新应用', appCode: 'new-app' };
    mock.onPost(`${BASE_URL}/fe/formApplication`).reply(200, mockData);

    const data = { appName: '新应用', appCode: 'new-app' };
    const result = await createApplication(data);

    expect(result.data.id).toBe('new-id');
    expect(result.data.appName).toBe('新应用');
  });

  it('应发送完整的请求体', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication`).reply(200, {});

    const data = { appName: '测试应用', appGroup: 'group-1', description: '测试描述', icon: 'test.png' };
    await createApplication(data);

    const body = JSON.parse(mock.history.post[0].data);
    expect(body.appName).toBe('测试应用');
    expect(body.appGroup).toBe('group-1');
    expect(body.description).toBe('测试描述');
  });

  it('应包含营销标记字段', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication`).reply(200, {});

    const data = { appName: '营销应用', recommend: '1', boutique: '1', selected: '1', price: 99 };
    await createApplication(data);

    const body = JSON.parse(mock.history.post[0].data);
    expect(body.recommend).toBe('1');
    expect(body.boutique).toBe('1');
    expect(body.price).toBe(99);
  });

  it('应处理创建失败', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication`).reply(500);
    await expect(createApplication({ appName: '失败应用' })).rejects.toThrow();
  });
});

describe('updateApplication - 更新应用', () => {
  it('应成功更新应用', async () => {
    const mockData = { id: '1', appName: '已更新', appCode: 'updated-app' };
    mock.onPut(`${BASE_URL}/fe/formApplication/1`).reply(200, mockData);

    const data = { id: '1', appName: '已更新', appCode: 'updated-app' };
    const result = await updateApplication(data);

    expect(result.data.appName).toBe('已更新');
  });

  it('应在URL中包含ID', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/app-123`).reply(200, {});

    await updateApplication({ id: 'app-123', appName: '更新' });

    expect(mock.history.put[0].url).toContain('app-123');
  });

  it('应发送更新数据', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/1`).reply(200, {});

    const data = { id: '1', appName: '更新应用', description: '更新描述', sortNo: 5 };
    await updateApplication(data);

    const body = JSON.parse(mock.history.put[0].data);
    expect(body.appName).toBe('更新应用');
    expect(body.sortNo).toBe(5);
  });

  it('应处理更新失败', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/1`).reply(500);
    await expect(updateApplication({ id: '1', appName: '失败' })).rejects.toThrow();
  });
});

describe('deleteApplication - 删除应用', () => {
  it('应成功删除应用', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/1`).reply(200);

    const result = await deleteApplication('1');

    expect(result).toBeDefined();
  });

  it('应处理字符串ID', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/app-del`).reply(200);

    await deleteApplication('app-del');

    expect(mock.history.delete[0].url).toContain('app-del');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/1`).reply(500);
    await expect(deleteApplication('1')).rejects.toThrow();
  });
});

describe('deleteApplicationBatch - 批量删除应用', () => {
  it('应成功批量删除应用', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/batchDelete`).reply(200);

    const ids = ['1', '2', '3'];
    const result = await deleteApplicationBatch(ids);

    expect(result).toBeDefined();
  });

  it('应发送ID数组', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/batchDelete`).reply(200);

    const ids = ['id-1', 'id-2', 'id-3'];
    await deleteApplicationBatch(ids);

    const body = JSON.parse(mock.history.post[0].data);
    expect(body).toEqual(['id-1', 'id-2', 'id-3']);
  });

  it('应处理批量删除失败', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/batchDelete`).reply(500);
    await expect(deleteApplicationBatch(['1', '2'])).rejects.toThrow();
  });
});

describe('updateApplicationSortNo - 更新排序号', () => {
  it('应成功更新排序号', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/updateSortNo`).reply(200);

    const params = { ids: ['1', '2'], sortNos: [1, 2] };
    const result = await updateApplicationSortNo(params);

    expect(result).toBeDefined();
  });

  it('应发送排序数据', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/updateSortNo`).reply(200);

    const params = { ids: ['a', 'b', 'c'], sortNos: [10, 20, 30] };
    await updateApplicationSortNo(params);

    const body = JSON.parse(mock.history.post[0].data);
    expect(body.ids).toEqual(['a', 'b', 'c']);
    expect(body.sortNos).toEqual([10, 20, 30]);
  });

  it('应处理更新失败', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/updateSortNo`).reply(500);
    await expect(updateApplicationSortNo({ ids: ['1'], sortNos: [1] })).rejects.toThrow();
  });
});

// ============================================================
// 最近使用应用
// ============================================================

describe('fetchUsedApplication - 查询最近使用应用', () => {
  it('应返回最近使用应用列表', async () => {
    const mockData = [
      { id: '1', appName: '最近使用1' },
      { id: '2', appName: '最近使用2' }
    ];
    mock.onGet(`${BASE_URL}/fe/formApplication/findUsedApplication`).reply(200, mockData);

    const result = await fetchUsedApplication();

    expect(result.data).toHaveLength(2);
  });

  it('应传递来源参数', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/fe/formApplication/findUsedApplication`).reply(200, mockData);

    await fetchUsedApplication('mobile');

    expect(mock.history.get[0].params.source).toBe('mobile');
  });

  it('应支持空来源参数', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/findUsedApplication`).reply(200, []);

    const result = await fetchUsedApplication();

    expect(result.data).toEqual([]);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/findUsedApplication`).reply(500);
    await expect(fetchUsedApplication()).rejects.toThrow();
  });
});

describe('insertUsedApplication - 插入最近使用应用', () => {
  it('应成功插入最近使用记录', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/insertUsedApplication`).reply(200);

    const result = await insertUsedApplication('app-1');

    expect(result).toBeDefined();
  });

  it('应将appId作为查询参数传递', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/insertUsedApplication`).reply(200);

    await insertUsedApplication('app-123');

    expect(mock.history.post[0].params.appId).toBe('app-123');
  });

  it('应处理插入失败', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/insertUsedApplication`).reply(500);
    await expect(insertUsedApplication('app-1')).rejects.toThrow();
  });
});

// ============================================================
// 我的应用
// ============================================================

describe('fetchMyAppList - 获取我的应用列表', () => {
  it('应返回我的应用列表', async () => {
    const mockData = [
      { id: '1', appName: '我的应用1', icon: 'icon1.png' },
      { id: '2', appName: '我的应用2', icon: 'icon2.png' }
    ];
    mock.onGet(`${BASE_URL}/fe/formApplication/myAppList`).reply(200, mockData);

    const result = await fetchMyAppList();

    expect(result.data).toHaveLength(2);
    expect(result.data[0].appName).toBe('我的应用1');
  });

  it('应处理空列表', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/myAppList`).reply(200, []);

    const result = await fetchMyAppList();

    expect(result.data).toHaveLength(0);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/myAppList`).reply(500);
    await expect(fetchMyAppList()).rejects.toThrow();
  });
});

describe('saveMyApp - 保存我的应用', () => {
  it('应成功保存我的应用', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/saveMyApp`).reply(200);

    const result = await saveMyApp('app-1');

    expect(result).toBeDefined();
  });

  it('应将appId作为查询参数传递', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/saveMyApp`).reply(200);

    await saveMyApp('my-app-123');

    expect(mock.history.post[0].params.appId).toBe('my-app-123');
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/saveMyApp`).reply(500);
    await expect(saveMyApp('app-1')).rejects.toThrow();
  });
});

describe('deleteMyApp - 删除我的应用', () => {
  it('应成功删除我的应用', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/myApp/app-1`).reply(200);

    const result = await deleteMyApp('app-1');

    expect(result).toBeDefined();
  });

  it('应在URL中包含appId', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/myApp/del-app`).reply(200);

    await deleteMyApp('del-app');

    expect(mock.history.delete[0].url).toContain('del-app');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/myApp/app-1`).reply(500);
    await expect(deleteMyApp('app-1')).rejects.toThrow();
  });
});

// ============================================================
// 角标管理
// ============================================================

describe('fetchApplicationBadgeCount - 批量获取应用角标', () => {
  it('应返回角标数量映射', async () => {
    const mockData = { 'app-1': 5, 'app-2': 10, 'app-3': 0 };
    mock.onGet(`${BASE_URL}/fe/formApplication/badgeCount`).reply(200, mockData);

    const result = await fetchApplicationBadgeCount(['app-1', 'app-2', 'app-3']);

    expect(result.data['app-1']).toBe(5);
    expect(result.data['app-2']).toBe(10);
    expect(result.data['app-3']).toBe(0);
  });

  it('应传递appIds参数', async () => {
    const mockData = {};
    mock.onGet(`${BASE_URL}/fe/formApplication/badgeCount`).reply(200, mockData);

    await fetchApplicationBadgeCount(['a', 'b', 'c']);

    expect(mock.history.get[0].params.appIds).toBeDefined();
  });

  it('应处理空结果', async () => {
    const mockData = {};
    mock.onGet(`${BASE_URL}/fe/formApplication/badgeCount`).reply(200, mockData);

    const result = await fetchApplicationBadgeCount([]);

    expect(result.data).toEqual({});
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/badgeCount`).reply(500);
    await expect(fetchApplicationBadgeCount(['app-1'])).rejects.toThrow();
  });
});

describe('fetchApplicationBadge - 获取单个应用角标', () => {
  it('应返回单个应用角标数量', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/badge/app-1`).reply(200, 3);

    const result = await fetchApplicationBadge('app-1');

    expect(result.data).toBe(3);
  });

  it('应支持字符串ID', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/badge/badge-123`).reply(200, 7);

    const result = await fetchApplicationBadge('badge-123');

    expect(result.data).toBe(7);
  });

  it('应处理零角标', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/badge/app-0`).reply(200, 0);

    const result = await fetchApplicationBadge('app-0');

    expect(result.data).toBe(0);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/badge/not-found`).reply(404);
    await expect(fetchApplicationBadge('not-found')).rejects.toThrow();
  });
});

// ============================================================
// 应用分组管理
// ============================================================

describe('fetchApplicationGroupTree - 获取分组树形结构', () => {
  it('应返回分组树', async () => {
    const mockData = [
      { id: '1', groupName: '分组1', children: [{ id: '2', groupName: '子分组' }] },
      { id: '3', groupName: '分组2', children: [] }
    ];
    mock.onGet(`${BASE_URL}/fe/formApplication/group/treeData`).reply(200, mockData);

    const result = await fetchApplicationGroupTree();

    expect(result.data).toHaveLength(2);
    expect(result.data[0].children).toHaveLength(1);
  });

  it('应传递筛选参数', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/fe/formApplication/group/treeData`).reply(200, mockData);

    await fetchApplicationGroupTree({ groupName: '测试分组', source: 'pc', typeStatus: '1' });

    expect(mock.history.get[0].params.groupName).toBe('测试分组');
    expect(mock.history.get[0].params.source).toBe('pc');
    expect(mock.history.get[0].params.typeStatus).toBe('1');
  });

  it('应支持空筛选参数', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/group/treeData`).reply(200, []);

    const result = await fetchApplicationGroupTree();

    expect(result.data).toEqual([]);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/group/treeData`).reply(500);
    await expect(fetchApplicationGroupTree()).rejects.toThrow();
  });
});

describe('fetchApplicationGroupDetail - 获取分组详情', () => {
  it('应返回分组详情', async () => {
    const mockData = { id: '1', groupName: '分组详情', sortNo: 1, icon: 'group.png', description: '分组描述' };
    mock.onGet(`${BASE_URL}/fe/formApplication/group/1`).reply(200, mockData);

    const result = await fetchApplicationGroupDetail('1');

    expect(result.data.groupName).toBe('分组详情');
    expect(result.data.sortNo).toBe(1);
  });

  it('应处理字符串ID', async () => {
    const mockData = { id: 'grp-123', groupName: '分组123' };
    mock.onGet(`${BASE_URL}/fe/formApplication/group/grp-123`).reply(200, mockData);

    const result = await fetchApplicationGroupDetail('grp-123');

    expect(result.data.id).toBe('grp-123');
  });

  it('应包含子分组信息', async () => {
    const mockData = {
      id: '1',
      groupName: '父分组',
      children: [
        { id: '2', groupName: '子分组1' },
        { id: '3', groupName: '子分组2' }
      ]
    };
    mock.onGet(`${BASE_URL}/fe/formApplication/group/1`).reply(200, mockData);

    const result = await fetchApplicationGroupDetail('1');

    expect(result.data.children).toHaveLength(2);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/fe/formApplication/group/not-found`).reply(404);
    await expect(fetchApplicationGroupDetail('not-found')).rejects.toThrow();
  });
});

describe('createApplicationGroup - 创建分组', () => {
  it('应成功创建分组', async () => {
    const mockData = { id: 'new-group', groupName: '新分组', sortNo: 1 };
    mock.onPost(`${BASE_URL}/fe/formApplication/group`).reply(200, mockData);

    const data = { groupName: '新分组', parentId: '0', sortNo: 1 };
    const result = await createApplicationGroup(data);

    expect(result.data.id).toBe('new-group');
    expect(result.data.groupName).toBe('新分组');
  });

  it('应发送完整的请求体', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/group`).reply(200, {});

    const data = { groupName: '测试分组', parentId: 'parent-1', icon: 'icon.png', description: '测试描述', sortNo: 5 };
    await createApplicationGroup(data);

    const body = JSON.parse(mock.history.post[0].data);
    expect(body.groupName).toBe('测试分组');
    expect(body.parentId).toBe('parent-1');
    expect(body.sortNo).toBe(5);
  });

  it('应处理创建失败', async () => {
    mock.onPost(`${BASE_URL}/fe/formApplication/group`).reply(500);
    await expect(createApplicationGroup({ groupName: '失败分组' })).rejects.toThrow();
  });
});

describe('updateApplicationGroup - 更新分组', () => {
  it('应成功更新分组', async () => {
    const mockData = { id: '1', groupName: '已更新分组', sortNo: 3 };
    mock.onPut(`${BASE_URL}/fe/formApplication/group/1`).reply(200, mockData);

    const data = { id: '1', groupName: '已更新分组', sortNo: 3 };
    const result = await updateApplicationGroup(data);

    expect(result.data.groupName).toBe('已更新分组');
  });

  it('应在URL中包含ID', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/group/group-123`).reply(200, {});

    await updateApplicationGroup({ id: 'group-123', groupName: '更新' });

    expect(mock.history.put[0].url).toContain('group-123');
  });

  it('应发送更新数据', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/group/1`).reply(200, {});

    const data = { id: '1', groupName: '更新分组', description: '更新描述', sortNo: 10 };
    await updateApplicationGroup(data);

    const body = JSON.parse(mock.history.put[0].data);
    expect(body.groupName).toBe('更新分组');
    expect(body.sortNo).toBe(10);
  });

  it('应处理更新失败', async () => {
    mock.onPut(`${BASE_URL}/fe/formApplication/group/1`).reply(500);
    await expect(updateApplicationGroup({ id: '1', groupName: '失败' })).rejects.toThrow();
  });
});

describe('deleteApplicationGroup - 删除分组', () => {
  it('应成功删除分组', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/group/1`).reply(200);

    const result = await deleteApplicationGroup('1');

    expect(result).toBeDefined();
  });

  it('应处理字符串ID', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/group/group-del`).reply(200);

    await deleteApplicationGroup('group-del');

    expect(mock.history.delete[0].url).toContain('group-del');
  });

  it('应处理删除失败', async () => {
    mock.onDelete(`${BASE_URL}/fe/formApplication/group/1`).reply(500);
    await expect(deleteApplicationGroup('1')).rejects.toThrow();
  });
});
