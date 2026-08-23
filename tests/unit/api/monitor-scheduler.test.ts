/**
 * 定时任务调度 API 测试
 * @description 测试 modules/monitor/scheduler.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchSchedulerTaskList,
  fetchSchedulerTaskDetail,
  fetchAddSchedulerTask,
  fetchUpdateSchedulerTask,
  fetchDeleteSchedulerTask,
  fetchExecuteSchedulerTask,
  fetchPauseSchedulerTask,
  fetchResumeSchedulerTask,
  fetchTaskExecLogList,
  fetchCleanTaskExecLog,
  fetchValidateCronExpression,
  fetchTaskStatistics,
} from '@/service/api/monitor/scheduler';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchSchedulerTaskList - 获取定时任务列表', () => {
  it('should return task list with pagination', async () => {
    const mockData = {
      rows: [
        { taskId: '1', taskName: '数据备份', taskType: 'HTTP', status: 'NORMAL', cronExpression: '0 0 2 * * ?' },
        { taskId: '2', taskName: '报表生成', taskType: 'SCRIPT', status: 'PAUSED', cronExpression: '0 0 8 * * ?' }
      ],
      total: 10,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/monitor/scheduler/task/page`).reply(200, mockData);

    const result = await fetchSchedulerTaskList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(10);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/task/page`).reply(200, { rows: [], total: 0 });

    await fetchSchedulerTaskList({ taskName: '备份', taskType: 'HTTP', status: 'NORMAL' });
    expect(mock.history.get[0].params.taskName).toBe('备份');
    expect(mock.history.get[0].params.taskType).toBe('HTTP');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/task/page`).reply(200, { rows: [], total: 0 });

    const result = await fetchSchedulerTaskList();
    expect(result.data.rows).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/task/page`).reply(500, 'Server error');

    await expect(fetchSchedulerTaskList({ pageNum: 1 })).rejects.toThrow();
  });
});

describe('fetchSchedulerTaskDetail - 获取任务详情', () => {
  it('should return task detail', async () => {
    const mockData = {
      taskId: 'task-1',
      taskName: '数据同步',
      taskType: 'HTTP',
      status: 'NORMAL',
      cronExpression: '0/30 * * * * ?',
      execTarget: 'https://api.example.com/sync',
      httpMethod: 'POST',
      timeout: 30000,
      retryCount: 3
    };
    mock.onGet(`${BASE_URL}/monitor/scheduler/task/task-1`).reply(200, mockData);

    const result = await fetchSchedulerTaskDetail('task-1');
    expect(result.data.taskName).toBe('数据同步');
    expect(result.data.cronExpression).toBe('0/30 * * * * ?');
  });

  it('should pass taskId in URL', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/task/my-task-id`).reply(200, {});

    await fetchSchedulerTaskDetail('my-task-id');
    expect(mock.history.get[0].url).toContain('my-task-id');
  });

  it('should handle not found error', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/task/nonexist`).reply(404, 'Task not found');

    await expect(fetchSchedulerTaskDetail('nonexist')).rejects.toThrow();
  });
});

describe('fetchAddSchedulerTask - 新增定时任务', () => {
  it('should create task successfully', async () => {
    mock.onPost(`${BASE_URL}/monitor/scheduler/task`).reply(200, 'new-task-id');

    const data = {
      taskName: '新任务',
      taskType: 'HTTP',
      cronExpression: '0 0 12 * * ?',
      execTarget: 'https://api.example.com/job'
    };
    const result = await fetchAddSchedulerTask(data);
    expect(result.data).toBe('new-task-id');
  });

  it('should send POST request with data', async () => {
    mock.onPost(`${BASE_URL}/monitor/scheduler/task`).reply(200, 'created');

    const data = { taskName: '测试任务', description: '测试描述' };
    await fetchAddSchedulerTask(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should handle validation error', async () => {
    mock.onPost(`${BASE_URL}/monitor/scheduler/task`).reply(400, 'Invalid cron expression');

    await expect(fetchAddSchedulerTask({ taskName: '' })).rejects.toThrow();
  });
});

describe('fetchUpdateSchedulerTask - 更新定时任务', () => {
  it('should update task successfully', async () => {
    mock.onPut(`${BASE_URL}/monitor/scheduler/task`).reply(200);

    const data = { taskId: 'task-1', taskName: '已更新任务', cronExpression: '0 0 6 * * ?' };
    await expect(fetchUpdateSchedulerTask(data)).resolves.toBeDefined();
  });

  it('should send PUT request with data', async () => {
    mock.onPut(`${BASE_URL}/monitor/scheduler/task`).reply(200);

    const data = { taskId: 'task-1', status: 'PAUSED' };
    await fetchUpdateSchedulerTask(data);
    expect(mock.history.put[0].data).toBeDefined();
  });

  it('should handle update error', async () => {
    mock.onPut(`${BASE_URL}/monitor/scheduler/task`).reply(400, 'Update failed');

    await expect(fetchUpdateSchedulerTask({ taskId: 'invalid' })).rejects.toThrow();
  });
});

describe('fetchDeleteSchedulerTask - 删除定时任务', () => {
  it('should delete task successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/scheduler/task/task-123`).reply(200);

    await expect(fetchDeleteSchedulerTask('task-123')).resolves.toBeDefined();
  });

  it('should pass taskId in URL', async () => {
    mock.onDelete(`${BASE_URL}/monitor/scheduler/task/my-task`).reply(200);

    await fetchDeleteSchedulerTask('my-task');
    expect(mock.history.delete[0].url).toContain('my-task');
  });

  it('should use DELETE method', async () => {
    mock.onDelete(`${BASE_URL}/monitor/scheduler/task/task-1`).reply(200);

    await fetchDeleteSchedulerTask('task-1');
    expect(mock.history.delete).toHaveLength(1);
  });
});

describe('fetchExecuteSchedulerTask - 立即执行任务', () => {
  it('should execute task successfully', async () => {
    mock.onPost(`${BASE_URL}/monitor/scheduler/task/task-456/execute`).reply(200);

    await expect(fetchExecuteSchedulerTask('task-456')).resolves.toBeDefined();
  });

  it('should pass taskId in execute path', async () => {
    mock.onPost(`${BASE_URL}/monitor/scheduler/task/my-task/execute`).reply(200);

    await fetchExecuteSchedulerTask('my-task');
    expect(mock.history.post[0].url).toContain('execute');
  });

  it('should use POST method', async () => {
    mock.onPost(`${BASE_URL}/monitor/scheduler/task/task-1/execute`).reply(200);

    await fetchExecuteSchedulerTask('task-1');
    expect(mock.history.post).toHaveLength(1);
  });
});

describe('fetchPauseSchedulerTask - 暂停定时任务', () => {
  it('should pause task successfully', async () => {
    mock.onPut(`${BASE_URL}/monitor/scheduler/task/task-789/pause`).reply(200);

    await expect(fetchPauseSchedulerTask('task-789')).resolves.toBeDefined();
  });

  it('should pass taskId in pause path', async () => {
    mock.onPut(`${BASE_URL}/monitor/scheduler/task/paused-task/pause`).reply(200);

    await fetchPauseSchedulerTask('paused-task');
    expect(mock.history.put[0].url).toContain('pause');
  });
});

describe('fetchResumeSchedulerTask - 恢复定时任务', () => {
  it('should resume task successfully', async () => {
    mock.onPut(`${BASE_URL}/monitor/scheduler/task/task-101/resume`).reply(200);

    await expect(fetchResumeSchedulerTask('task-101')).resolves.toBeDefined();
  });

  it('should pass taskId in resume path', async () => {
    mock.onPut(`${BASE_URL}/monitor/scheduler/task/resumed-task/resume`).reply(200);

    await fetchResumeSchedulerTask('resumed-task');
    expect(mock.history.put[0].url).toContain('resume');
  });
});

describe('fetchTaskExecLogList - 获取任务执行日志列表', () => {
  it('should return exec log list with pagination', async () => {
    const mockData = {
      rows: [
        { logId: 'log-1', taskId: 'task-1', taskName: '数据备份', execStatus: 'SUCCESS', execDuration: 5000 },
        { logId: 'log-2', taskId: 'task-1', taskName: '数据备份', execStatus: 'FAIL', execDuration: 3000 }
      ],
      total: 50,
      pageNum: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/monitor/scheduler/log/page`).reply(200, mockData);

    const result = await fetchTaskExecLogList({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(50);
  });

  it('should filter by taskId and execStatus', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/log/page`).reply(200, { rows: [], total: 0 });

    await fetchTaskExecLogList({ taskId: 'task-1', execStatus: 'FAIL' });
    expect(mock.history.get[0].params.taskId).toBe('task-1');
    expect(mock.history.get[0].params.execStatus).toBe('FAIL');
  });

  it('should filter by date range', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/log/page`).reply(200, { rows: [], total: 0 });

    await fetchTaskExecLogList({ startDate: '2024-01-01', endDate: '2024-01-31' });
    expect(mock.history.get[0].params.startDate).toBe('2024-01-01');
  });
});

describe('fetchCleanTaskExecLog - 清空执行日志', () => {
  it('should clean all logs successfully', async () => {
    mock.onDelete(`${BASE_URL}/monitor/scheduler/log/clean`).reply(200);

    await expect(fetchCleanTaskExecLog()).resolves.toBeDefined();
  });

  it('should clean logs for specific task', async () => {
    mock.onDelete(`${BASE_URL}/monitor/scheduler/log/clean`).reply(200, { params: { taskId: 'task-1' } });

    await fetchCleanTaskExecLog('task-1');
    expect(mock.history.delete[0].params.taskId).toBe('task-1');
  });
});

describe('fetchValidateCronExpression - 校验Cron表达式', () => {
  it('should validate cron expression', async () => {
    const mockData = { valid: true, nextExecTime: '2024-01-02 00:00:00' };
    mock.onGet(`${BASE_URL}/monitor/scheduler/cron/validate`).reply(200, mockData);

    const result = await fetchValidateCronExpression('0 0 0 * * ?');
    expect(result.data.valid).toBe(true);
    expect(result.data.nextExecTime).toBeDefined();
  });

  it('should pass cron parameter', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/cron/validate`).reply(200, { valid: false });

    await fetchValidateCronExpression('invalid-cron');
    expect(mock.history.get[0].params.cron).toBe('invalid-cron');
  });
});

describe('fetchTaskStatistics - 获取任务统计', () => {
  it('should return task statistics', async () => {
    const mockData = {
      totalTasks: 100,
      runningTasks: 50,
      pausedTasks: 20,
      todayExecCount: 150,
      todaySuccessCount: 145,
      todayFailCount: 5,
      successRate: 0.967
    };
    mock.onGet(`${BASE_URL}/monitor/scheduler/statistics`).reply(200, mockData);

    const result = await fetchTaskStatistics();
    expect(result.data.totalTasks).toBe(100);
    expect(result.data.runningTasks).toBe(50);
    expect(result.data.successRate).toBe(0.967);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/monitor/scheduler/statistics`).reply(500, 'Server error');

    await expect(fetchTaskStatistics()).rejects.toThrow();
  });
});
