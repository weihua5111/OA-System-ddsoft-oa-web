/**
 * 定时任务模块 - API 接口
 */
import { request } from '@/service/request';

// ============================================================
// 任务类型定义
// ============================================================

/** 任务状态 */
export type TaskStatus = 'NORMAL' | 'PAUSED' | 'RUNNING' | 'FAILED' | 'STOPPED';

/** 任务类型 */
export type TaskType = 'HTTP' | 'SCRIPT' | 'JAVA_CLASS';

/** 任务执行状态 */
export type ExecStatus = 'SUCCESS' | 'FAIL' | 'RUNNING' | 'TIMEOUT';

/** 任务基本信息 */
export interface SchedulerTask {
  /** 任务ID */
  taskId?: string;
  /** 任务名称 */
  taskName?: string;
  /** 任务描述 */
  description?: string;
  /** 任务类型 */
  taskType?: TaskType;
  /** 任务状态 */
  status?: TaskStatus;
  /** Cron表达式 */
  cronExpression?: string;
  /** 任务参数（JSON字符串） */
  taskParams?: string;
  /** 执行目标（URL/脚本/Java类） */
  execTarget?: string;
  /** HTTP方法 */
  httpMethod?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  /** 超时时间（毫秒） */
  timeout?: number;
  /** 重试次数 */
  retryCount?: number;
  /** 重试间隔（秒） */
  retryInterval?: number;
  /** 是否异步执行 */
  asyncExec?: boolean;
  /** 是否并发执行 */
  concurrent?: boolean;
  /** 上次执行时间 */
  lastExecTime?: string;
  /** 下次执行时间 */
  nextExecTime?: string;
  /** 总执行次数 */
  totalExecCount?: number;
  /** 成功次数 */
  successCount?: number;
  /** 失败次数 */
  failCount?: number;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
}

/** 任务查询参数 */
export interface SchedulerTaskQuery {
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
  /** 任务名称（模糊搜索） */
  taskName?: string;
  /** 任务类型 */
  taskType?: TaskType;
  /** 任务状态 */
  status?: TaskStatus;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
}

/** 任务分页响应 */
export interface SchedulerTaskPageResp {
  total: number;
  pageNum: number;
  pageSize: number;
  rows: SchedulerTask[];
}

