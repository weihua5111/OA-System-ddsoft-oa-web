/**
 * 工作流 API 测试
 * @description 测试 workflow/index.ts 中缺失测试的 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchAddBookmark,
  fetchAllBookmarkList,
  fetchBatchSaveGuideSteps,
  fetchBookmarkList,
  fetchCancelFavoriteProcessDefinition,
  fetchCategoryList,
  fetchCategoryTree,
  fetchDeleteBookmark,
  fetchDeleteCategory,
  fetchDeleteGuideStep,
  fetchDeleteStamp,
  fetchDeleteStampUsage,
  fetchExportFlowData,
  fetchFavoriteProcessDefinition,
  fetchFavoriteProcessDefinitionCount,
  fetchFavoriteProcessDefinitionList,
  fetchGuideConfigList,
  fetchInstStampList,
  fetchIsFavoriteProcessDefinition,
  fetchReportValue,
  fetchSaveCategory,
  fetchSaveGuideConfig,
  fetchSetDefaultStamp,
  fetchStampDetail,
  fetchStampList,
  fetchStampUsageList,
  fetchStepStampList,
  fetchUpdateStamp,
  fetchUploadStamp,
  fetchUseStamp,
  fetchWorkflowBadgeBatch,
  fetchWorkflowBadgeByProcId,
  fetchWorkflowBadgeTotal
} from '@/service/api/workflow';

const BASE_URL = '/api';
let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('流程分类', () => {
  it('fetchCategoryTree - 获取流程分类树', async () => {
    const mockData = [{ id: '1', name: '审批流程', children: [{ id: '2', name: '请假' }] }];
    mock.onGet(`${BASE_URL}/workflow/category/tree`).reply(200, mockData);
    const result = await fetchCategoryTree();
    expect(result.data).toHaveLength(1);
    expect(result.data[0].children).toHaveLength(1);
  });

  it('fetchCategoryList - 获取流程分类列表', async () => {
    const mockData = [{ id: '1', name: '审批流程' }];
    mock.onGet(`${BASE_URL}/workflow/category/list`).reply(200, mockData);
    const result = await fetchCategoryList();
    expect(result.data).toHaveLength(1);
  });

  it('fetchSaveCategory - 保存流程分类', async () => {
    mock.onPost(`${BASE_URL}/workflow/category`).reply(200, { id: 'cat-new' });
    const result = await fetchSaveCategory({ name: '新分类' });
    expect(result.data.id).toBe('cat-new');
  });

  it('fetchDeleteCategory - 删除流程分类', async () => {
    mock.onDelete(`${BASE_URL}/workflow/category/1`).reply(200, true);
    const result = await fetchDeleteCategory('1');
    expect(result.data).toBe(true);
  });
});

describe('书签管理', () => {
  it('fetchBookmarkList - 获取书签列表', async () => {
    const mockData = [{ id: '1', name: '书签1', url: '/bookmark/1' }];
    mock.onGet(`${BASE_URL}/workflow/related/bookmark/list`).reply(200, mockData);
    const result = await fetchBookmarkList({ instId: 'inst-1' });
    expect(result.data).toHaveLength(1);
  });

  it('fetchAllBookmarkList - 获取所有书签', async () => {
    const mockData = [{ id: '1', name: '全部书签' }];
    mock.onGet(`${BASE_URL}/workflow/related/bookmark/all`).reply(200, mockData);
    const result = await fetchAllBookmarkList();
    expect(result.data).toHaveLength(1);
  });

  it('fetchAddBookmark - 添加书签', async () => {
    mock.onPost(`${BASE_URL}/workflow/related/bookmark/add`).reply(200, { id: 'bookmark-new' });
    const result = await fetchAddBookmark({ name: '新书签', url: '/page', instId: 'inst-1' });
    expect(result.data.id).toBe('bookmark-new');
  });

  it('fetchDeleteBookmark - 删除书签', async () => {
    mock.onDelete(`${BASE_URL}/workflow/related/bookmark/1`).reply(200, true);
    const result = await fetchDeleteBookmark('1');
    expect(result.data).toBe(true);
  });
});

describe('引导配置', () => {
  it('fetchGuideConfigList - 获取引导配置列表', async () => {
    const mockData = [{ stepId: '1', stepName: '步骤1', content: '引导内容' }];
    mock.onGet(`${BASE_URL}/workflow/guide/config/list`).reply(200, mockData);
    const result = await fetchGuideConfigList({ procId: 'proc-1' });
    expect(result.data).toHaveLength(1);
  });

  it('fetchSaveGuideConfig - 保存引导配置', async () => {
    mock.onPost(`${BASE_URL}/workflow/guide/config/save`).reply(200, true);
    const result = await fetchSaveGuideConfig({ procId: 'proc-1', steps: [] });
    expect(result.data).toBe(true);
  });

  it('fetchDeleteGuideStep - 删除引导步骤', async () => {
    mock.onDelete(`${BASE_URL}/workflow/guide/config/step/step-1`).reply(200, true);
    const result = await fetchDeleteGuideStep('step-1');
    expect(result.data).toBe(true);
  });

  it('fetchBatchSaveGuideSteps - 批量保存引导步骤', async () => {
    mock.onPost(`${BASE_URL}/workflow/guide/config/batch-save`).reply(200, true);
    const result = await fetchBatchSaveGuideSteps({ procId: 'proc-1', steps: [{ name: '步骤1' }, { name: '步骤2' }] });
    expect(result.data).toBe(true);
  });
});

describe('流程统计', () => {
  it('fetchReportValue - 获取流程报表数据', async () => {
    const mockData = { total: 500, completed: 450, running: 50 };
    mock.onPost(`${BASE_URL}/workflow/monitor/statistics/report`).reply(200, mockData);
    const result = await fetchReportValue({ definitionId: 'proc-1', startDate: '2024-01-01', endDate: '2024-12-31' });
    expect(result.data.total).toBe(500);
  });

  it('fetchExportFlowData - 导出流程数据', async () => {
    const mockData = { filePath: '/exports/flow-data.xlsx' };
    mock.onPost(`${BASE_URL}/workflow/monitor/statistics/export`).reply(200, mockData);
    const result = await fetchExportFlowData({ definitionId: 'proc-1' });
    expect(result.data.filePath).toBe('/exports/flow-data.xlsx');
  });
});

describe('流程徽章', () => {
  it('fetchWorkflowBadgeByProcId - 根据流程ID获取徽章', async () => {
    const mockData = { count: 5, procId: 'proc-1' };
    mock.onGet(`${BASE_URL}/workflow/badge/getByProcId`).reply(200, mockData);
    const result = await fetchWorkflowBadgeByProcId('proc-1');
    expect(result.data.count).toBe(5);
  });

  it('fetchWorkflowBadgeBatch - 批量获取徽章', async () => {
    const mockData = [
      { procId: 'proc-1', count: 3 },
      { procId: 'proc-2', count: 7 }
    ];
    mock.onGet(`${BASE_URL}/workflow/badge/getBatchByProcIds`).reply(200, mockData);
    const result = await fetchWorkflowBadgeBatch(['proc-1', 'proc-2']);
    expect(result.data).toHaveLength(2);
  });

  it('fetchWorkflowBadgeTotal - 获取徽章总数', async () => {
    const mockData = { total: 99 };
    mock.onGet(`${BASE_URL}/workflow/badge/getTotalBadge`).reply(200, mockData);
    const result = await fetchWorkflowBadgeTotal();
    expect(result.data.total).toBe(99);
  });
});

describe('流程收藏', () => {
  it('fetchFavoriteProcessDefinition - 收藏流程定义', async () => {
    mock.onPost(`${BASE_URL}/workflow/badge/list`).reply(200, true);
    const result = await fetchFavoriteProcessDefinition({ procDefId: 'proc-1' });
    expect(result.data).toBe(true);
  });

  it('fetchCancelFavoriteProcessDefinition - 取消收藏', async () => {
    mock.onDelete(`${BASE_URL}/workflow/badge/delete/proc-1`).reply(200, true);
    const result = await fetchCancelFavoriteProcessDefinition('proc-1');
    expect(result.data).toBe(true);
  });

  it('fetchIsFavoriteProcessDefinition - 检查是否收藏', async () => {
    const mockData = { isFavorite: true };
    mock.onGet(`${BASE_URL}/workflow/badge/check`).reply(200, mockData);
    const result = await fetchIsFavoriteProcessDefinition('proc-1');
    expect(result.data.isFavorite).toBe(true);
  });

  it('fetchFavoriteProcessDefinitionCount - 获取收藏数量', async () => {
    const mockData = { count: 15 };
    mock.onGet(`${BASE_URL}/workflow/badge/total`).reply(200, mockData);
    const result = await fetchFavoriteProcessDefinitionCount();
    expect(result.data.count).toBe(15);
  });

  it('fetchFavoriteProcessDefinitionList - 获取收藏列表', async () => {
    const mockData = [{ procDefId: 'proc-1', procDefName: '请假流程' }];
    mock.onGet(`${BASE_URL}/workflow/badge/list`).reply(200, mockData);
    const result = await fetchFavoriteProcessDefinitionList();
    expect(result.data).toHaveLength(1);
  });
});

describe('印章管理', () => {
  it('fetchStampList - 获取印章列表', async () => {
    const mockData = [{ stampId: '1', name: '公章', isDefault: true }];
    mock.onGet(`${BASE_URL}/workflow/stamp/list`).reply(200, mockData);
    const result = await fetchStampList();
    expect(result.data).toHaveLength(1);
  });

  it('fetchStampDetail - 获取印章详情', async () => {
    const mockData = { stampId: '1', name: '公章', imageUrl: '/stamps/1.png' };
    mock.onGet(`${BASE_URL}/workflow/stamp/1`).reply(200, mockData);
    const result = await fetchStampDetail('1');
    expect(result.data.name).toBe('公章');
  });

  it('fetchUploadStamp - 上传印章', async () => {
    mock.onPost(`${BASE_URL}/workflow/stamp/upload`).reply(200, { stampId: 'new-stamp' });
    const file = new File([''], 'stamp.png', { type: 'image/png' });
    const result = await fetchUploadStamp({ name: '新印章', file });
    expect(result.data.stampId).toBe('new-stamp');
  });

  it('fetchUpdateStamp - 更新印章', async () => {
    mock.onPut(`${BASE_URL}/workflow/stamp/update`).reply(200, true);
    const result = await fetchUpdateStamp({ stampId: '1', name: '已更新' });
    expect(result.data).toBe(true);
  });

  it('fetchDeleteStamp - 删除印章', async () => {
    mock.onDelete(`${BASE_URL}/workflow/stamp/1`).reply(200, true);
    const result = await fetchDeleteStamp('1');
    expect(result.data).toBe(true);
  });

  it('fetchSetDefaultStamp - 设置默认印章', async () => {
    mock.onPut(`${BASE_URL}/workflow/stamp/setDefault`).reply(200, true);
    const result = await fetchSetDefaultStamp({ stampId: '1' });
    expect(result.data).toBe(true);
  });

  it('fetchUseStamp - 使用印章', async () => {
    const mockData = { usageId: 'usage-1' };
    mock.onPost(`${BASE_URL}/workflow/stamp/use`).reply(200, mockData);
    const result = await fetchUseStamp({ stampId: '1', instId: 'inst-1', stepId: 'step-1' });
    expect(result.data.usageId).toBe('usage-1');
  });

  it('fetchStampUsageList - 获取印章使用记录', async () => {
    const mockData = [{ usageId: '1', stampId: '1', usedAt: '2024-01-01' }];
    mock.onGet(`${BASE_URL}/workflow/stamp/usage/list`).reply(200, mockData);
    const result = await fetchStampUsageList({ stampId: '1' });
    expect(result.data).toHaveLength(1);
  });

  it('fetchDeleteStampUsage - 删除印章使用记录', async () => {
    mock.onDelete(`${BASE_URL}/workflow/stamp/usage/usage-1`).reply(200, true);
    const result = await fetchDeleteStampUsage('usage-1');
    expect(result.data).toBe(true);
  });

  it('fetchInstStampList - 获取流程实例印章列表', async () => {
    const mockData = [{ stampId: '1', stampName: '公章', usedAt: '2024-01-01' }];
    mock.onGet(`${BASE_URL}/workflow/stamp/instance/inst-1`).reply(200, mockData);
    const result = await fetchInstStampList('inst-1');
    expect(result.data).toHaveLength(1);
  });

  it('fetchStepStampList - 获取步骤印章列表', async () => {
    const mockData = [{ stampId: '1', stepId: 'step-1' }];
    mock.onGet(`${BASE_URL}/workflow/stamp/step`).reply(200, mockData);
    const result = await fetchStepStampList({ stepId: 'step-1' });
    expect(result.data).toHaveLength(1);
  });
});
