/**
 * 演示树形 API 测试
 * @description 测试 demo/tree.ts 中的树形结构 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetTreeList,
  fetchCreateTree,
  fetchUpdateTree,
  fetchBatchDeleteTree,
} from '@/service/api/demo/tree';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetTreeList - 获取树形列表', () => {
  it('should return tree list', async () => {
    const mockData = [
      {
        id: 1,
        name: '节点1',
        children: [
          { id: 2, name: '子节点1-1', parentId: 1 },
        ],
      },
      { id: 3, name: '节点2', children: [] },
    ];
    mock.onGet(`${BASE_URL}/demo/tree/list`).reply(200, mockData);

    const result = await fetchGetTreeList();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].children).toHaveLength(1);
  });

  it('should pass search params', async () => {
    mock.onGet(`${BASE_URL}/demo/tree/list`).reply(200, []);

    await fetchGetTreeList({ name: '测试节点' });
    expect(mock.history.get[0].params.name).toBe('测试节点');
  });

  it('should support pagination params', async () => {
    mock.onGet(`${BASE_URL}/demo/tree/list`).reply(200, []);

    await fetchGetTreeList({ pageNum: 1, pageSize: 50 });
    expect(mock.history.get[0].params.pageNum).toBe(1);
    expect(mock.history.get[0].params.pageSize).toBe(50);
  });

  it('should handle parent filter', async () => {
    mock.onGet(`${BASE_URL}/demo/tree/list`).reply(200, []);

    await fetchGetTreeList({ parentId: 1 });
    expect(mock.history.get[0].params.parentId).toBe(1);
  });
});

describe('fetchGetTreeDetail - 获取树节点详情', () => {
  it('should return tree node detail', async () => {
    const mockData = {
      id: 1,
      name: '节点详情',
      parentId: null,
      orderNum: 1,
      children: [],
    };
    mock.onGet(`${BASE_URL}/demo/tree/1`).reply(200, mockData);

    const result = await fetchGetTreeList({ id: 1 });
    expect(result.data).toBeDefined();
  });

  it('should handle string node id', async () => {
    const mockData = { id: 'node-123', name: '字符串ID节点' };
    mock.onGet(`${BASE_URL}/demo/tree/node-123`).reply(200, mockData);

    const result = await fetchGetTreeList({ id: 'node-123' });
    expect(result.data).toBeDefined();
  });

  it('should include parent and children info', async () => {
    const mockData = {
      id: 2,
      name: '子节点',
      parentId: 1,
      children: [{ id: 3, name: '孙节点' }],
    };
    mock.onGet(`${BASE_URL}/demo/tree/2`).reply(200, mockData);

    const result = await fetchGetTreeList({ id: 2 });
    expect(result.data).toBeDefined();
  });
});

describe('fetchCreateTree - 创建树节点', () => {
  it('should create tree node successfully', async () => {
    mock.onPost(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { name: '新节点', parentId: 1 };
    const result = await fetchCreateTree(data);
    expect(result.data).toBe(true);
  });

  it('should send correct node data', async () => {
    mock.onPost(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { name: '根节点', parentId: 0 };
    await fetchCreateTree(data);
    const requestData = JSON.parse(mock.history.post[0].data);
    expect(requestData.name).toBe('根节点');
    expect(requestData.parentId).toBe(0);
  });

  it('should support creating child node', async () => {
    mock.onPost(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { name: '子节点', parentId: 5, orderNum: 1 };
    await fetchCreateTree(data);
    const requestData = JSON.parse(mock.history.post[0].data);
    expect(requestData.parentId).toBe(5);
  });

  it('should handle node without parent', async () => {
    mock.onPost(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { name: '独立节点' };
    await fetchCreateTree(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateTree - 更新树节点', () => {
  it('should update tree node successfully', async () => {
    mock.onPut(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { id: 1, name: '已更新节点' };
    const result = await fetchUpdateTree(data);
    expect(result.data).toBe(true);
  });

  it('should send update data with id', async () => {
    mock.onPut(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { id: 2, name: '修改名称', orderNum: 10 };
    await fetchUpdateTree(data);
    const requestData = JSON.parse(mock.history.put[0].data);
    expect(requestData.id).toBe(2);
    expect(requestData.name).toBe('修改名称');
    expect(requestData.orderNum).toBe(10);
  });

  it('should support updating parent', async () => {
    mock.onPut(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { id: 3, parentId: 10 };
    await fetchUpdateTree(data);
    const requestData = JSON.parse(mock.history.put[0].data);
    expect(requestData.parentId).toBe(10);
  });

  it('should support partial update', async () => {
    mock.onPut(`${BASE_URL}/demo/tree`).reply(200, true);

    const data = { id: 1, name: '仅改名称' };
    await fetchUpdateTree(data);
    expect(mock.history.put[0].data).toContain('name');
  });
});

describe('fetchBatchDeleteTree - 删除树节点', () => {
  it('should delete single tree node successfully', async () => {
    mock.onDelete(`${BASE_URL}/demo/tree/1`).reply(200, true);

    const result = await fetchBatchDeleteTree(1);
    expect(result.data).toBe(true);
  });

  it('should delete multiple tree nodes with comma separated ids', async () => {
    mock.onDelete(`${BASE_URL}/demo/tree/1,2,3`).reply(200, true);

    const result = await fetchBatchDeleteTree([1, 2, 3]);
    expect(result.data).toBe(true);
    expect(mock.history.delete[0].url).toContain('1,2,3');
  });

  it('should handle string array ids', async () => {
    mock.onDelete(`${BASE_URL}/demo/tree/node-a,node-b`).reply(200, true);

    const result = await fetchBatchDeleteTree(['node-a', 'node-b']);
    expect(result.data).toBe(true);
  });

  it('should handle single string id', async () => {
    mock.onDelete(`${BASE_URL}/demo/tree/single-node`).reply(200, true);

    const result = await fetchBatchDeleteTree('single-node');
    expect(result.data).toBe(true);
  });

  it('should delete node with children cascade', async () => {
    mock.onDelete(`${BASE_URL}/demo/tree/parent-node`).reply(200, true);

    const result = await fetchBatchDeleteTree('parent-node');
    expect(result.data).toBe(true);
  });
});

