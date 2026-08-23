/**
 * 定时任务模块 - 类型定义
 * @description 用于增强 IDE 类型提示
 */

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
  ExecStatus
} from './scheduler';

export {
  type SchedulerTask,
  type SchedulerTaskQuery,
  type SchedulerTaskPageResp,
  type TaskExecLog,
  type TaskExecLogQuery,
  type TaskExecLogPageResp,
  type TaskStatistics,
  type TaskStatus,
  type TaskType,
  type ExecStatus
};

/** 任务状态映射 */
export const TASK_STATUS_OPTIONS: Record<TaskStatus, { label: string; type: string }> = {
  NORMAL: { label: '正常', type: 'success' },
  PAUSED: { label: '已暂停', type: 'warning' },
  RUNNING: { label: '运行中', type: 'info' },
  FAILED: { label: '失败', type: 'error' },
  STOPPED: { label: '已停止', type: 'default' }
};

/** 任务类型映射 */
export const TASK_TYPE_OPTIONS: Record<TaskType, { label: string; icon: string }> = {
  HTTP: { label: 'HTTP请求', icon: 'carbon:api' },
  SCRIPT: { label: '脚本任务', icon: 'carbon:script' },
  JAVA_CLASS: { label: 'Java类', icon: 'carbon:java' }
};

/** 执行状态映射 */
export const EXEC_STATUS_OPTIONS: Record<ExecStatus, { label: string; type: string }> = {
  SUCCESS: { label: '成功', type: 'success' },
  FAIL: { label: '失败', type: 'error' },
  RUNNING: { label: '执行中', type: 'info' },
  TIMEOUT: { label: '超时', type: 'warning' }
};

/** HTTP方法选项 */
export const HTTP_METHOD_OPTIONS = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' },
  { label: 'PUT', value: 'PUT' },
  { label: 'DELETE', value: 'DELETE' }
] as const;

/** 常用Cron表达式预设 */
export const CRON_PRESETS = [
  { label: '每天执行', value: '0 0 0 * * ?', description: '每天零点' },
  { label: '每小时执行', value: '0 0 * * * ?', description: '每小时整点' },
  { label: '每分执行', value: '0 * * * * ?', description: '每分钟' },
  { label: '每30分钟执行', value: '0 0/30 * * * ?', description: '每30分钟' },
  { label: '工作日每天执行', value: '0 0 0 ? * 1-5', description: '周一至周五' },
  { label: '每周一执行', value: '0 0 0 ? * 1', description: '每周一零点' },
  { label: '每月1号执行', value: '0 0 0 1 * ?', description: '每月1号零点' },
  { label: '每10秒执行', value: '0/10 * * * * ?', description: '每10秒（测试用）' }
] as const;

/** 任务状态列表 */
export const STATUS_LIST: Array<{ value: TaskStatus | ''; label: string }> = [
  { value: '', label: '全部' },
  { value: 'NORMAL', label: '正常' },
  { value: 'PAUSED', label: '已暂停' },
  { value: 'RUNNING', label: '运行中' },
  { value: 'FAILED', label: '失败' }
];

/** 任务类型列表 */
export const TASK_TYPE_LIST: Array<{ value: TaskType | ''; label: string }> = [
  { value: '', label: '全部' },
  { value: 'HTTP', label: 'HTTP请求' },
  { value: 'SCRIPT', label: '脚本任务' },
  { value: 'JAVA_CLASS', label: 'Java类' }
];

/** 执行状态列表 */
export const EXEC_STATUS_LIST: Array<{ value: ExecStatus | ''; label: string }> = [
  { value: '', label: '全部' },
  { value: 'SUCCESS', label: '成功' },
  { value: 'FAIL', label: '失败' },
  { value: 'RUNNING', label: '执行中' },
  { value: 'TIMEOUT', label: '超时' }
];

/** 任务表单默认值 */
export const TASK_FORM_DEFAULTS: Partial<SchedulerTask> = {
  status: 'NORMAL',
  taskType: 'HTTP',
  httpMethod: 'GET',
  timeout: 30000,
  retryCount: 0,
  retryInterval: 60,
  asyncExec: true,
  concurrent: false
};
