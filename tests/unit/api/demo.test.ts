/**
 * 演示单表 API 测试
 * @description 测试 demo/demo.ts 中的演示单表 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetDemoList,
  fetchCreateDemo,
  fetchUpdateDemo,
  fetchBatchDeleteDemo,
} from '@/service/api/demo/demo';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetDemoList - 获取演示列表', () => {
  it('should return demo list', async () => {
    const mockData = {
      rows: [
        { id: 1, name: '演示1', status: '1' },
        { id: 2, name: '演示2', status: '2' },
      ],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/demo/demo/list`).reply(200, mockData);

    const result = await fetchGetDemoList();
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(10);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/demo/demo/list`).reply(200, { rows: [], total: 0 });

    await fetchGetDemoList({ name: '测试' });
    expect(mock.history.get[0].params.name).toBe('测试');
  });

  it('should support pagination params', async () => {
    mock.onGet(`${BASE_URL}/demo/demo/list`).reply(200, { rows: [], total: 0 });

    await fetchGetDemoList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });
});

describe('fetchGetDemoDetail - 获取演示详情', () => {
  it('should return demo detail', async () => {
    const mockData = { id: 1, name: '演示详情', content: '详细内容' };
    mock.onGet(`${BASE_URL}/demo/demo/1`).reply(200, mockData);

    const result = await fetchGetDemoDetail(1);
    expect(result.data.name).toBe('演示详情');
    expect(result.data.content).toBe('详细内容');
  });

  it('should handle string id', async () => {
    const mockData = { id: 'demo-123', name: '字符串ID演示' };
    mock.onGet(`${BASE_URL}/demo/demo/demo-123`).reply(200, mockData);

    const result = await fetchGetDemoDetail('demo-123');
    expect(result.data.name).toBe('字符串ID演示');
  });
});

describe('fetchCreateDemo - 创建演示', () => {
  it('should create demo successfully', async () => {
    mock.onPost(`${BASE_URL}/demo/demo`).reply(200, true);

    const data = { name: '新演示', content: '演示内容' };
    const result = await fetchCreateDemo(data);
    expect(result.data).toBe(true);
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/demo/demo`).reply(200, true);

    const data = { name: '测试创建', remark: '备注信息' };
    await fetchCreateDemo(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should include all required fields', async () => {
    mock.onPost(`${BASE_URL}/demo/demo`).reply(200, true);

    const data = {
      name: '完整数据',
      content: '内容',
      status: '1',
      orderNum: 1,
    };
    await fetchCreateDemo(data);
    const requestData = JSON.parse(mock.history.post[0].data);
    expect(requestData.name).toBe('完整数据');
    expect(requestData.status).toBe('1');
  });
});

describe('fetchUpdateDemo - 更新演示', () => {
  it('should update demo successfully', async () => {
    mock.onPut(`${BASE_URL}/demo/demo`).reply(200, true);

    const data = { id: 1, name: '已更新', content: '新内容' };
    const result = await fetchUpdateDemo(data);
    expect(result.data).toBe(true);
  });

  it('should send update data with id', async () => {
    mock.onPut(`${BASE_URL}/demo/demo`).reply(200, true);

    const data = { id: 2, name: '修改名称' };
    await fetchUpdateDemo(data);
    const requestData = JSON.parse(mock.history.put[0].data);
    expect(requestData.id).toBe(2);
    expect(requestData.name).toBe('修改名称');
  });

  it('should support partial update', async () => {
    mock.onPut(`${BASE_URL}/demo/demo`).reply(200, true);

    const data = { id: 1, remark: '仅更新备注' };
    await fetchUpdateDemo(data);
    expect(mock.history.put[0].data).toContain('remark');
  });
});

describe('fetchBatchDeleteDemo - 批量删除演示', () => {
  it('should delete single demo successfully', async () => {
    mock.onDelete(`${BASE_URL}/demo/demo/1`).reply(200, true);

    const result = await fetchBatchDeleteDemo(1);
    expect(result.data).toBe(true);
  });

  it('should delete multiple demos with comma separated ids', async () => {
    mock.onDelete(`${BASE_URL}/demo/demo/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteDemo([1, 2, 3]);
    expect(result.data).toBe(true);
    expect(mock.history.delete[0].url).toContain('1,2,3');
  });

  it('should handle string array ids', async () => {
    mock.onDelete(`${BASE_URL}/demo/demo/a,b,c`).reply(200, true);

    const result = await fetchBatchDeleteDemo(['a', 'b', 'c']);
    expect(result.data).toBe(true);
  });

  it('should handle single string id', async () => {
    mock.onDelete(`${BASE_URL}/demo/demo/single-id`).reply(200, true);

    const result = await fetchBatchDeleteDemo('single-id');
    expect(result.data).toBe(true);
  });
});
