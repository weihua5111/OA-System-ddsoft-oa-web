/**
 * 服务管理 API 测试
 * @description 测试 modules/service.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchColumnList,
  fetchClassifyList,
  fetchServiceList,
  fetchServiceDetail,
  fetchServiceSpecialById,
  saveService,
  updateService,
  deleteService,
  fetchServiceStat,
  fetchServiceSpecialDetail,
  fetchWorkList,
  fetchWorkDetail,
  fetchWorkSpecialById,
  saveWorkSpecial,
  updateWorkSpecial,
  deleteWorkSpecial,
  fetchWorkSpecialStat,
  fetchAppDetail,
  fetchAppsByIds,
  fetchRecentApps,
  fetchAppGroupList,
  fetchAppsByGroup,
  fetchMenuTypeList,
  fetchMenuByType,
  fetchServiceBaseInfo,
  fetchServiceReviews,
  submitServiceReview,
  fetchServiceWorkOrders,
  createServiceWorkOrder,
  fetchServiceConsults,
  submitServiceConsult,
  replyServiceConsult,
  toggleFavorite,
  checkFavoriteStatus,
  applyForService,
  getServiceShareUrl,
  shareService,
} from '@/service/api/modules/service';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('栏目 API - fetchColumnList', () => {
  it('should return column list', async () => {
    const mockData = [
      { id: 1, name: '服务栏目', moduleId: 'module-1' },
      { id: 2, name: '办事栏目', moduleId: 'module-1' },
    ];
    mock.onGet(`${BASE_URL}/market/special/column/list`).reply(200, mockData);

    const result = await fetchColumnList('module-1');
    expect(result.data).toHaveLength(2);
  });

  it('should pass moduleId parameter', async () => {
    mock.onGet(`${BASE_URL}/market/special/column/list`).reply(200, []);
    await fetchColumnList(123);
    expect(mock.history.get[0].params.moduleId).toBe(123);
  });
});

describe('fetchClassifyList - 获取分类列表', () => {
  it('should return classify list', async () => {
    const mockData = [
      { id: 1, name: '教育服务', columnId: 1 },
      { id: 2, name: '医疗健康', columnId: 1 },
    ];
    mock.onGet(`${BASE_URL}/market/special/column/classify/list`).reply(200, mockData);

    const result = await fetchClassifyList(1);
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchServiceList - 获取服务专题列表', () => {
  it('should return service list', async () => {
    const mockData = {
      rows: [{ id: 1, name: '服务1' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/market/special/service/list`).reply(200, mockData);

    const result = await fetchServiceList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('fetchServiceDetail - 获取服务专题详情', () => {
  it('should return service detail', async () => {
    const mockData = [{ id: 1, name: '服务详情' }];
    mock.onGet(`${BASE_URL}/market/special/service/all`).reply(200, mockData);

    const result = await fetchServiceDetail(1);
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchServiceSpecialById - 获取单个服务专题', () => {
  it('should return service special', async () => {
    const mockData = { id: 1, name: '服务专题', content: '内容' };
    mock.onGet(`${BASE_URL}/market/special/service/1`).reply(200, mockData);

    const result = await fetchServiceSpecialById(1);
    expect(result.data.name).toBe('服务专题');
  });
});

describe('saveService - 保存服务专题', () => {
  it('should save service successfully', async () => {
    mock.onPost(`${BASE_URL}/market/special/service`).reply(200, 'new-service-id');

    const data = { name: '新服务', content: '内容' };
    const result = await saveService(data);
    expect(result.data).toBe('new-service-id');
  });
});

describe('updateService - 更新服务专题', () => {
  it('should update service successfully', async () => {
    mock.onPut(`${BASE_URL}/market/special/service`).reply(200, 'updated-id');

    const data = { id: 1, name: '已更新' };
    const result = await updateService(data);
    expect(result.data).toBe('updated-id');
  });
});

describe('deleteService - 删除服务专题', () => {
  it('should delete service successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/special/service/1`).reply(200, 'deleted');

    const result = await deleteService(1);
    expect(result.data).toBe('deleted');
  });
});

describe('fetchServiceStat - 获取服务统计', () => {
  it('should return service stat', async () => {
    mock.onGet(`${BASE_URL}/market/special/service/stat`).reply(200, 100);

    const result = await fetchServiceStat();
    expect(result.data).toBe(100);
  });
});

describe('fetchWorkList - 获取办事专题列表', () => {
  it('should return work list', async () => {
    const mockData = {
      rows: [{ id: 1, name: '办事1' }],
      total: 5,
    };
    mock.onGet(`${BASE_URL}/market/special/work/list`).reply(200, mockData);

    const result = await fetchWorkList();
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('fetchWorkDetail - 获取办事专题详情', () => {
  it('should return work detail', async () => {
    const mockData = [{ id: 1, name: '办事详情' }];
    mock.onGet(`${BASE_URL}/market/special/work/all`).reply(200, mockData);

    const result = await fetchWorkDetail(1);
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchWorkSpecialById - 获取单个办事专题', () => {
  it('should return work special', async () => {
    const mockData = { id: 1, name: '办事专题' };
    mock.onGet(`${BASE_URL}/market/special/work/1`).reply(200, mockData);

    const result = await fetchWorkSpecialById(1);
    expect(result.data.name).toBe('办事专题');
  });
});

describe('saveWorkSpecial - 保存办事专题', () => {
  it('should save work successfully', async () => {
    mock.onPost(`${BASE_URL}/market/special/work`).reply(200, 'new-work-id');

    const data = { name: '新办事', content: '内容' };
    const result = await saveWorkSpecial(data);
    expect(result.data).toBe('new-work-id');
  });
});

describe('updateWorkSpecial - 更新办事专题', () => {
  it('should update work successfully', async () => {
    mock.onPut(`${BASE_URL}/market/special/work`).reply(200, 'updated');

    const data = { id: 1, name: '已更新' };
    const result = await updateWorkSpecial(data);
    expect(result.data).toBe('updated');
  });
});

describe('deleteWorkSpecial - 删除办事专题', () => {
  it('should delete work successfully', async () => {
    mock.onDelete(`${BASE_URL}/market/special/work/1`).reply(200, 'deleted');

    const result = await deleteWorkSpecial(1);
    expect(result.data).toBe('deleted');
  });
});

describe('fetchWorkSpecialStat - 获取办事统计', () => {
  it('should return work stat', async () => {
    mock.onGet(`${BASE_URL}/market/special/work/stat`).reply(200, 50);

    const result = await fetchWorkSpecialStat();
    expect(result.data).toBe(50);
  });
});

describe('fetchAppDetail - 获取应用详情', () => {
  it('should return app detail', async () => {
    const mockData = { id: 1, name: '应用1', icon: 'icon.png' };
    mock.onGet(`${BASE_URL}/admin/app/findOne`).reply(200, mockData);

    const result = await fetchAppDetail(1);
    expect(result.data.name).toBe('应用1');
  });
});

describe('fetchAppsByIds - 根据ID列表获取应用', () => {
  it('should return apps by ids', async () => {
    const mockData = [{ id: 1 }, { id: 2 }];
    mock.onGet(`${BASE_URL}/admin/app/findByIds`).reply(200, mockData);

    const result = await fetchAppsByIds('1,2');
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchRecentApps - 获取最近使用的应用', () => {
  it('should return recent apps', async () => {
    const mockData = [{ id: 1, name: '最近使用1' }];
    mock.onGet(`${BASE_URL}/admin/app/findUsedApplication`).reply(200, mockData);

    const result = await fetchRecentApps();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchAppGroupList - 获取应用分组列表', () => {
  it('should return app group list', async () => {
    const mockData = [{ id: 1, groupName: '分组1', children: [] }];
    mock.onGet(`${BASE_URL}/admin/app/groupTreeData`).reply(200, mockData);

    const result = await fetchAppGroupList();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchAppsByGroup - 根据分组获取应用列表', () => {
  it('should return apps by group', async () => {
    const mockData = [{ id: 1, name: '应用1' }];
    mock.onGet(`${BASE_URL}/admin/app/findList`).reply(200, mockData);

    const result = await fetchAppsByGroup('group-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchMenuTypeList - 获取菜单类型列表', () => {
  it('should return menu type list', async () => {
    const mockData = [{ id: 'type-1', name: '菜单类型1' }];
    mock.onGet(`${BASE_URL}/admin/menu/typeList`).reply(200, mockData);

    const result = await fetchMenuTypeList();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchMenuByType - 根据菜单类型获取菜单', () => {
  it('should return menu by type', async () => {
    const mockData = [{ id: 1, name: '菜单1' }];
    mock.onGet(`${BASE_URL}/admin/menu/getMenuByMenuType`).reply(200, mockData);

    const result = await fetchMenuByType('type-1');
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchServiceBaseInfo - 获取服务基本信息', () => {
  it('should return service base info', async () => {
    const mockData = { id: 1, name: '服务1', description: '描述' };
    mock.onGet(`${BASE_URL}/market/service/info/1`).reply(200, mockData);

    const result = await fetchServiceBaseInfo(1);
    expect(result.data.description).toBe('描述');
  });
});

describe('fetchServiceReviews - 获取服务评价列表', () => {
  it('should return service reviews', async () => {
    const mockData = {
      rows: [{ id: 1, rating: 5, content: '很好' }],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/market/service/review/list`).reply(200, mockData);

    const result = await fetchServiceReviews({ serviceId: 1, pageNum: 1 });
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('submitServiceReview - 提交服务评价', () => {
  it('should submit review successfully', async () => {
    mock.onPost(`${BASE_URL}/market/service/review`).reply(200, 'review-id');

    const data = { serviceId: 1, rating: 5, content: '很好' };
    const result = await submitServiceReview(data);
    expect(result.data).toBe('review-id');
  });
});

describe('fetchServiceWorkOrders - 获取服务工单列表', () => {
  it('should return work orders', async () => {
    const mockData = {
      rows: [{ id: 1, title: '工单1' }],
      total: 5,
    };
    mock.onGet(`${BASE_URL}/market/service/workOrder/list`).reply(200, mockData);

    const result = await fetchServiceWorkOrders({ serviceId: 1 });
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('createServiceWorkOrder - 创建服务工单', () => {
  it('should create work order successfully', async () => {
    mock.onPost(`${BASE_URL}/market/service/workOrder`).reply(200, 'wo-new');

    const data = { serviceId: 1, title: '新工单', description: '描述' };
    const result = await createServiceWorkOrder(data);
    expect(result.data).toBe('wo-new');
  });
});

describe('fetchServiceConsults - 获取服务咨询列表', () => {
  it('should return consults', async () => {
    const mockData = {
      rows: [{ id: 1, question: '问题1' }],
      total: 3,
    };
    mock.onGet(`${BASE_URL}/market/service/consult/list`).reply(200, mockData);

    const result = await fetchServiceConsults({ serviceId: 1 });
    expect(result.data.rows).toHaveLength(1);
  });
});

describe('submitServiceConsult - 提交服务咨询', () => {
  it('should submit consult successfully', async () => {
    mock.onPost(`${BASE_URL}/market/service/consult`).reply(200, 'consult-id');

    const data = { serviceId: 1, question: '这是问题' };
    const result = await submitServiceConsult(data);
    expect(result.data).toBe('consult-id');
  });
});

describe('replyServiceConsult - 回复咨询', () => {
  it('should reply consult successfully', async () => {
    mock.onPut(`${BASE_URL}/market/service/consult/reply`).reply(200, 'replied');

    const data = { consultId: 1, answer: '这是回复' };
    const result = await replyServiceConsult(data);
    expect(result.data).toBe('replied');
  });
});

describe('toggleFavorite - 收藏/取消收藏服务', () => {
  it('should toggle favorite successfully', async () => {
    mock.onPost(`${BASE_URL}/market/service/favorite`).reply(200, true);

    const params = { serviceId: 1, type: 1 };
    const result = await toggleFavorite(params);
    expect(result.data).toBe(true);
  });
});

describe('checkFavoriteStatus - 检查服务是否已收藏', () => {
  it('should return favorite status', async () => {
    mock.onGet(`${BASE_URL}/market/service/favorite/check`).reply(200, true);

    const result = await checkFavoriteStatus(1);
    expect(result.data).toBe(true);
  });
});

describe('applyForService - 申请服务', () => {
  it('should apply for service successfully', async () => {
    mock.onPost(`${BASE_URL}/market/service/apply`).reply(200, 'apply-id');

    const data = { serviceId: 1, formData: {} };
    const result = await applyForService(data);
    expect(result.data).toBe('apply-id');
  });
});

describe('getServiceShareUrl - 获取服务分享链接', () => {
  it('should return share url', async () => {
    mock.onGet(`${BASE_URL}/market/service/share/1`).reply(200, 'https://share.example.com/1');

    const result = await getServiceShareUrl(1);
    expect(result.data).toBe('https://share.example.com/1');
  });
});

describe('shareService - 分享服务', () => {
  it('should share service successfully', async () => {
    mock.onPost(`${BASE_URL}/market/service/share`).reply(200);

    await expect(shareService(1, 'wechat')).resolves.toBeDefined();
  });
});
