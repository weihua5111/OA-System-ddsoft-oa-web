/**
 * SnailJob类型测试
 * @description 测试 snailjob-types.ts 中的类型定义和常量
 */
import { describe, it, expect } from 'vitest';
import type {
  SnailJob,
  SnailJobQuery,
  SnailJobLog,
  SnailJobLogQuery,
  SnailJobStatus,
  ExecutorType,
  TaskType,
  ExecuteStatus,
} from '@/service/api/monitor/snailjob-types';

describe('SnailJob 类型定义', () => {
  it('应该包含任务必要属性', () => {
    const job: SnailJob = {
      jobId: 1,
      jobName: '测试任务',
      jobGroup: 'default',
      description: '这是一个测试任务',
    };
    expect(job.jobId).toBe(1);
    expect(job.jobName).toBe('测试任务');
  });

  it('应该支持所有可选属性', () => {
    const job: SnailJob = {
      jobId: 1,
      jobName: '完整任务',
      jobGroup: 'group-1',
      description: '完整描述',
      executorHandler: 'com.example.TaskHandler',
      executorParam: '{"key":"value"}',
      executorType: '1',
      taskType: '1',
      status: '1',
      cronExpression: '0 0 * * * ?',
      retryCount: 3,
      timeout: 300,
      shardingParam: '0/2',
      machineList: '192.168.1.100,192.168.1.101',
      maxThreadNum: 10,
      clientId: 'client-001',
      nextFireTime: '2024-01-01 00:00:00',
      lastFireTime: '2023-12-01 00:00:00',
      lastExecuteStatus: '0',
      createBy: 'admin',
      createTime: '2023-12-01 10:00:00',
      updateBy: 'admin',
      updateTime: '2023-12-01 10:00:00',
      remark: '备注信息',
    };
    expect(job.executorHandler).toBe('com.example.TaskHandler');
    expect(job.cronExpression).toBe('0 0 * * * ?');
    expect(job.retryCount).toBe(3);
  });
});

describe('SnailJobQuery 类型定义', () => {
  it('应该支持查询参数', () => {
    const query: SnailJobQuery = {
      pageNum: 1,
      pageSize: 10,
      jobName: '搜索任务',
      jobGroup: 'group-1',
      status: '1',
      executorType: '1',
      taskType: '1',
      startDate: '2024-01-01',
      endDate: '2024-12-31',
    };
    expect(query.jobName).toBe('搜索任务');
    expect(query.pageNum).toBe(1);
  });

  it('应该支持空查询', () => {
    const query: SnailJobQuery = {};
    expect(query.jobName).toBeUndefined();
  });
});

describe('SnailJobLog 类型定义', () => {
  it('应该包含日志必要属性', () => {
    const log: SnailJobLog = {
      logId: 1,
      jobId: 1,
      jobName: '任务日志',
      jobGroup: 'default',
      executorHandler: 'handler',
      executorType: '1',
      taskType: '1',
      executorParam: '{}',
      executeTime: '2024-01-01 10:00:00',
      executeStatus: '0',
      executeDuration: 1000,
      failReason: '执行失败原因',
      retryCount: 0,
      machineAddress: '192.168.1.100',
      createTime: '2024-01-01 10:00:00',
      remark: '日志备注',
    };
    expect(log.logId).toBe(1);
    expect(log.executeStatus).toBe('0');
    expect(log.executeDuration).toBe(1000);
  });
});

describe('SnailJobLogQuery 类型定义', () => {
  it('应该支持日志查询参数', () => {
    const query: SnailJobLogQuery = {
      pageNum: 1,
      pageSize: 20,
      jobId: 1,
      executeStatus: '1',
      startDate: '2024-01-01',
      endDate: '2024-01-31',
    };
    expect(query.jobId).toBe(1);
    expect(query.executeStatus).toBe('1');
  });
});

describe('SnailJobStatus 类型定义', () => {
  it('应该包含所有任务状态', () => {
    const statuses: SnailJobStatus[] = ['0', '1', '2'];
    expect(statuses).toContain('0');
    expect(statuses).toContain('1');
    expect(statuses).toContain('2');
  });

  it('应该验证状态值', () => {
    const status: SnailJobStatus = '0';
    expect(['0', '1', '2']).toContain(status);
  });
});

describe('ExecutorType 类型定义', () => {
  it('应该包含所有执行器类型', () => {
    const types: ExecutorType[] = ['1', '2', '3', '4'];
    expect(types).toContain('1');
    expect(types).toContain('2');
    expect(types).toContain('3');
    expect(types).toContain('4');
  });

  it('应该验证执行器类型', () => {
    const type: ExecutorType = '1';
    expect(['1', '2', '3', '4']).toContain(type);
  });
});

describe('TaskType 类型定义', () => {
  it('应该包含所有任务类型', () => {
    const types: TaskType[] = ['1', '2', '3', '4', '5', '6'];
    expect(types).toHaveLength(6);
  });

  it('应该验证任务类型', () => {
    const type: TaskType = '5';
    expect(['1', '2', '3', '4', '5', '6']).toContain(type);
  });
});

describe('ExecuteStatus 类型定义', () => {
  it('应该包含所有执行状态', () => {
    const statuses: ExecuteStatus[] = ['0', '1', '2'];
    expect(statuses).toContain('0');
    expect(statuses).toContain('1');
    expect(statuses).toContain('2');
  });

  it('应该验证执行状态', () => {
    const status: ExecuteStatus = '0';
    expect(['0', '1', '2']).toContain(status);
  });
});
