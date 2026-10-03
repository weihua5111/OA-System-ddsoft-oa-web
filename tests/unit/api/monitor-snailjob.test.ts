/**
 * SnailJob分布式任务调度 API 测试
 * @description 测试 modules/monitor/snailjob.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchAddSnailJob,
  fetchChangeSnailJobStatus,
  fetchDeleteSnailJob,
  fetchExportSnailJob,
  fetchPauseSnailJob,
  fetchResumeSnailJob,
  fetchRunSnailJob,
  fetchSnailJobDetail,
  fetchSnailJobList,
  fetchSnailJobLogList,
  fetchUpdateSnailJob
} from '@/service/api/monitor/snailjob';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchSnailJobList - 获取SnailJob任务列表', () => {
  it('should return job list with pagination', async () => {
    const mockData = {
      rows: [
        {
          jobId: 1,
          jobName: '数据同步',
          jobGroup: 'default',
          executorHandler: 'syncHandler',
          status: '1',
          taskType: '1'
        },
        {
          jobId: 2,
          jobName: '消息推送',
          jobGroup: 'notification',
          executorHandler: 'pushHandler',
          status: '0',
          taskType: '2'
        }
      ],
      total: 20,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/snailjob/task/list`).reply(200, mockData);

    const result = await fetchSnailJobList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(20);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/snailjob/task/list`).reply(200, { rows: [], total: 0 });

    await fetchSnailJobList({ jobName: '同步', jobGroup: 'default', status: '1' });
    expect(mock.history.get[0].params.jobName).toBe('同步');
    expect(mock.history.get[0].params.status).toBe('1');
  });

  it('should filter by executorType and taskType', async () => {
    mock.onGet(`${BASE_URL}/snailjob/task/list`).reply(200, { rows: [], total: 0 });

    await fetchSnailJobList({ executorType: '1', taskType: '3' });
    expect(mock.history.get[0].params.executorType).toBe('1');
    expect(mock.history.get[0].params.taskType).toBe('3');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/snailjob/task/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchSnailJobList();
    expect(result.data.rows).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/snailjob/task/list`).reply(500, 'Server error');

    await expect(fetchSnailJobList({ pageNum: 1 })).rejects.toThrow();
  });
});

describe('fetchSnailJobDetail - 获取任务详情', () => {
  it('should return job detail', async () => {
    const mockData = {
      jobId: 1,
      jobName: '订单处理',
      jobGroup: 'order',
      executorHandler: 'orderHandler',
      executorType: '1',
      taskType: '1',
      status: '1',
      cronExpression: '0/30 * * * * ?',
      retryCount: 3,
      timeout: 60,
      executorParam: '{"orderType":"vip"}'
    };
    mock.onGet(`${BASE_URL}/snailjob/task/1`).reply(200, mockData);

    const result = await fetchSnailJobDetail(1);
    expect(result.data.jobName).toBe('订单处理');
    expect(result.data.cronExpression).toBe('0/30 * * * * ?');
  });

  it('should pass jobId in URL', async () => {
    mock.onGet(`${BASE_URL}/snailjob/task/123`).reply(200, {});

    await fetchSnailJobDetail(123);
    expect(mock.history.get[0].url).toContain('123');
  });

  it('should handle not found error', async () => {
    mock.onGet(`${BASE_URL}/snailjob/task/999`).reply(404, 'Job not found');

    await expect(fetchSnailJobDetail(999)).rejects.toThrow();
  });
});

describe('fetchAddSnailJob - 新增SnailJob任务', () => {
  it('should create job successfully', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task`).reply(200);

    const data = {
      jobName: '新任务',
      jobGroup: 'default',
      executorHandler: 'testHandler',
      executorType: '1',
      taskType: '1',
      status: '0'
    };
    await expect(fetchAddSnailJob(data)).resolves.toBeDefined();
  });

  it('should send POST request with data', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task`).reply(200);

    const data = {
      jobName: '广播任务',
      executorHandler: 'broadcastHandler',
      executorType: '2',
      taskType: '2',
      shardingParam: '0,1,2,3'
    };
    await fetchAddSnailJob(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should handle validation error', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task`).reply(400, 'Handler is required');

    await expect(fetchAddSnailJob({ jobName: 'test' })).rejects.toThrow();
  });
});

describe('fetchUpdateSnailJob - 更新SnailJob任务', () => {
  it('should update job successfully', async () => {
    mock.onPut(`${BASE_URL}/snailjob/task/1`).reply(200);

    const data = { jobName: '已更新任务', status: '2' };
    await expect(fetchUpdateSnailJob(1, data)).resolves.toBeDefined();
  });

  it('should pass jobId in URL', async () => {
    mock.onPut(`${BASE_URL}/snailjob/task/456`).reply(200);

    await fetchUpdateSnailJob(456, { jobName: '修改任务' });
    expect(mock.history.put[0].url).toContain('456');
  });

  it('should send PUT request with data', async () => {
    mock.onPut(`${BASE_URL}/snailjob/task/1`).reply(200);

    const data = { cronExpression: '0 0 12 * * ?', timeout: 120 };
    await fetchUpdateSnailJob(1, data);
    expect(mock.history.put[0].data).toBeDefined();
  });

  it('should handle update error', async () => {
    mock.onPut(`${BASE_URL}/snailjob/task/999`).reply(404, 'Job not found');

    await expect(fetchUpdateSnailJob(999, {})).rejects.toThrow();
  });
});

describe('fetchDeleteSnailJob - 删除SnailJob任务', () => {
  it('should delete single job successfully', async () => {
    mock.onDelete(`${BASE_URL}/snailjob/task/1`).reply(200);

    await expect(fetchDeleteSnailJob([1])).resolves.toBeDefined();
  });

  it('should delete multiple jobs with comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/snailjob/task/1,2,3`).reply(200);

    await fetchDeleteSnailJob([1, 2, 3]);
    expect(mock.history.delete[0].url).toContain('1,2,3');
  });

  it('should use DELETE method', async () => {
    mock.onDelete(`${BASE_URL}/snailjob/task/1,2`).reply(200);

    await fetchDeleteSnailJob([1, 2]);
    expect(mock.history.delete).toHaveLength(1);
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/snailjob/task/999`).reply(400, 'Cannot delete running job');

    await expect(fetchDeleteSnailJob([999])).rejects.toThrow();
  });
});

describe('fetchRunSnailJob - 手动执行任务', () => {
  it('should run job successfully', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/100/run`).reply(200);

    await expect(fetchRunSnailJob(100)).resolves.toBeDefined();
  });

  it('should pass jobId in run path', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/200/run`).reply(200);

    await fetchRunSnailJob(200);
    expect(mock.history.post[0].url).toContain('run');
  });

  it('should use POST method', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/1/run`).reply(200);

    await fetchRunSnailJob(1);
    expect(mock.history.post).toHaveLength(1);
  });
});

describe('fetchPauseSnailJob - 暂停任务', () => {
  it('should pause job successfully', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/50/pause`).reply(200);

    await expect(fetchPauseSnailJob(50)).resolves.toBeDefined();
  });

  it('should pass jobId in pause path', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/60/pause`).reply(200);

    await fetchPauseSnailJob(60);
    expect(mock.history.post[0].url).toContain('pause');
  });

  it('should handle pause error', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/999/pause`).reply(400, 'Job is not running');

    await expect(fetchPauseSnailJob(999)).rejects.toThrow();
  });
});

describe('fetchResumeSnailJob - 恢复任务', () => {
  it('should resume job successfully', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/70/resume`).reply(200);

    await expect(fetchResumeSnailJob(70)).resolves.toBeDefined();
  });

  it('should pass jobId in resume path', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/80/resume`).reply(200);

    await fetchResumeSnailJob(80);
    expect(mock.history.post[0].url).toContain('resume');
  });
});

describe('fetchChangeSnailJobStatus - 修改任务状态', () => {
  it('should change job status to stopped', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/10/changeStatus`).reply(200, { params: { status: '0' } });

    await fetchChangeSnailJobStatus(10, '0');
    expect(mock.history.post[0].params.status).toBe('0');
  });

  it('should change job status to running', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/20/changeStatus`).reply(200, { params: { status: '1' } });

    await fetchChangeSnailJobStatus(20, '1');
    expect(mock.history.post[0].params.status).toBe('1');
  });

  it('should change job status to paused', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/30/changeStatus`).reply(200, { params: { status: '2' } });

    await fetchChangeSnailJobStatus(30, '2');
    expect(mock.history.post[0].params.status).toBe('2');
  });

  it('should pass jobId and status parameters', async () => {
    mock.onPost(`${BASE_URL}/snailjob/task/40/changeStatus`).reply(200);

    await fetchChangeSnailJobStatus(40, '1');
    expect(mock.history.post[0].url).toContain('40');
    expect(mock.history.post[0].params.status).toBe('1');
  });
});

describe('fetchSnailJobLogList - 获取任务执行日志列表', () => {
  it('should return log list with pagination', async () => {
    const mockData = {
      rows: [
        {
          logId: 1,
          jobId: 1,
          jobName: '数据同步',
          executeStatus: '0',
          executeDuration: 5000,
          executeTime: '2024-01-01 10:00:00'
        },
        {
          logId: 2,
          jobId: 1,
          jobName: '数据同步',
          executeStatus: '1',
          executeDuration: 3000,
          failReason: 'Network timeout'
        }
      ],
      total: 100,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/snailjob/log/list`).reply(200, mockData);

    const result = await fetchSnailJobLogList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(100);
  });

  it('should filter by jobId', async () => {
    mock.onGet(`${BASE_URL}/snailjob/log/list`).reply(200, { rows: [], total: 0 });

    await fetchSnailJobLogList({ jobId: 1 });
    expect(mock.history.get[0].params.jobId).toBe(1);
  });

  it('should filter by executeStatus', async () => {
    mock.onGet(`${BASE_URL}/snailjob/log/list`).reply(200, { rows: [], total: 0 });

    await fetchSnailJobLogList({ executeStatus: '0' });
    expect(mock.history.get[0].params.executeStatus).toBe('0');
  });

  it('should filter by date range', async () => {
    mock.onGet(`${BASE_URL}/snailjob/log/list`).reply(200, { rows: [], total: 0 });

    await fetchSnailJobLogList({ startDate: '2024-01-01', endDate: '2024-01-31' });
    expect(mock.history.get[0].params.startDate).toBe('2024-01-01');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/snailjob/log/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchSnailJobLogList();
    expect(result.data.rows).toHaveLength(0);
  });
});

describe('fetchExportSnailJob - 导出任务', () => {
  it('should export job list as blob', async () => {
    const blobData = new Blob(['exported data'], { type: 'application/vnd.ms-excel' });
    mock.onPost(`${BASE_URL}/snailjob/task/export`).reply(200, blobData);

    const result = await fetchExportSnailJob({ jobGroup: 'default' });
    expect(result).toBeDefined();
  });

  it('should pass export parameters', async () => {
    const blobData = new Blob([''], { type: 'application/vnd.ms-excel' });
    mock.onPost(`${BASE_URL}/snailjob/task/export`).reply(200, blobData);

    await fetchExportSnailJob({ status: '1', executorType: '1' });
    expect(mock.history.post[0].params.status).toBe('1');
  });
});
