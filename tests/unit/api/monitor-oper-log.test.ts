/**
 * 操作日志 API 测试
 * @description 测试 modules/monitor/oper-log.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { fetchBatchDeleteOperLog, fetchCleanOperLog, fetchGetOperLogList } from '@/service/api/monitor/oper-log';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetOperLogList - 获取操作日志列表', () => {
  it('should return oper log list with pagination', async () => {
    const mockData = {
      rows: [
        {
          operId: 1,
          title: '用户管理',
          businessType: '新增',
          operType: 'insert',
          operName: 'admin',
          operTime: '2024-01-01 10:00:00',
          status: 0
        },
        {
          operId: 2,
          title: '角色管理',
          businessType: '修改',
          operType: 'update',
          operName: 'admin',
          operTime: '2024-01-01 11:00:00',
          status: 0
        }
      ],
      total: 100,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/monitor/operlog/list`).reply(200, mockData);

    const result = await fetchGetOperLogList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(100);
  });

  it('should pass search parameters', async () => {
    mock.onGet(`${BASE_URL}/monitor/operlog/list`).reply(200, { rows: [], total: 0 });

    await fetchGetOperLogList({ title: '用户管理', operName: 'admin', businessType: '新增' });
    expect(mock.history.get[0].params.title).toBe('用户管理');
    expect(mock.history.get[0].params.operName).toBe('admin');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/monitor/operlog/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchGetOperLogList();
    expect(result.data.rows).toHaveLength(0);
    expect(result.data.total).toBe(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/monitor/operlog/list`).reply(500, 'Server error');

    await expect(fetchGetOperLogList()).rejects.toThrow();
  });

  it('should filter by status', async () => {
    const mockData = {
      rows: [{ operId: 1, status: 0, title: '成功操作' }],
      total: 1
    };
    mock.onGet(`${BASE_URL}/monitor/operlog/list`).reply(200, mockData);

    await fetchGetOperLogList({ status: 0 });
    expect(mock.history.get[0].params.status).toBe(0);
  });

  it('should filter by date range', async () => {
    const mockData = { rows: [], total: 0 };
    mock.onGet(`${BASE_URL}/monitor/operlog/list`).reply(200, mockData);

    await fetchGetOperLogList({ startDate: '2024-01-01', endDate: '2024-01-31' });
    expect(mock.history.get[0].params.startDate).toBe('2024-01-01');
    expect(mock.history.get[0].params.endDate).toBe('2024-01-31');
  });
});

describe('fetchBatchDeleteOperLog - 批量删除操作日志', () => {
  it('should delete oper logs successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/1,2,3`).reply(200, true);

    await expect(fetchBatchDeleteOperLog([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/1,2,3,4,5`).reply(200, true);

    await fetchBatchDeleteOperLog([1, 2, 3, 4, 5]);
    expect(mock.history.delete[0].url).toContain('1,2,3,4,5');
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/999`).reply(400, 'Delete failed');

    await expect(fetchBatchDeleteOperLog([999])).rejects.toThrow();
  });

  it('should handle single id deletion', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/1`).reply(200, true);

    await expect(fetchBatchDeleteOperLog([1])).resolves.toBeDefined();
  });

  it('should use DELETE method', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/1,2`).reply(200, true);

    await fetchBatchDeleteOperLog([1, 2]);
    expect(mock.history.delete).toHaveLength(1);
  });
});

describe('fetchCleanOperLog - 清空操作日志', () => {
  it('should clean oper logs successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/clean`).reply(200, true);

    await expect(fetchCleanOperLog()).resolves.toBeDefined();
  });

  it('should use DELETE method', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/clean`).reply(200, true);

    await fetchCleanOperLog();
    expect(mock.history.delete).toHaveLength(1);
  });

  it('should handle clean error', async () => {
    mock.onDelete(`${BASE_URL}/monitor/operlog/clean`).reply(500, 'Clean failed');

    await expect(fetchCleanOperLog()).rejects.toThrow();
  });
});
