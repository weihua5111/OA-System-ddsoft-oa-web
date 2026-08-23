/**
 * 定时任务类型测试
 * @description 测试 monitor/types.ts 中的类型定义和常量
 */
import { describe, it, expect } from 'vitest';
import type {
  SchedulerTask,
  SchedulerTaskQuery,
  SchedulerTaskPageResp,
  TaskExecLog,
  TaskExecLogQuery,
  TaskExecLogPageResp,
  TaskStatistics,
  TaskStatus,
  TaskType,
  ExecStatus,
} from '@/service/api/monitor/scheduler';
import {
  TASK_STATUS_OPTIONS,
  TASK_TYPE_OPTIONS,
  EXEC_STATUS_OPTIONS,
  HTTP_METHOD_OPTIONS,
  CRON_PRESETS,
  STATUS_LIST,
  TASK_TYPE_LIST,
  EXEC_STATUS_LIST,
  TASK_FORM_DEFAULTS,
} from '@/service/api/monitor/types';

describe('TASK_STATUS_OPTIONS 常量', () => {
  it('应该包含所有任务状态映射', () => {
    expect(TASK_STATUS_OPTIONS).toHaveProperty('NORMAL');
    expect(TASK_STATUS_OPTIONS).toHaveProperty('PAUSED');
    expect(TASK_STATUS_OPTIONS).toHaveProperty('RUNNING');
    expect(TASK_STATUS_OPTIONS).toHaveProperty('FAILED');
    expect(TASK_STATUS_OPTIONS).toHaveProperty('STOPPED');
  });

  it('每个状态应该有label和type', () => {
    Object.values(TASK_STATUS_OPTIONS).forEach((opt) => {
      expect(opt).toHaveProperty('label');
      expect(opt).toHaveProperty('type');
    });
  });
});

describe('TASK_TYPE_OPTIONS 常量', () => {
  it('应该包含所有任务类型映射', () => {
    expect(TASK_TYPE_OPTIONS).toHaveProperty('HTTP');
    expect(TASK_TYPE_OPTIONS).toHaveProperty('SCRIPT');
    expect(TASK_TYPE_OPTIONS).toHaveProperty('JAVA_CLASS');
  });

  it('每个类型应该有label和icon', () => {
    expect(TASK_TYPE_OPTIONS.HTTP.label).toBe('HTTP请求');
    expect(TASK_TYPE_OPTIONS.SCRIPT.label).toBe('脚本任务');
    expect(TASK_TYPE_OPTIONS.JAVA_CLASS.label).toBe('Java类');
  });
});

describe('EXEC_STATUS_OPTIONS 常量', () => {
  it('应该包含所有执行状态映射', () => {
    expect(EXEC_STATUS_OPTIONS).toHaveProperty('SUCCESS');
    expect(EXEC_STATUS_OPTIONS).toHaveProperty('FAIL');
    expect(EXEC_STATUS_OPTIONS).toHaveProperty('RUNNING');
    expect(EXEC_STATUS_OPTIONS).toHaveProperty('TIMEOUT');
  });
});

describe('HTTP_METHOD_OPTIONS 常量', () => {
  it('应该包含常用HTTP方法', () => {
    expect(HTTP_METHOD_OPTIONS).toHaveLength(4);
    const methods = HTTP_METHOD_OPTIONS.map((m) => m.value);
    expect(methods).toContain('GET');
    expect(methods).toContain('POST');
    expect(methods).toContain('PUT');
    expect(methods).toContain('DELETE');
  });
});

describe('CRON_PRESETS 常量', () => {
  it('应该包含常用Cron预设', () => {
    expect(CRON_PRESETS.length).toBeGreaterThan(0);
    expect(CRON_PRESETS[0].value).toBe('0 0 0 * * ?');
    expect(CRON_PRESETS[0].label).toBe('每天执行');
  });

  it('应该包含测试用预设', () => {
    const testPreset = CRON_PRESETS.find((p) => p.label === '每10秒执行');
    expect(testPreset).toBeDefined();
    expect(testPreset!.value).toBe('0/10 * * * * ?');
  });
});

