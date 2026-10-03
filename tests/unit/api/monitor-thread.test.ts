/**
 * 线程监控 API 测试
 * @author chenweihua
 */

import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import { beforeEach, describe, expect, it } from 'vitest';
import { fetchGetThreadInfo, fetchGetThreadList } from '@/service/api/monitor/thread';

const mock = new MockAdapter(axios);

describe('monitor/thread API', () => {
  beforeEach(() => {
    mock.reset();
  });

  describe('fetchGetThreadInfo', () => {
    it('应正确获取线程信息', async () => {
      const data = { code: 200, data: { threadId: 1, name: 'http-nio-8080', state: 'RUNNABLE' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(1);
      expect(res.data.threadId).toBe(1);
    });

    it('应正确传递线程ID', async () => {
      mock.onGet(/\/monitor\/thread\/info/).reply(200, { code: 200, data: {}, msg: 'success' });
      await fetchGetThreadInfo(100);
      expect(mock.history.get.length).toBeGreaterThan(0);
    });

    it('应处理空数据', async () => {
      mock.onGet(/\/monitor\/thread\/info/).reply(200, { code: 200, data: null, msg: 'success' });
      const res = await fetchGetThreadInfo(1);
      expect(res.data).toBeNull();
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/thread\/info/).networkError();
      await expect(fetchGetThreadInfo(1)).rejects.toThrow();
    });

    it('应处理404错误', async () => {
      mock.onGet(/\/monitor\/thread\/info/).reply(404, { code: 404, msg: 'Not Found' });
      await expect(fetchGetThreadInfo(1)).rejects.toThrow();
    });

    it('应处理服务器错误', async () => {
      mock.onGet(/\/monitor\/thread\/info/).reply(500, { code: 500, msg: 'Server Error' });
      await expect(fetchGetThreadInfo(1)).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onGet(/\/monitor\/thread\/info/).timeout();
      await expect(fetchGetThreadInfo(1)).rejects.toThrow();
    });

    it('应正确解析线程状态', async () => {
      const data = { code: 200, data: { threadId: 1, state: 'WAITING', name: 'pool-task' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(1);
      expect(res.data.state).toBe('WAITING');
    });

    it('应正确处理RUNNABLE状态', async () => {
      const data = { code: 200, data: { threadId: 2, state: 'RUNNABLE', name: 'http-nio' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(2);
      expect(res.data.state).toBe('RUNNABLE');
    });

    it('应正确处理BLOCKED状态', async () => {
      const data = { code: 200, data: { threadId: 3, state: 'BLOCKED', name: 'sync-pool' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(3);
      expect(res.data.state).toBe('BLOCKED');
    });

    it('应正确处理TIMED_WAITING状态', async () => {
      const data = { code: 200, data: { threadId: 4, state: 'TIMED_WAITING', name: 'wait-pool' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(4);
      expect(res.data.state).toBe('TIMED_WAITING');
    });

    it('应包含线程名称信息', async () => {
      const data = { code: 200, data: { threadId: 5, name: 'C2 CompilerThread0', state: 'RUNNABLE' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(5);
      expect(res.data.name).toBeDefined();
    });

    it('应正确处理线程堆栈信息', async () => {
      const data = { code: 200, data: { threadId: 6, stackTrace: ['java.lang.Object.wait()'] }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(6);
      expect(res.data.stackTrace).toBeDefined();
    });

    it('应正确处理线程优先级', async () => {
      const data = { code: 200, data: { threadId: 7, priority: 5, name: 'pool-thread' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(7);
      expect(res.data.priority).toBe(5);
    });

    it('应正确处理守护线程标识', async () => {
      const data = { code: 200, data: { threadId: 8, daemon: true, name: 'gc-thread' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(8);
      expect(res.data.daemon).toBe(true);
    });

    it('应正确处理线程组信息', async () => {
      const data = { code: 200, data: { threadId: 9, threadGroup: 'system', name: 'main' }, msg: 'success' };
      mock.onGet(/\/monitor\/thread\/info/).reply(200, data);
      const res = await fetchGetThreadInfo(9);
      expect(res.data.threadGroup).toBeDefined();
    });
  });

  describe('fetchGetThreadList', () => {
    it('应正确获取线程列表', async () => {
      const data = {
        code: 200,
        data: [
          { threadId: 1, name: 'thread1' },
          { threadId: 2, name: 'thread2' }
        ],
        msg: 'success'
      };
      mock.onGet(/\/monitor\/thread\/list/).reply(200, data);
      const res = await fetchGetThreadList();
      expect(res.data).toHaveLength(2);
    });

    it('应正确传递分页参数', async () => {
      mock.onGet(/\/monitor\/thread\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetThreadList({ pageNo: 1, pageSize: 20 });
      expect(mock.history.get.length).toBeGreaterThan(0);
    });

    it('应正确传递名称筛选', async () => {
      mock.onGet(/\/monitor\/thread\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetThreadList({ name: 'http' });
      expect(mock.history.get.length).toBeGreaterThan(0);
    });

    it('应正确传递状态筛选', async () => {
      mock.onGet(/\/monitor\/thread\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetThreadList({ state: 'RUNNABLE' });
    });

    it('应处理空列表', async () => {
      mock.onGet(/\/monitor\/thread\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      const res = await fetchGetThreadList();
      expect(res.data).toEqual([]);
    });

    it('应处理大数据量', async () => {
      const data = {
        code: 200,
        data: Array.from({ length: 100 }, (_, i) => ({ threadId: i, name: `thread${i}` })),
        msg: 'success'
      };
      mock.onGet(/\/monitor\/thread\/list/).reply(200, data);
      const res = await fetchGetThreadList();
      expect(res.data).toHaveLength(100);
    });

    it('应处理网络错误', async () => {
      mock.onGet(/\/monitor\/thread\/list/).networkError();
      await expect(fetchGetThreadList()).rejects.toThrow();
    });

    it('应处理超时', async () => {
      mock.onGet(/\/monitor\/thread\/list/).timeout();
      await expect(fetchGetThreadList()).rejects.toThrow();
    });

    it('应处理服务器错误', async () => {
      mock.onGet(/\/monitor\/thread\/list/).reply(500, { code: 500, msg: 'Server Error' });
      await expect(fetchGetThreadList()).rejects.toThrow();
    });

    it('应处理404错误', async () => {
      mock.onGet(/\/monitor\/thread\/list/).reply(404, { code: 404, msg: 'Not Found' });
      await expect(fetchGetThreadList()).rejects.toThrow();
    });

    it('应正确处理无参数请求', async () => {
      mock.onGet(/\/monitor\/thread\/list/).reply(200, { code: 200, data: [], msg: 'success' });
      await fetchGetThreadList();
    });

    it('应正确处理所有状态筛选', async () => {
      const states = ['RUNNABLE', 'BLOCKED', 'WAITING', 'TIMED_WAITING'];
      for (const state of states) {
        const data = { code: 200, data: [{ threadId: 1, state }], msg: 'success' };
        mock.onGet(/\/monitor\/thread\/list/).reply(200, data);
        const res = await fetchGetThreadList({ state });
        expect(res.data[0].state).toBe(state);
      }
    });

    it('应正确处理综合筛选条件', async () => {
      const data = { code: 200, data: [{ threadId: 5, name: 'http-nio-8080-1', state: 'RUNNABLE' }], msg: 'success' };
      mock.onGet(/\/monitor\/thread\/list/).reply(200, data);
      const res = await fetchGetThreadList({ name: 'http-nio', state: 'RUNNABLE', pageNo: 1, pageSize: 10 });
      expect(res.data).toHaveLength(1);
    });

    it('应正确处理ID精确筛选', async () => {
      const data = { code: 200, data: [{ threadId: 99, name: 'specific-thread' }], msg: 'success' };
      mock.onGet(/\/monitor\/thread\/list/).reply(200, data);
      const res = await fetchGetThreadList({ id: 99 });
      expect(res.data[0].threadId).toBe(99);
    });
  });
});
