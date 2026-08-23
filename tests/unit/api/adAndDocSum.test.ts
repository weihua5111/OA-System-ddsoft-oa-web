/**
 * 工作纪实 API 测试
 * @description 测试 adAndDocSum.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  getDayAdAndDocSumList,
  updateDayDocSum,
  getWeekAdAndDocSumList,
  updateWeekDocSum,
  getMonthAdAndDocSumList,
  updateMonthDocSum,
  getQuarterAdAndDocSumList,
  updateQuarterDocSum,
} from '@/service/api/adAndDocSum';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('getDayAdAndDocSumList - 获取日工作纪实列表', () => {
  it('应返回日工作纪实列表', async () => {
    const mockData = {
      code: 200,
      msg: 'success',
      data: [
        { id: '1', userName: '张三', content: '工作内容1', clockInDate: '2024-01-01' },
        { id: '2', userName: '李四', content: '工作内容2', clockInDate: '2024-01-01' }
      ],
      totalCount: 2
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(200, mockData);

    const result = await getDayAdAndDocSumList({ pageNo: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('应发送正确的查询参数', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    await getDayAdAndDocSumList({ userName: '张三', startDate: '2024-01-01', endDate: '2024-01-31' });
    expect(mock.history.post[0].data.userName).toBe('张三');
  });

  it('应处理空数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    const result = await getDayAdAndDocSumList({});
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理 API 错误', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day/list`).reply(500, 'Server error');

    await expect(getDayAdAndDocSumList({})).rejects.toThrow();
  });
});

describe('updateDayDocSum - 更新日工作纪实', () => {
  it('应成功更新日工作纪实', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day`).reply(200, { code: 200, msg: 'success' });

    await expect(updateDayDocSum({ id: '1', content: '更新后的内容' })).resolves.toBeDefined();
  });

  it('应发送正确的数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day`).reply(200, { code: 200 });

    await updateDayDocSum({ id: '1', content: '测试内容' });
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理更新失败', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/day`).reply(400, 'Validation failed');

    await expect(updateDayDocSum({ id: '1', content: '' })).rejects.toThrow();
  });
});

describe('getWeekAdAndDocSumList - 获取周工作纪实列表', () => {
  it('应返回周工作纪实列表', async () => {
    const mockData = {
      code: 200,
      msg: 'success',
      data: [
        { id: '1', userName: '张三', year: '2024', zhou: '01', content: '周总结1' }
      ],
      totalCount: 1
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/week/list`).reply(200, mockData);

    const result = await getWeekAdAndDocSumList({ year: '2024', zhou: '01' });
    expect(result.data.data).toHaveLength(1);
  });

  it('应发送正确的查询参数', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    await getWeekAdAndDocSumList({ userName: '李四', year: '2024', zhou: '05' });
    expect(mock.history.post[0].data.year).toBe('2024');
  });

  it('应处理空数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    const result = await getWeekAdAndDocSumList({});
    expect(result.data.data).toHaveLength(0);
  });
});

describe('updateWeekDocSum - 更新周工作纪实', () => {
  it('应成功更新周工作纪实', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week`).reply(200, { code: 200 });

    await expect(updateWeekDocSum({ id: '1', content: '周总结内容' })).resolves.toBeDefined();
  });

  it('应发送正确的数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week`).reply(200, { code: 200 });

    await updateWeekDocSum({ id: '1', content: '测试周内容' });
    expect(mock.history.post[0].data.id).toBe('1');
  });
});

describe('getMonthAdAndDocSumList - 获取月工作纪实列表', () => {
  it('应返回月工作纪实列表', async () => {
    const mockData = {
      code: 200,
      msg: 'success',
      data: [
        { id: '1', userName: '张三', year: '2024', moth: '01', content: '月总结1' }
      ],
      totalCount: 1
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/month/list`).reply(200, mockData);

    const result = await getMonthAdAndDocSumList({ year: '2024', moth: '01' });
    expect(result.data.data).toHaveLength(1);
  });

  it('应发送正确的查询参数', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/month/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    await getMonthAdAndDocSumList({ userName: '王五', year: '2024', moth: '06' });
    expect(mock.history.post[0].data.moth).toBe('06');
  });

  it('应处理空数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/month/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    const result = await getMonthAdAndDocSumList({});
    expect(result.data.data).toHaveLength(0);
  });
});

describe('updateMonthDocSum - 更新月工作纪实', () => {
  it('应成功更新月工作纪实', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week`).reply(200, { code: 200 });

    await expect(updateMonthDocSum({ id: '1', content: '月总结内容' })).resolves.toBeDefined();
  });

  it('应发送正确的数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/week`).reply(200, { code: 200 });

    await updateMonthDocSum({ id: '1', content: '测试月内容' });
    expect(mock.history.post[0].data.content).toBe('测试月内容');
  });
});

describe('getQuarterAdAndDocSumList - 获取季度工作纪实列表', () => {
  it('应返回季度工作纪实列表', async () => {
    const mockData = {
      code: 200,
      msg: 'success',
      data: [
        { id: '1', userName: '张三', year: '2024', quarter: 'Q1', content: '季度总结1' }
      ],
      totalCount: 1
    };
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter/list`).reply(200, mockData);

    const result = await getQuarterAdAndDocSumList({ year: '2024', quarter: 'Q1' });
    expect(result.data.data).toHaveLength(1);
  });

  it('应发送正确的查询参数', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    await getQuarterAdAndDocSumList({ userName: '赵六', year: '2024', quarter: 'Q2' });
    expect(mock.history.post[0].data.quarter).toBe('Q2');
  });

  it('应处理空数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter/list`).reply(200, { code: 200, data: [], totalCount: 0 });

    const result = await getQuarterAdAndDocSumList({});
    expect(result.data.data).toHaveLength(0);
  });
});

describe('updateQuarterDocSum - 更新季度工作纪实', () => {
  it('应成功更新季度工作纪实', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter`).reply(200, { code: 200 });

    await expect(updateQuarterDocSum({ id: '1', content: '季度总结内容' })).resolves.toBeDefined();
  });

  it('应发送正确的数据', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter`).reply(200, { code: 200 });

    await updateQuarterDocSum({ id: '1', content: '测试季度内容' });
    expect(mock.history.post[0].data.id).toBe('1');
  });

  it('应处理更新失败', async () => {
    mock.onPost(`${BASE_URL}/oa/doc-sum/quarter`).reply(400, 'Validation failed');

    await expect(updateQuarterDocSum({ id: '1', content: '' })).rejects.toThrow();
  });
});
