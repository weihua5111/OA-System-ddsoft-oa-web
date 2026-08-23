/**
 * 表格流程数据 API 测试
 * @description 测试 workflow/tableFlowData.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchTableFlowList,
  fetchTableFlowDetail,
  fetchTableFlowData,
  saveTableFlowData,
  updateTableFlowData,
  deleteTableFlowData,
  batchDeleteTableFlowData,
  exportTableFlowData,
  fetchTableFlowColumns,
  fetchTableFlowTemplate,
  fetchTableFlowTree,
  fetchTableFlowColumnOptions,
} from '@/service/api/workflow/tableFlowData';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchTableFlowList - 获取表格流程列表', () => {
  it('should return table flow list', async () => {
    const mockData = [
      { id: 'flow-1', name: '表格流程1', status: 1 },
      { id: 'flow-2', name: '表格流程2', status: 1 },
    ];
    mock.onGet(`${BASE_URL}/flow/tableFlow/list`).reply(200, mockData);

    const result = await fetchTableFlowList({ pageNo: 1, pageSize: 10 });
    expect(result.data).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/flow/tableFlow/list`).reply(200, []);

    await fetchTableFlowList({ name: '测试', status: 1 });
    expect(mock.history.get[0].params.name).toBe('测试');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/flow/tableFlow/list`).reply(200, []);

    const result = await fetchTableFlowList();
    expect(result.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/flow/tableFlow/list`).reply(500, 'Server error');

    await expect(fetchTableFlowList()).rejects.toThrow();
  });
});

describe('fetchTableFlowDetail - 获取表格流程详情', () => {
  it('should return table flow detail', async () => {
    const mockData = {
      id: 'flow-1',
      name: '表格流程详情',
      columns: [],
      data: {},
    };
    mock.onGet(`${BASE_URL}/flow/tableFlow/flow-1`).reply(200, mockData);

    const result = await fetchTableFlowDetail('flow-1');
    expect(result.data.name).toBe('表格流程详情');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/flow/tableFlow/999`).reply(404, 'Not found');

    await expect(fetchTableFlowDetail('999')).rejects.toThrow();
  });
});

describe('fetchTableFlowData - 获取表格流程数据', () => {
  it('should return flow data', async () => {
    const mockData = {
      rows: [
        { id: 1, name: '数据1', value: 100 },
        { id: 2, name: '数据2', value: 200 },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/flow/tableFlow/data/flow-1`).reply(200, mockData);

    const result = await fetchTableFlowData('flow-1', { pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass query parameters', async () => {
    mock.onGet(`${BASE_URL}/flow/tableFlow/data/flow-1`).reply(200, { rows: [], total: 0 });

    await fetchTableFlowData('flow-1', { keyword: '测试', status: 1 });
    expect(mock.history.get[0].params.keyword).toBe('测试');
  });
});

describe('saveTableFlowData - 保存表格流程数据', () => {
  it('should save data successfully', async () => {
    mock.onPost(`${BASE_URL}/flow/tableFlow/data`).reply(200);

    await expect(saveTableFlowData({ flowId: 'flow-1', data: { name: '新数据' } })).resolves.toBeDefined();
  });

  it('should send complete data', async () => {
    mock.onPost(`${BASE_URL}/flow/tableFlow/data`).reply(200);

    await saveTableFlowData({
      flowId: 'flow-1',
      data: { name: '完整数据', value: 100 },
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('updateTableFlowData - 更新表格流程数据', () => {
  it('should update data successfully', async () => {
    mock.onPut(`${BASE_URL}/flow/tableFlow/data/data-1`).reply(200);

    await expect(updateTableFlowData('data-1', { name: '已更新' })).resolves.toBeDefined();
  });
});

describe('deleteTableFlowData - 删除表格流程数据', () => {
  it('should delete data successfully', async () => {
    mock.onDelete(`${BASE_URL}/flow/tableFlow/data/data-1`).reply(200);

    await expect(deleteTableFlowData('data-1')).resolves.toBeDefined();
  });
});

describe('batchDeleteTableFlowData - 批量删除表格流程数据', () => {
  it('should batch delete successfully', async () => {
    mock.onPost(`${BASE_URL}/flow/tableFlow/data/batchDelete`).reply(200);

    await expect(batchDeleteTableFlowData(['data-1', 'data-2'])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onPost(`${BASE_URL}/flow/tableFlow/data/batchDelete`).reply(200);

    await batchDeleteTableFlowData(['data-1', 'data-2', 'data-3']);
    expect(mock.history.post[0].data).toContain('data-1');
  });
});

describe('exportTableFlowData - 导出表格流程数据', () => {
  it('should export data successfully', async () => {
    const blobData = new Blob(['export data']);
    mock.onPost(`${BASE_URL}/flow/tableFlow/export`).reply(200, blobData);

    const result = await exportTableFlowData({ flowId: 'flow-1' });
    expect(result).toBeDefined();
  });

  it('should pass export parameters', async () => {
    const blobData = new Blob(['']);
    mock.onPost(`${BASE_URL}/flow/tableFlow/export`).reply(200, blobData);

    await exportTableFlowData({ flowId: 'flow-1', format: 'xlsx' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchTableFlowColumns - 获取表格流程列定义', () => {
  it('should return columns', async () => {
    const mockData = [
      { field: 'name', label: '名称', type: 'input' },
      { field: 'value', label: '数值', type: 'number' },
      { field: 'status', label: '状态', type: 'select' },
    ];
    mock.onGet(`${BASE_URL}/flow/tableFlow/columns/flow-1`).reply(200, mockData);

    const result = await fetchTableFlowColumns('flow-1');
    expect(result.data).toHaveLength(3);
  });
});

describe('fetchTableFlowTemplate - 获取表格流程模板', () => {
  it('should return template', async () => {
    const mockData = {
      id: 'tpl-1',
      name: '模板1',
      columns: [],
      config: {},
    };
    mock.onGet(`${BASE_URL}/flow/tableFlow/template/tpl-1`).reply(200, mockData);

    const result = await fetchTableFlowTemplate('tpl-1');
    expect(result.data.name).toBe('模板1');
  });
});

describe('fetchTableFlowTree - 获取表格流程树', () => {
  it('should return tree data', async () => {
    const mockData = [
      {
        id: 'flow-1',
        name: '流程1',
        children: [{ id: 'flow-2', name: '子流程1' }],
      },
    ];
    mock.onGet(`${BASE_URL}/flow/tableFlow/tree`).reply(200, mockData);

    const result = await fetchTableFlowTree();
    expect(result.data).toHaveLength(1);
  });
});

describe('fetchTableFlowColumnOptions - 获取表格流程列选项', () => {
  it('should return column options', async () => {
    const mockData = {
      status: [
        { value: 1, label: '正常' },
        { value: 0, label: '禁用' },
      ],
      type: [
        { value: 'A', label: '类型A' },
        { value: 'B', label: '类型B' },
      ],
    };
    mock.onGet(`${BASE_URL}/flow/tableFlow/columnOptions`).reply(200, mockData);

    const result = await fetchTableFlowColumnOptions();
    expect(result.data.status).toHaveLength(2);
  });
});
