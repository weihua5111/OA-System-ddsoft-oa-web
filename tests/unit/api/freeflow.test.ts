/**
 * FreeFlow 自由流程模块 API 测试
 * @description 测试 freeflow/index.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchAllTableDetailsParameter,
  fetchAllTableInfo,
  fetchAllTableTotalNum,
  fetchAppGroupDetail,
  fetchAppGroupTree,
  fetchAppUserList,
  fetchApplicationDetail,
  fetchApplicationList,
  fetchApplicationPage,
  fetchApplicationsByIds,
  fetchBadgeCount,
  fetchBadgesByParams,
  fetchDataOptionList,
  fetchDeleteAppGroup,
  fetchDeleteAppUser,
  fetchDeleteApplication,
  fetchDeleteQuickApp,
  fetchDictList,
  fetchFlowList,
  fetchIndexByUserId,
  fetchIndexSetting,
  fetchInitApp,
  fetchListByIds,
  fetchMyQuickApps,
  fetchPersonalPanelApplication,
  fetchProfessionalAppDetail,
  fetchQuickAppDetail,
  fetchRecentApps,
  fetchSaveAppGroup,
  fetchSaveAppUser,
  fetchSaveApplication,
  fetchSaveIndexSetting,
  fetchSaveQuickApp,
  fetchSaveUserBtnConfig,
  fetchSubclassListValue,
  fetchSubscriptAppList,
  fetchTableDesignList,
  fetchUserBtnConfig
} from '@/service/api/freeflow';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchAppGroupTree - 查询分类列表树形', () => {
  it('应成功返回分类树形数据', async () => {
    const mockData = [{ id: '1', title: '分类1', children: [{ id: '2', title: '子分类' }] }];
    mock.onPost(`${BASE_URL}/sys/appClassify/getTree`).reply(200, mockData);

    const result = await fetchAppGroupTree();
    expect(result.data).toHaveLength(1);
    expect(result.data[0].children).toHaveLength(1);
  });

  it('应正确传递查询参数', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/getTree`).reply(200, []);

    await fetchAppGroupTree({ groupName: '测试分类', parentId: '1' });
    expect(mock.history.post[0].data).toContain('测试分类');
  });

  it('应处理空数据', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/getTree`).reply(200, []);

    const result = await fetchAppGroupTree();
    expect(result.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/getTree`).reply(500, 'Server error');

    await expect(fetchAppGroupTree()).rejects.toThrow();
  });
});

describe('fetchSaveAppGroup - 保存应用分类', () => {
  it('应成功保存分类', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(200);

    await expect(fetchSaveAppGroup({ title: '新分类', sortNo: 1 })).resolves.toBeDefined();
  });

  it('应正确传递保存数据', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/save`).reply(200);

    await fetchSaveAppGroup({ title: '测试', icon: 'icon1', sortNo: 5 });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchDeleteAppGroup - 删除应用分类', () => {
  it('应成功删除分类', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/del`).reply(200);

    await expect(fetchDeleteAppGroup({ id: '1' })).resolves.toBeDefined();
  });

  it('应处理删除失败', async () => {
    mock.onPost(`${BASE_URL}/sys/appClassify/del`).reply(400, 'Delete failed');

    await expect(fetchDeleteAppGroup({ id: '1' })).rejects.toThrow();
  });
});

describe('fetchAppGroupDetail - 获取分类详情', () => {
  it('应成功返回分类详情', async () => {
    const mockData = { id: '1', title: '分类详情', icon: 'icon1' };
    mock.onGet(`${BASE_URL}/sys/appClassify/get`).reply(200, mockData);

    const result = await fetchAppGroupDetail('1');
    expect(result.data.title).toBe('分类详情');
    expect(mock.history.get[0].params.id).toBe('1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/sys/appClassify/get`).reply(404, 'Not found');

    await expect(fetchAppGroupDetail('999')).rejects.toThrow();
  });
});

describe('fetchListByIds - 根据ID列表获取分类', () => {
  it('应成功返回分类数据', async () => {
    const mockData = [{ id: '1', groupName: '分类1' }];
    mock.onPost(`${BASE_URL}/sys/appClassify/getListByIds`).reply(200, mockData);

    const result = await fetchListByIds('1,2,3');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchApplicationList - 查询应用列表', () => {
  it('应成功返回应用列表', async () => {
    const mockData = [
      { id: '1', appName: '应用1', appGroup: 'group1' },
      { id: '2', appName: '应用2', appGroup: 'group1' }
    ];
    mock.onPost(`${BASE_URL}/sys/app/list`).reply(200, mockData);

    const result = await fetchApplicationList({ appGroup: 'group1' });
    expect(result.data).toHaveLength(2);
  });

  it('应正确传递查询参数', async () => {
    mock.onPost(`${BASE_URL}/sys/app/list`).reply(200, []);

    await fetchApplicationList({ appName: '测试', appShowStatus: 1, pageNo: 1, pageSize: 20 });
    expect(mock.history.post[0].data).toContain('测试');
  });

  it('应处理空数据', async () => {
    mock.onPost(`${BASE_URL}/sys/app/list`).reply(200, []);

    const result = await fetchApplicationList();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchApplicationPage - 分页查询应用', () => {
  it('应成功返回分页数据', async () => {
    const mockData = { data: [{ id: '1', appName: '应用' }], pageNo: 1, pageSize: 10, totalCount: 50 };
    mock.onGet(`${BASE_URL}/sys/app/page`).reply(200, mockData);

    const result = await fetchApplicationPage({ appName: '测试', pageNo: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(1);
    expect(result.data.totalCount).toBe(50);
  });
});

describe('fetchApplicationDetail - 获取应用详情', () => {
  it('应成功返回应用详情', async () => {
    const mockData = { id: '1', appName: '应用详情', appIcon: 'icon1' };
    mock.onGet(`${BASE_URL}/sys/app/get`).reply(200, mockData);

    const result = await fetchApplicationDetail('1');
    expect(result.data.appName).toBe('应用详情');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/sys/app/get`).reply(404, 'Not found');

    await expect(fetchApplicationDetail('999')).rejects.toThrow();
  });
});

describe('fetchSaveApplication - 保存应用', () => {
  it('应成功保存应用', async () => {
    mock.onPost(`${BASE_URL}/sys/app/save`).reply(200);

    await expect(fetchSaveApplication({ appName: '新应用', appGroup: 'group1' })).resolves.toBeDefined();
  });

  it('应正确传递保存数据', async () => {
    mock.onPost(`${BASE_URL}/sys/app/save`).reply(200);

    await fetchSaveApplication({ appName: '测试应用', appIcon: 'icon', appGroup: 'test' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchDeleteApplication - 删除应用', () => {
  it('应成功删除应用', async () => {
    mock.onPost(`${BASE_URL}/sys/app/del`).reply(200);

    await expect(fetchDeleteApplication({ ids: ['1', '2'] })).resolves.toBeDefined();
  });

  it('应处理删除失败', async () => {
    mock.onPost(`${BASE_URL}/sys/app/del`).reply(400, 'Cannot delete');

    await expect(fetchDeleteApplication({ ids: ['1'] })).rejects.toThrow();
  });
});

describe('fetchApplicationsByIds - 根据ID列表批量获取应用', () => {
  it('应成功返回应用列表', async () => {
    const mockData = [{ id: '1', appName: '应用1' }];
    mock.onPost(`${BASE_URL}/bus/application/findByIds`).reply(200, mockData);

    const result = await fetchApplicationsByIds(['1', '2']);
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchSubscriptAppList - 获取带角标的应用列表', () => {
  it('应成功返回应用列表及角标', async () => {
    const mockData = { data: [{ id: '1', appName: '应用' }], badgeCount: { '1': 5 } };
    mock.onGet(`${BASE_URL}/sys/app/findSubscriptAppList`).reply(200, mockData);

    const result = await fetchSubscriptAppList({ appGroup: 'group1' });
    expect(result.data.data).toHaveLength(1);
    expect(result.data.badgeCount['1']).toBe(5);
  });
});

describe('fetchBadgeCount - 获取角标数量', () => {
  it('应成功返回角标数量', async () => {
    const mockData = { '1': 10, '2': 5 };
    mock.onPost(`${BASE_URL}/sys/app/getBadge`).reply(200, mockData);

    const result = await fetchBadgeCount('1,2');
    expect(result.data['1']).toBe(10);
  });
});

describe('fetchRecentApps - 获取最近使用的应用', () => {
  it('应成功返回最近使用的应用', async () => {
    const mockData = [{ id: '1', appName: '最近应用' }];
    mock.onPost(`${BASE_URL}/sys/app/recentlyUsed`).reply(200, mockData);

    const result = await fetchRecentApps();
    expect(result.data).toHaveLength(1);
  });

  it('应正确传递来源参数', async () => {
    mock.onPost(`${BASE_URL}/sys/app/recentlyUsed`).reply(200, []);

    await fetchRecentApps({ source: 'pc' });
    expect(mock.history.post[0].data).toContain('pc');
  });
});

describe('fetchInitApp - 记录应用使用', () => {
  it('应成功记录', async () => {
    mock.onPost(`${BASE_URL}/sys/app/initApp`).reply(200);

    await expect(fetchInitApp('1', 'pc')).resolves.toBeDefined();
  });
});

describe('fetchAllTableTotalNum - 获取全部流程统计', () => {
  it('应成功返回统计数量', async () => {
    const mockData = { quanbu: 100, faqi: 20, daiban: 30, yibanli: 40, chaosong: 10 };
    mock.onGet(`${BASE_URL}/bus/application/getBatchBadgeCount`).reply(200, mockData);

    const result = await fetchAllTableTotalNum();
    expect(result.data.quanbu).toBe(100);
    expect(result.data.daiban).toBe(30);
  });
});

describe('fetchAllTableInfo - 获取全部流程实例列表', () => {
  it('应成功返回流程实例列表', async () => {
    const mockData = [{ id: '1', appName: '流程1' }];
    mock.onGet(`${BASE_URL}/bus/application/findList`).reply(200, mockData);

    const result = await fetchAllTableInfo({ type: 1 });
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchAllTableDetailsParameter - 获取流程实例详情参数', () => {
  it('应成功返回详情参数', async () => {
    const mockData = { formId: '1', name: '详情参数' };
    mock.onGet(`${BASE_URL}/bus/application/findOne`).reply(200, mockData);

    const result = await fetchAllTableDetailsParameter('form1');
    expect(result.data.formId).toBe('1');
  });
});

describe('fetchProfessionalAppDetail - 获取专业应用详情', () => {
  it('应成功返回专业应用详情', async () => {
    const mockData = { ProfessionalApplications: { id: '1', title: '专业应用' }, FormApplicationGroup: [] };
    mock.onGet(`${BASE_URL}/bus/application/getTopAppList`).reply(200, mockData);

    const result = await fetchProfessionalAppDetail('1');
    expect(result.data.ProfessionalApplications.title).toBe('专业应用');
  });
});

describe('fetchQuickAppDetail - 获取快捷应用详情', () => {
  it('应成功返回快捷应用详情', async () => {
    const mockData = { id: '1', title: '快捷应用' };
    mock.onGet(`${BASE_URL}/bus/application/findOne`).reply(200, mockData);

    const result = await fetchQuickAppDetail('1');
    expect(result.data.title).toBe('快捷应用');
  });
});

describe('fetchMyQuickApps - 获取我的快捷应用列表', () => {
  it('应成功返回快捷应用列表', async () => {
    const mockData = [{ id: '1', title: '快捷1' }];
    mock.onGet(`${BASE_URL}/bus/application/findMyAppList`).reply(200, mockData);

    const result = await fetchMyQuickApps();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchSaveQuickApp - 保存快捷应用', () => {
  it('应成功保存', async () => {
    mock.onPost(`${BASE_URL}/bus/application/saveMyApp`).reply(200);

    await expect(fetchSaveQuickApp({ id: '1', title: '新快捷' })).resolves.toBeDefined();
  });
});

describe('fetchDeleteQuickApp - 删除快捷应用', () => {
  it('应成功删除', async () => {
    mock.onDelete(`${BASE_URL}/bus/application/deleteMyApp`).reply(200);

    await expect(fetchDeleteQuickApp({ appId: '1' })).resolves.toBeDefined();
  });
});

describe('fetchDictList - 获取字典值列表', () => {
  it('应成功返回字典值', async () => {
    const mockData = [
      { value: '1', name: '选项1' },
      { value: '2', name: '选项2' }
    ];
    mock.onGet(`${BASE_URL}/dict/data/list`).reply(200, mockData);

    const result = await fetchDictList({ type: 'status' });
    expect(result.data).toHaveLength(2);
  });

  it('应正确传递字典类型', async () => {
    mock.onGet(`${BASE_URL}/dict/data/list`).reply(200, []);

    await fetchDictList({ type: 'gender' });
    expect(mock.history.get[0].params.type).toBe('gender');
  });
});

describe('fetchTableDesignList - 获取表格设计列表', () => {
  it('应成功返回表格设计列表', async () => {
    const mockData = [{ formId: '1', tableName: 'table1' }];
    mock.onGet(`${BASE_URL}/form/design/list`).reply(200, mockData);

    const result = await fetchTableDesignList();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchFlowList - 获取流程列表', () => {
  it('应成功返回流程列表', async () => {
    const mockData = [{ id: '1', name: '流程1', modelid: 'model1' }];
    mock.onGet(`${BASE_URL}/workflow/definition/list`).reply(200, mockData);

    const result = await fetchFlowList();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchDataOptionList - 获取数据源选项', () => {
  it('应成功返回数据源选项', async () => {
    const mockData = [{ id: '1', module: 'module1' }];
    mock.onGet(`${BASE_URL}/task/getSysDataOption`).reply(200, mockData);

    const result = await fetchDataOptionList();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchAppUserList - 获取应用用户列表', () => {
  it('应成功返回用户列表', async () => {
    const mockData = [{ id: '1', name: '用户1' }];
    mock.onGet(`${BASE_URL}/bus/application/findUserAppList`).reply(200, mockData);

    const result = await fetchAppUserList('form1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchSaveAppUser - 保存应用用户', () => {
  it('应成功保存', async () => {
    mock.onPost(`${BASE_URL}/bus/application/saveUserApp`).reply(200);

    await expect(fetchSaveAppUser({ formId: 'form1', userId: 'user1' })).resolves.toBeDefined();
  });
});

describe('fetchDeleteAppUser - 删除应用用户', () => {
  it('应成功删除', async () => {
    mock.onPost(`${BASE_URL}/bus/application/deleteUserApp`).reply(200);

    await expect(fetchDeleteAppUser({ formId: 'form1', userId: 'user1' })).resolves.toBeDefined();
  });
});

describe('fetchUserBtnConfig - 获取用户按钮配置', () => {
  it('应成功返回按钮配置', async () => {
    const mockData = [{ id: '1', name: '按钮1', btnConfig: '{}' }];
    mock.onGet(`${BASE_URL}/bus/application/findUserAppBtnConfig`).reply(200, mockData);

    const result = await fetchUserBtnConfig('user1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchSaveUserBtnConfig - 保存用户按钮配置', () => {
  it('应成功保存', async () => {
    mock.onPost(`${BASE_URL}/bus/application/saveUserAppBtnConfig`).reply(200);

    await expect(
      fetchSaveUserBtnConfig({ userIds: [{ id: '1', name: '用户' }], btnConfig: '{}' })
    ).resolves.toBeDefined();
  });
});

describe('fetchSubclassListValue - 获取字典值', () => {
  it('应成功返回字典值', async () => {
    const mockData = [{ value: '1', label: '标签1' }];
    mock.onGet(`${BASE_URL}/bus/application/getSubclassListValue`).reply(200, mockData);

    const result = await fetchSubclassListValue('type1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchBadgesByParams - 获取角标数量', () => {
  it('应成功返回角标', async () => {
    const mockData = { '1': 5 };
    mock.onGet(`${BASE_URL}/bus/application/getBadgesByParams`).reply(200, mockData);

    const result = await fetchBadgesByParams({ source: 'pc' });
    expect(result.data['1']).toBe(5);
  });
});

describe('fetchIndexSetting - 获取首页设置', () => {
  it('应成功返回首页设置', async () => {
    const mockData = [{ id: '1', name: '设置1' }];
    mock.onGet(`${BASE_URL}/sys/config/findIndexSetting`).reply(200, mockData);

    const result = await fetchIndexSetting();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchSaveIndexSetting - 保存首页设置', () => {
  it('应成功保存', async () => {
    mock.onPost(`${BASE_URL}/sys/config/saveIndexSetting`).reply(200);

    await expect(fetchSaveIndexSetting({ name: '新设置' })).resolves.toBeDefined();
  });
});

describe('fetchIndexByUserId - 获取首页栏目权限', () => {
  it('应成功返回权限数据', async () => {
    const mockData = { column1: true, column2: false };
    mock.onGet(`${BASE_URL}/sys/config/getIndexByUserId`).reply(200, mockData);

    const result = await fetchIndexByUserId();
    expect(result.data.column1).toBe(true);
  });
});

describe('fetchPersonalPanelApplication - 获取个人面板应用', () => {
  it('应成功返回应用列表', async () => {
    const mockData = [{ id: '1', appName: '面板应用' }];
    mock.onGet(`${BASE_URL}/sys/config/getPersonalPanelApplication`).reply(200, mockData);

    const result = await fetchPersonalPanelApplication();
    expect(result.data).toHaveLength(1);
  });
});