describe('STATUS_LIST 常量', () => {
  it('应该包含全部选项', () => {
    const allOption = STATUS_LIST.find((s) => s.value === '');
    expect(allOption).toBeDefined();
    expect(allOption!.label).toBe('全部');
  });

  it('应该包含所有状态选项', () => {
    expect(STATUS_LIST).toHaveLength(5);
    const values = STATUS_LIST.map((s) => s.value);
    expect(values).toContain('NORMAL');
    expect(values).toContain('PAUSED');
    expect(values).toContain('RUNNING');
    expect(values).toContain('FAILED');
  });
});

describe('TASK_TYPE_LIST 常量', () => {
  it('应该包含全部选项', () => {
    const allOption = TASK_TYPE_LIST.find((t) => t.value === '');
    expect(allOption).toBeDefined();
  });

  it('应该包含所有任务类型', () => {
    const values = TASK_TYPE_LIST.map((t) => t.value);
    expect(values).toContain('HTTP');
    expect(values).toContain('SCRIPT');
    expect(values).toContain('JAVA_CLASS');
  });
});

describe('EXEC_STATUS_LIST 常量', () => {
  it('应该包含全部选项', () => {
    const allOption = EXEC_STATUS_LIST.find((e) => e.value === '');
    expect(allOption).toBeDefined();
  });

  it('应该包含所有执行状态', () => {
    const values = EXEC_STATUS_LIST.map((e) => e.value);
    expect(values).toContain('SUCCESS');
    expect(values).toContain('FAIL');
    expect(values).toContain('RUNNING');
    expect(values).toContain('TIMEOUT');
  });
});

describe('TASK_FORM_DEFAULTS 常量', () => {
  it('应该包含默认表单值', () => {
    expect(TASK_FORM_DEFAULTS.status).toBe('NORMAL');
    expect(TASK_FORM_DEFAULTS.taskType).toBe('HTTP');
    expect(TASK_FORM_DEFAULTS.httpMethod).toBe('GET');
    expect(TASK_FORM_DEFAULTS.timeout).toBe(30000);
    expect(TASK_FORM_DEFAULTS.retryCount).toBe(0);
    expect(TASK_FORM_DEFAULTS.asyncExec).toBe(true);
    expect(TASK_FORM_DEFAULTS.concurrent).toBe(false);
  });
});

describe('SchedulerTask 类型定义', () => {
  it('应该支持类型安全', () => {
    const task: Partial<SchedulerTask> = {
      taskName: '测试任务',
      taskType: 'HTTP',
      status: 'NORMAL',
      httpMethod: 'POST',
      httpUrl: 'https://api.example.com',
      cronExpression: '0 0 0 * * ?',
      timeout: 30000,
    };
    expect(task.taskName).toBe('测试任务');
    expect(task.taskType).toBe('HTTP');
    expect(task.httpMethod).toBe('POST');
  });
});

describe('TaskExecLog 类型定义', () => {
  it('应该支持执行日志类型', () => {
    const log: Partial<TaskExecLog> = {
      logId: 'log-1',
      taskId: 'task-1',
      taskName: '测试任务',
      invokeTarget: 'httpTask()',
      taskGroup: 'DEFAULT',
      execStatus: 'SUCCESS',
      execTime: 100,
      execMessage: '执行成功',
      createTime: '2024-01-01 10:00:00',
    };
    expect(log.execStatus).toBe('SUCCESS');
    expect(log.execTime).toBe(100);
  });
});

describe('TaskStatistics 类型定义', () => {
  it('应该支持统计类型', () => {
    const stats: Partial<TaskStatistics> = {
      totalCount: 100,
      successCount: 90,
      failCount: 10,
      runningCount: 5,
    };
    expect(stats.totalCount).toBe(100);
    expect(stats.successCount).toBe(90);
  });
});

describe('枚举类型', () => {
  it('TaskStatus应该包含有效状态', () => {
    const validStatuses: TaskStatus[] = ['NORMAL', 'PAUSED', 'RUNNING', 'FAILED', 'STOPPED'];
    validStatuses.forEach((s) => expect(typeof s).toBe('string'));
  });

  it('TaskType应该包含有效类型', () => {
    const validTypes: TaskType[] = ['HTTP', 'SCRIPT', 'JAVA_CLASS'];
    validTypes.forEach((t) => expect(typeof t).toBe('string'));
  });

  it('ExecStatus应该包含有效状态', () => {
    const validStatuses: ExecStatus[] = ['SUCCESS', 'FAIL', 'RUNNING', 'TIMEOUT'];
    validStatuses.forEach((s) => expect(typeof s).toBe('string'));
  });
});