/** 任务执行日志 */
export interface TaskExecLog {
  /** 日志ID */
  logId?: string;
  /** 任务ID */
  taskId?: string;
  /** 任务名称 */
  taskName?: string;
  /** 执行状态 */
  execStatus?: ExecStatus;
  /** 执行时间 */
  execTime?: string;
  /** 执行耗时（毫秒） */
  execDuration?: number;
  /** 执行结果 */
  execResult?: string;
  /** 错误信息 */
  errorMsg?: string;
  /** 堆栈信息 */
  stackTrace?: string;
  /** 执行参数 */
  execParams?: string;
  /** 返回结果 */
  returnValue?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 执行日志查询参数 */
export interface TaskExecLogQuery {
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
  /** 任务ID */
  taskId?: string;
  /** 执行状态 */
  execStatus?: ExecStatus;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
}

/** 执行日志分页响应 */
export interface TaskExecLogPageResp {
  total: number;
  pageNum: number;
  pageSize: number;
  rows: TaskExecLog[];
}

/** 任务统计信息 */
export interface TaskStatistics {
  /** 总任务数 */
  totalTasks?: number;
  /** 运行中任务数 */
  runningTasks?: number;
  /** 暂停任务数 */
  pausedTasks?: number;
  /** 今日执行次数 */
  todayExecCount?: number;
  /** 今日成功次数 */
  todaySuccessCount?: number;
  /** 今日失败次数 */
  todayFailCount?: number;
  /** 执行成功率 */
  successRate?: number;
}

// ============================================================
// API 接口
// ============================================================

/**
 * 获取任务列表
 */
export function fetchSchedulerTaskList(params: SchedulerTaskQuery) {
  return request<SchedulerTaskPageResp>({
    url: '/monitor/scheduler/task/page',
    method: 'get',
    params
  });
}

/**
 * 获取任务详情
 */
export function fetchSchedulerTaskDetail(taskId: string) {
  return request<SchedulerTask>({
    url: `/monitor/scheduler/task/${taskId}`,
    method: 'get'
  });
}

/**
 * 新增任务
 */
export function fetchAddSchedulerTask(data: Partial<SchedulerTask>) {
  return request<string>({
    url: '/monitor/scheduler/task',
    method: 'post',
    data
  });
}

/**
 * 修改任务
 */
export function fetchUpdateSchedulerTask(data: Partial<SchedulerTask>) {
  return request<void>({
    url: '/monitor/scheduler/task',
    method: 'put',
    data
  });
}

/**
 * 删除任务
 */
export function fetchDeleteSchedulerTask(taskId: string) {
  return request<void>({
    url: `/monitor/scheduler/task/${taskId}`,
    method: 'delete'
  });
}

/**
 * 批量删除任务
 */
export function fetchBatchDeleteSchedulerTask(taskIds: string[]) {
  return request<void>({
    url: '/monitor/scheduler/task/batch',
    method: 'delete',
    data: taskIds
  });
}

/**
 * 立即执行一次任务
 */
export function fetchExecuteSchedulerTask(taskId: string) {
  return request<void>({
    url: `/monitor/scheduler/task/${taskId}/execute`,
    method: 'post'
  });
}

/**
 * 暂停任务
 */
export function fetchPauseSchedulerTask(taskId: string) {
  return request<void>({
    url: `/monitor/scheduler/task/${taskId}/pause`,
    method: 'put'
  });
}

/**
 * 恢复任务
 */
export function fetchResumeSchedulerTask(taskId: string) {
  return request<void>({
    url: `/monitor/scheduler/task/${taskId}/resume`,
    method: 'put'
  });
}

/**
 * 批量暂停任务
 */
export function fetchBatchPauseSchedulerTask(taskIds: string[]) {
  return request<void>({
    url: '/monitor/scheduler/task/batch/pause',
    method: 'put',
    data: taskIds
  });
}

/**
 * 批量恢复任务
 */
export function fetchBatchResumeSchedulerTask(taskIds: string[]) {
  return request<void>({
    url: '/monitor/scheduler/task/batch/resume',
    method: 'put',
    data: taskIds
  });
}

/**
 * 校验Cron表达式
 */
export function fetchValidateCronExpression(cron: string) {
  return request<{ valid: boolean; nextExecTime?: string; description?: string }>({
    url: '/monitor/scheduler/cron/validate',
    method: 'get',
    params: { cron }
  });
}

/**
 * 获取Cron表达式的下次执行时间
 */
export function fetchGetNextExecTimes(cron: string, count: number = 5) {
  return request<string[]>({
    url: '/monitor/scheduler/cron/next-times',
    method: 'get',
    params: { cron, count }
  });
}

/**
 * 获取执行日志列表
 */
export function fetchTaskExecLogList(params: TaskExecLogQuery) {
  return request<TaskExecLogPageResp>({
    url: '/monitor/scheduler/log/page',
    method: 'get',
    params
  });
}

/**
 * 获取执行日志详情
 */
export function fetchTaskExecLogDetail(logId: string) {
  return request<TaskExecLog>({
    url: `/monitor/scheduler/log/${logId}`,
    method: 'get'
  });
}

/**
 * 清空执行日志
 */
export function fetchCleanTaskExecLog(taskId?: string) {
  return request<void>({
    url: '/monitor/scheduler/log/clean',
    method: 'delete',
    params: taskId ? { taskId } : undefined
  });
}

/**
 * 删除执行日志
 */
export function fetchDeleteTaskExecLog(logId: string) {
  return request<void>({
    url: `/monitor/scheduler/log/${logId}`,
    method: 'delete'
  });
}

/**
 * 批量删除执行日志
 */
export function fetchBatchDeleteTaskExecLog(logIds: string[]) {
  return request<void>({
    url: '/monitor/scheduler/log/batch',
    method: 'delete',
    data: logIds
  });
}

/**
 * 获取任务统计信息
 */
export function fetchTaskStatistics() {
  return request<TaskStatistics>({
    url: '/monitor/scheduler/statistics',
    method: 'get'
  });
}

/**
 * 获取执行日志导出接口
 */
export function fetchExportTaskExecLog(params: TaskExecLogQuery) {
  return request<Blob>({
    url: '/monitor/scheduler/log/export',
    method: 'get',
    params,
    responseType: 'blob'
  });
}

/**
 * 校验Cron表达式（实时校验）
 */
export function validateCron(cronExpression: string): { valid: boolean; description?: string } {
  if (!cronExpression) {
    return { valid: false, description: '请输入Cron表达式' };
  }

  const parts = cronExpression.trim().split(/\s+/);
  if (parts.length < 5 || parts.length > 6) {
    return { valid: false, description: 'Cron表达式格式错误' };
  }

  const descriptions: Record<number, string> = {
    5: '秒 分 时 日 月',
    6: '秒 分 时 日 月 周'
  };

  return {
    valid: true,
    description: `格式: ${descriptions[parts.length] || '未知'}`
  };
}

/**
 * 获取Cron表达式的描述
 */
export function getCronDescription(cronExpression: string): string {
  if (!cronExpression) return '';

  const parts = cronExpression.trim().split(/\s+/);
  if (parts.length === 5) {
    parts.unshift('0');
  }

  const [second, minute, hour, dayOfMonth, month, dayOfWeek] = parts;

  const desc = '';

  if (minute === '*' && hour === '*' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
    return '每分钟执行';
  }

  if (minute !== '*' && hour === '*' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
    if (minute === '0') return '每小时整点执行';
    return `每小时的第 ${minute} 分钟执行`;
  }

  if (hour !== '*' && minute !== '*' && dayOfMonth === '*' && month === '*' && dayOfWeek === '*') {
    return `每天 ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} 执行`;
  }

  const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  if (dayOfWeek !== '*' && dayOfMonth === '*') {
    const dayName = dayNames[Number.parseInt(dayOfWeek)] || `周${dayOfWeek}`;
    if (hour !== '*' && minute !== '*') {
      return `每周${dayName} ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} 执行`;
    }
    return `每周${dayName} 执行`;
  }

  return desc || '自定义调度';
}
