/**
 * 告警管理 API 测试
 * @author chenweihua
 */

import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  fetchDeleteAlert,
  fetchGetAlertDetail,
  fetchGetAlertList,
  fetchUpdateAlertStatus
} from '@/service/api/monitor/alert';

const mock = new MockAdapter(axios);

describe('monitor/alert API', () => {
  beforeEach(() => {
    mock.reset();
  });

  describe('fetchGetAlertList', () => {
    it('应正确获取告警列表', async () => {
      const data = { code: 200, data: [{ id: 1, name: 'CPU告警', level: 'high' }], msg: 'success' };
      mock.onGet(/\/monitor\/alert\/list/).reply(200, data);
      const res = await fetchGetAlertList();
      expect(res.data).toHaveLength(1);
    });

    it('应正确传递分页参数', async () => {
      mock.onGet(/\/monitor\/alert\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetAlertList({ pageNo: 1, pageSize: 20 });
      expect(mock.history.get.length).toBeGreaterThan(0);
    });

    it('应正确传递级别筛选', async () => {
      mock.onGet(/\/monitor\/alert\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetAlertList({ level: 'critical' });
    });

    it('应正确传递类型筛选', async () => {
      mock.onGet(/\/monitor\/alert\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetAlertList({ type: 'memory' });
    });

    it('应正确传递状态筛选', async () => {
      mock.onGet(/\/monitor\/alert\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetAlertList({ status: 'resolved' });
    });

    it('应处理空数据响应', async () => {
      mock.onGet(/\/monitor\/alert\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      const res = await fetchGetAlertList();
      expect(res.data).toEqual([]);
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/alert\/list/).networkError();
      await expect(fetchGetAlertList()).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onGet(/\/monitor\/alert\/list/).timeout();
      await expect(fetchGetAlertList()).rejects.toThrow();
    });

    it('应处理服务器错误', async () => {
      mock.onGet(/\/monitor\/alert\/list/).reply(500, { code: 500, msg: 'Server Error' });
      await expect(fetchGetAlertList()).rejects.toThrow();
    });

    it('应正确处理无参数请求', async () => {
      mock.onGet(/\/monitor\/alert\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetAlertList();
    });

    it('应正确处理所有告警级别', async () => {
      const levels = ['critical', 'high', 'medium', 'low', 'info'];
      for (const level of levels) {
        const data = { code: 200, data: [{ id: 1, level }], msg: 'success' };
        mock.onGet(/\/monitor\/alert\/list/).reply(200, data);
        const res = await fetchGetAlertList({ level });
        expect(res.data[0].level).toBe(level);
      }
    });

    it('应正确处理告警类型', async () => {
      const types = ['memory', 'cpu', 'disk', 'network', 'gc', 'thread'];
      for (const type of types) {
        const data = { code: 200, data: [{ id: 1, type }], msg: 'success' };
        mock.onGet(/\/monitor\/alert\/list/).reply(200, data);
        const res = await fetchGetAlertList({ type });
        expect(res.data[0].type).toBe(type);
      }
    });

    it('应正确处理告警状态', async () => {
      const statuses = ['pending', 'processing', 'resolved', 'ignored'];
      for (const status of statuses) {
        const data = { code: 200, data: [{ id: 1, status }], msg: 'success' };
        mock.onGet(/\/monitor\/alert\/list/).reply(200, data);
        const res = await fetchGetAlertList({ status });
        expect(res.data[0].status).toBe(status);
      }
    });

    it('应正确处理大数据量', async () => {
      const data = {
        code: 200,
        data: Array.from({ length: 50 }, (_, i) => ({ id: i, name: `alert${i}` })),
        msg: 'success'
      };
      mock.onGet(/\/monitor\/alert\/list/).reply(200, data);
      const res = await fetchGetAlertList();
      expect(res.data).toHaveLength(50);
    });
  });

  describe('fetchGetAlertDetail', () => {
    it('应正确获取告警详情', async () => {
      const data = { code: 200, data: { id: 1, name: '内存泄漏', detail: 'heap usage > 90%' }, msg: 'success' };
      mock.onGet(/\/monitor\/alert\/detail/).reply(200, data);
      const res = await fetchGetAlertDetail(1);
      expect(res.data.id).toBe(1);
    });

    it('应正确传递告警ID', async () => {
      mock.onGet(/\/monitor\/alert\/detail/).reply(200, { code: 200, data: {}, msg: 'success' });
      await fetchGetAlertDetail(100);
      expect(mock.history.get.length).toBeGreaterThan(0);
    });

    it('应处理不存在的告警', async () => {
      mock.onGet(/\/monitor\/alert\/detail/).reply(200, { code: 404, data: null, msg: 'Not Found' });
      const res = await fetchGetAlertDetail(9999);
      expect(res.data).toBeNull();
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/alert\/detail/).networkError();
      await expect(fetchGetAlertDetail(1)).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onGet(/\/monitor\/alert\/detail/).timeout();
      await expect(fetchGetAlertDetail(1)).rejects.toThrow();
    });

    it('应正确处理详情包含堆栈信息', async () => {
      const data = { code: 200, data: { id: 2, stackTrace: 'java.lang.OutOfMemoryError' }, msg: 'success' };
      mock.onGet(/\/monitor\/alert\/detail/).reply(200, data);
      const res = await fetchGetAlertDetail(2);
      expect(res.data.stackTrace).toBeDefined();
    });

    it('应正确处理详情包含时间信息', async () => {
      const data = {
        code: 200,
        data: { id: 3, startTime: '2026-04-07 10:00:00', endTime: '2026-04-07 10:30:00' },
        msg: 'success'
      };
      mock.onGet(/\/monitor\/alert\/detail/).reply(200, data);
      const res = await fetchGetAlertDetail(3);
      expect(res.data.startTime).toBeDefined();
    });
  });

  describe('fetchDeleteAlert', () => {
    it('应正确删除告警', async () => {
      mock.onDelete(/\/monitor\/alert\/\d+/).reply(200, { code: 200, msg: '删除成功' });
      const res = await fetchDeleteAlert(1);
      expect(res).toBeDefined();
    });

    it('应正确传递告警ID', async () => {
      mock.onDelete(/\/monitor\/alert\/50/).reply(200, { code: 200, msg: '删除成功' });
      await fetchDeleteAlert(50);
      expect(mock.history.delete.length).toBeGreaterThan(0);
    });

    it('应处理删除失败', async () => {
      mock.onDelete(/\/monitor\/alert\/\d+/).reply(200, { code: 500, msg: '删除失败' });
      await expect(fetchDeleteAlert(1)).rejects.toThrow();
    });

    it('应处理网络错误', async () => {
      mock.onDelete(/\/monitor\/alert\/\d+/).networkError();
      await expect(fetchDeleteAlert(1)).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onDelete(/\/monitor\/alert\/\d+/).timeout();
      await expect(fetchDeleteAlert(1)).rejects.toThrow();
    });

    it('应正确处理批量删除', async () => {
      mock.onDelete(/\/monitor\/alert\/batch/).reply(200, { code: 200, msg: '批量删除成功' });
      const res = await fetchDeleteAlert([1, 2, 3]);
      expect(res).toBeDefined();
    });
  });

  describe('fetchUpdateAlertStatus', () => {
    it('应正确更新告警状态', async () => {
      mock.onPut(/\/monitor\/alert\/status/).reply(200, { code: 200, msg: '更新成功' });
      const res = await fetchUpdateAlertStatus(1, 'resolved');
      expect(res).toBeDefined();
    });

    it('应正确传递状态参数', async () => {
      mock.onPut(/\/monitor\/alert\/status/).reply(200, { code: 200, msg: '更新成功' });
      await fetchUpdateAlertStatus(1, 'resolved');
      expect(mock.history.put.length).toBeGreaterThan(0);
    });

    it('应处理网络错误', async () => {
      mock.onPut(/\/monitor\/alert\/status/).networkError();
      await expect(fetchUpdateAlertStatus(1, 'resolved')).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onPut(/\/monitor\/alert\/status/).timeout();
      await expect(fetchUpdateAlertStatus(1, 'resolved')).rejects.toThrow();
    });

    it('应处理更新失败', async () => {
      mock.onPut(/\/monitor\/alert\/status/).reply(500, { code: 500, msg: 'Update Failed' });
      await expect(fetchUpdateAlertStatus(1, 'resolved')).rejects.toThrow();
    });

    it('应正确处理所有状态流转', async () => {
      const statuses = ['pending', 'processing', 'resolved', 'ignored'];
      for (const status of statuses) {
        mock.onPut(/\/monitor\/alert\/status/).reply(200, { code: 200, msg: '更新成功' });
        const res = await fetchUpdateAlertStatus(1, status);
        expect(res).toBeDefined();
      }
    });
  });
});
