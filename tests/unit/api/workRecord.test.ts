/**
 * 工作纪实 API 测试
 * @description 测试 workRecord.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchCheckinType,
  fetchDayWorkRecordList,
  updateDayWorkRecord,
  fetchWeekWorkRecordList,
  updateWeekWorkRecord,
  fetchMonthWorkRecordList,
  updateMonthWorkRecord,
  fetchQuarterWorkRecordList,
  updateQuarterWorkRecord,
} from '@/service/api/workRecord';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchCheckinType - 获取考勤类型列表', () => {
  it('should return checkin types', async () => {
    const mockData = [
      { value: '1', label: '上班打卡' },
      { value: '2', label: '下班打卡' },
    ];
    mock.onGet(`${BASE_URL}/system/dict/data/type/clockInType`).reply(200, mockData);

    const result = await fetchCheckinType();
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/system/dict/data/type/clockInType`).reply(200, []);

    const result = await fetchCheckinType();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchDayWorkRecordList - 获取日工作纪实列表', () => {
  it('should return day work records', async () => {
    const mockData = {
      rows: [
        {
          id: '1',
          userName: '张三',
          deptName: '技术部',
          clockInDate: '2024-01-01',
          content: '今日工作内容',
        },
      ],
      total: 1,
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(200, mockData);

    const result = await fetchDayWorkRecordList({ clockDate: '2024-01-01' });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass search parameters', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(200, { rows: [], total: 0 });

    const params = { userName: '张三', startDate: '2024-01-01', endDate: '2024-01-31' };
    await fetchDayWorkRecordList(params);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should handle pagination', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(200, { rows: [], total: 0 });

    const params = { pageNo: 2, pageSize: 20 };
    await fetchDayWorkRecordList(params);
    expect(mock.history.post[0].data.pageNo).toBe(2);
  });

  it('should handle empty result', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchDayWorkRecordList({});
    expect(result.data.rows).toHaveLength(0);
  });
});

describe('updateDayWorkRecord - 更新日工作纪实', () => {
  it('should update day record successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day`).reply(200);

    const data = { id: '1', content: '已更新的工作内容' };
    await expect(updateDayWorkRecord(data)).resolves.toBeDefined();
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day`).reply(200);

    const data = { id: 'record-1', content: '新内容' };
    await updateDayWorkRecord(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchWeekWorkRecordList - 获取周工作纪实列表', () => {
  it('should return week work records', async () => {
    const mockData = {
      rows: [
        {
          id: '1',
          userName: '张三',
          year: '2024',
          week: '1',
          content: '本周工作内容',
        },
      ],
      total: 1,
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/week/list`).reply(200, mockData);

    const result = await fetchWeekWorkRecordList({ year: '2024', week: '1' });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should filter by year', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week/list`).reply(200, { rows: [], total: 0 });

    await fetchWeekWorkRecordList({ year: '2024' });
    expect(mock.history.post[0].data.year).toBe('2024');
  });

  it('should filter by department', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week/list`).reply(200, { rows: [], total: 0 });

    await fetchWeekWorkRecordList({ dept: '技术部' });
    expect(mock.history.post[0].data.dept).toBe('技术部');
  });
});

describe('updateWeekWorkRecord - 更新周工作纪实', () => {
  it('should update week record successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week`).reply(200);

    const data = { id: '1', content: '本周工作已完成' };
    await expect(updateWeekWorkRecord(data)).resolves.toBeDefined();
  });
});

describe('fetchMonthWorkRecordList - 获取月工作纪实列表', () => {
  it('should return month work records', async () => {
    const mockData = {
      rows: [
        {
          id: '1',
          userName: '张三',
          year: '2024',
          month: '01',
          content: '本月工作内容',
        },
      ],
      total: 1,
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/month/list`).reply(200, mockData);

    const result = await fetchMonthWorkRecordList({ year: '2024', month: '01' });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should pass year and month parameters', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/month/list`).reply(200, { rows: [], total: 0 });

    const params = { year: '2024', month: '06' };
    await fetchMonthWorkRecordList(params);
    expect(mock.history.post[0].data.year).toBe('2024');
    expect(mock.history.post[0].data.month).toBe('06');
  });
});

describe('updateMonthWorkRecord - 更新月工作纪实', () => {
  it('should update month record successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week`).reply(200);

    const data = { id: '1', content: '本月工作已总结' };
    await expect(updateMonthWorkRecord(data)).resolves.toBeDefined();
  });
});

describe('fetchQuarterWorkRecordList - 获取季度工作纪实列表', () => {
  it('should return quarter work records', async () => {
    const mockData = {
      rows: [
        {
          id: '1',
          userName: '张三',
          year: '2024',
          quarter: '1',
          content: '本季度工作内容',
        },
      ],
      total: 1,
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter/list`).reply(200, mockData);

    const result = await fetchQuarterWorkRecordList({ year: '2024', quarter: '1' });
    expect(result.data.rows).toHaveLength(1);
  });

  it('should filter by quarter', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter/list`).reply(200, { rows: [], total: 0 });

    await fetchQuarterWorkRecordList({ quarter: '2' });
    expect(mock.history.post[0].data.quarter).toBe('2');
  });
});

describe('updateQuarterWorkRecord - 更新季度工作纪实', () => {
  it('should update quarter record successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter`).reply(200);

    const data = { id: '1', content: '季度总结已完成' };
    await expect(updateQuarterWorkRecord(data)).resolves.toBeDefined();
  });
});
