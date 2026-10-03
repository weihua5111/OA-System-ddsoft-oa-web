/**
 * SnailJob任务常量定义
 */
import type {
  ExecuteStatus,
  ExecutorType,
  SnailJob,
  SnailJobLog,
  SnailJobLogQuery,
  SnailJobQuery,
  SnailJobStatus,
  TaskType
} from './snailjob';

export {
  type SnailJob,
  type SnailJobQuery,
  type SnailJobLog,
  type SnailJobLogQuery,
  type SnailJobStatus,
  type ExecutorType,
  type TaskType,
  type ExecuteStatus
};

/** Cron表达式预设 */
export const CRON_PRESETS = [
  { label: '每天执行', value: '0 0 0 * * ?', description: '每天零点执行一次' },
  { label: '每小时执行', value: '0 0 * * * ?', description: '每小时整点执行' },
  { label: '每分执行', value: '0 * * * * ?', description: '每分钟执行一次' },
  { label: '每30分钟执行', value: '0 0/30 * * * ?', description: '每30分钟执行一次' },
  { label: '工作日执行', value: '0 0 0 ? * 1-5', description: '周一至周五执行' },
  { label: '每周一执行', value: '0 0 0 ? * 1', description: '每周一零点执行' },
  { label: '每月1号执行', value: '0 0 0 1 * ?', description: '每月1号零点执行' },
  { label: '每10秒执行', value: '0/10 * * * * ?', description: '每10秒执行（测试用）' }
] as const;

/** 任务状态映射 */
export const SNAIL_JOB_STATUS_MAP: Record<string, { label: string; type: string }> = {
  '0': { label: '停止', type: 'default' },
  '1': { label: '启动', type: 'success' },
  '2': { label: '暂停', type: 'warning' }
};

/** 执行器类型映射 */
export const EXECUTOR_TYPE_MAP: Record<string, { label: string; icon: string }> = {
  '1': { label: 'Bean', icon: 'carbon:java' },
  '2': { label: 'Spring Bean', icon: 'carbon:api' },
  '3': { label: 'Python', icon: 'carbon:script' },
  '4': { label: 'HTTP', icon: 'carbon:request' }
};

/** 任务类型映射 */
export const TASK_TYPE_MAP: Record<string, { label: string; description: string }> = {
  '1': { label: '简单任务', description: '单机执行' },
  '2': { label: '广播任务', description: '所有节点执行' },
  '3': { label: '失败重试', description: '失败自动重试' },
  '4': { label: '延迟任务', description: '延迟执行' },
  '5': { label: '分片任务', description: '分片并行执行' },
  '6': { label: '工作流任务', description: '工作流触发' }
};

/** 执行状态映射 */
export const EXECUTE_STATUS_MAP: Record<string, { label: string; type: string }> = {
  '0': { label: '成功', type: 'success' },
  '1': { label: '失败', type: 'error' },
  '2': { label: '取消', type: 'warning' }
};

/** 任务状态列表（下拉选择） */
export const STATUS_LIST: Array<{ value: string; label: string }> = [
  { value: '0', label: '停止' },
  { value: '1', label: '启动' },
  { value: '2', label: '暂停' }
];

/** 执行器类型列表 */
export const EXECUTOR_TYPE_SELECT: Array<{ value: string; label: string }> = [
  { value: '1', label: 'Bean' },
  { value: '2', label: 'Spring Bean' },
  { value: '3', label: 'Python' },
  { value: '4', label: 'HTTP' }
];

/** 任务类型列表 */
export const TASK_TYPE_SELECT: Array<{ value: string; label: string }> = [
  { value: '1', label: '简单任务' },
  { value: '2', label: '广播任务' },
  { value: '3', label: '失败重试' },
  { value: '4', label: '延迟任务' },
  { value: '5', label: '分片任务' },
  { value: '6', label: '工作流任务' }
];

/** 执行状态列表 */
export const EXECUTE_STATUS_SELECT: Array<{ value: string; label: string }> = [
  { value: '0', label: '成功' },
  { value: '1', label: '失败' },
  { value: '2', label: '取消' }
];

/** 任务表单默认值 */
export const SNAIL_JOB_FORM_DEFAULTS: Partial<SnailJob> = {
  status: '1',
  executorType: '1',
  taskType: '1',
  retryCount: 0,
  timeout: 300,
  maxThreadNum: 10
};
