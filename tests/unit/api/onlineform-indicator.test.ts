/**
 * 指标管理 API 测试
 * @description 测试 onlineform/indicator.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchIndicatorList,
  fetchIndicatorDetail,
  configIndicator,
  fetchWarningList,
  toggleIndicatorFollow,
  fetchIndicatorOverview,
  fetchIndicatorReport,
  fetchWarningHistory,
  exportIndicatorDetail,
} from '@/service/api/onlineform/indicator';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchIndicatorList - 获取指标列表', () => {
  it('should return indicator list', async () => {
    const mockData = {
      data: {
        list: [
          { id: 1, formName: '指标1', warningStatus: 0 },
          { id: 2, formName: '指标2', warningStatus: 1 },
        ],
        count: 2,
        pageNo: 1,
        pageSize: 10,
      },
    };
    mock.onGet(`${BASE_URL}/formDataReport/indicator/list`).reply(200, mockData);

    const result = await fetchIndicatorList({ pageNo: 1, pageSize: 10 });
    expect(result.data.data.list).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/list`).reply(200, { data: { list: [], count: 0 } });

    await fetchIndicatorList({
      formName: '销售',
      personResponsible: '张三',
      warningStatus: 1,
    });
    expect(mock.history.get[0].params.warningStatus).toBe(1);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/list`).reply(200, { data: { list: [], count: 0 } });

    const result = await fetchIndicatorList();
    expect(result.data.data.list).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/list`).reply(500, 'Server error');

    await expect(fetchIndicatorList()).rejects.toThrow();
  });
});

describe('fetchIndicatorDetail - 获取指标详情', () => {
  it('should return indicator detail', async () => {
    const mockData = {
      data: {
        id: 1,
        formName: '指标详情',
        description: '详细描述',
      },
    };
    mock.onGet(`${BASE_URL}/formDataReport/indicator/1`).reply(200, mockData);

    const result = await fetchIndicatorDetail(1);
    expect(result.data.data.formName).toBe('指标详情');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/999`).reply(404, 'Not found');

    await expect(fetchIndicatorDetail(999)).rejects.toThrow();
  });
});

describe('configIndicator - 配置指标', () => {
  it('should config indicator successfully', async () => {
    mock.onPost(`${BASE_URL}/formDataReport/indicator/config`).reply(200);

    await expect(configIndicator({
      formId: 1,
      startSwitch: 1,
      dataPermission: {
        type: 'dept',
        deptIds: ['dept-1'],
      },
    })).resolves.toBeDefined();
  });

  it('should send warning config', async () => {
    mock.onPost(`${BASE_URL}/formDataReport/indicator/config`).reply(200);

    await configIndicator({
      formId: 1,
      warningConfig: [
        { fieldName: 'sales', threshold: 100, rule: 'gt', message: '超过阈值' },
      ],
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchWarningList - 获取预警列表', () => {
  it('should return warning list', async () => {
    const mockData = {
      data: [
        { id: 1, warningprompt: '预警1' },
        { id: 2, warningprompt: '预警2' },
      ],
    };
    mock.onGet(`${BASE_URL}/formDataReport/indicator/warnings`).reply(200, mockData);

    const result = await fetchWarningList(1);
    expect(result.data.data).toHaveLength(2);
  });

  it('should pass formId parameter', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/warnings`).reply(200, { data: [] });

    await fetchWarningList(123);
    expect(mock.history.get[0].params.formId).toBe(123);
  });
});

describe('toggleIndicatorFollow - 关注/取消关注指标', () => {
  it('should toggle follow successfully', async () => {
    const mockData = { data: true };
    mock.onPost(`${BASE_URL}/formDataReport/indicator/follow/1`).reply(200, mockData);

    const result = await toggleIndicatorFollow(1);
    expect(result.data.data).toBe(true);
  });

  it('should handle unfollow', async () => {
    const mockData = { data: false };
    mock.onPost(`${BASE_URL}/formDataReport/indicator/follow/1`).reply(200, mockData);

    const result = await toggleIndicatorFollow(1);
    expect(result.data.data).toBe(false);
  });
});

describe('fetchIndicatorOverview - 获取指标汇总数据', () => {
  it('should return overview data', async () => {
    const mockData = {
      data: {
        treeData: [{ key: 'root', title: '分类' }],
        indicators: [{ id: 1, formName: '指标' }],
        warningStats: { normal: 10, warning: 3, exceed: 1 },
        followCount: 5,
        categoryCount: 4,
      },
    };
    mock.onGet(`${BASE_URL}/formDataReport/indicator/overview`).reply(200, mockData);

    const result = await fetchIndicatorOverview();
    expect(result.data.data.warningStats.normal).toBe(10);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/overview`).reply(200, { data: {} });

    await fetchIndicatorOverview({ formGroupId: 'group-1', warningStatus: 1 });
    expect(mock.history.get[0].params.formGroupId).toBe('group-1');
  });
});

describe('fetchIndicatorReport - 获取指标数据报表', () => {
  it('should return indicator report', async () => {
    const mockData = {
      data: {
        formId: 1,
        formName: '销售报表',
        switchAll: 1,
        oneFieldData: { currentValue: 1000 },
        label: '销售额',
      },
    };
    mock.onGet(`${BASE_URL}/formDataReport/indicator/report`).reply(200, mockData);

    const result = await fetchIndicatorReport({ formId: 1 });
    expect(result.data.data.oneFieldData.currentValue).toBe(1000);
  });

  it('should pass date range parameters', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/report`).reply(200, { data: {} });

    await fetchIndicatorReport({
      formId: 1,
      startTime: '2024-01-01',
      endTime: '2024-12-31',
    });
    expect(mock.history.get[0].params).toBeDefined();
  });

  it('should pass user and dept filters', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/report`).reply(200, { data: {} });

    await fetchIndicatorReport({
      formId: 1,
      userId: 'user-1',
      deptId: 'dept-1',
    });
    expect(mock.history.get[0].params.userId).toBe('user-1');
  });
});

describe('fetchWarningHistory - 获取预警历史', () => {
  it('should return warning history', async () => {
    const mockData = {
      data: {
        list: [
          { id: 1, warningprompt: '预警记录1' },
          { id: 2, warningprompt: '预警记录2' },
        ],
        totalCount: 2,
      },
    };
    mock.onGet(`${BASE_URL}/formDataReport/indicator/warningHistory`).reply(200, mockData);

    const result = await fetchWarningHistory({ formId: 1, pageNo: 1, pageSize: 10 });
    expect(result.data.data.list).toHaveLength(2);
  });

  it('should pass pagination parameters', async () => {
    mock.onGet(`${BASE_URL}/formDataReport/indicator/warningHistory`).reply(200, { data: { list: [], totalCount: 0 } });

    await fetchWarningHistory({ formId: 1, pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
  });
});

describe('exportIndicatorDetail - 导出指标明细', () => {
  it('should export indicator successfully', async () => {
    const blobData = new Blob(['export data'], { type: 'application/vnd.ms-excel' });
    mock.onGet(`${BASE_URL}/formDataReport/exportFormDetailData`).reply(200, blobData);

    const result = await exportIndicatorDetail(1);
    expect(result).toBeDefined();
  });

  it('should pass formId parameter', async () => {
    const blobData = new Blob(['']);
    mock.onGet(`${BASE_URL}/formDataReport/exportFormDetailData`).reply(200, blobData);

    await exportIndicatorDetail(123);
    expect(mock.history.get[0].params.formId).toBe(123);
  });
});
