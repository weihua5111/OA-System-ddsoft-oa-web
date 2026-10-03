/**
 * SnailJob分布式任务调度- API接口
 */
import { request } from '@/service/request';

// ============= 类型定义 =============

/** 任务状态（0-停止 1-启动 2-暂停） */
export type SnailJobStatus = '0' | '1' | '2';

/** 执行器类型（1-bean 2-spring bean 3-python 4-http） */
export type ExecutorType = '1' | '2' | '3' | '4';

/** 任务类型（1-简单 2-广播 3-失败重试 4-延迟 5-分片 6-工作流） */
export type TaskType = '1' | '2' | '3' | '4' | '5' | '6';

/** 执行状态（0-成功 1-失败 2-取消） */
export type ExecuteStatus = '0' | '1' | '2';

/** 任务信息 */
export interface SnailJob {
  /** 任务ID */
  jobId?: number;
  /** 任务名称 */
  jobName?: string;
  /** 任务组名 */
  jobGroup?: string;
  /** 任务描述 */
  description?: string;
  /** 执行器处理器 */
  executorHandler?: string;
  /** 执行参数 */
  executorParam?: string;
  /** 执行器类型（1-bean 2-spring bean 3-python 4-http） */
  executorType?: ExecutorType | string;
  /** 任务类型（1-简单 2-广播 3-失败重试 4-延迟 5-分片 6-工作流） */
  taskType?: TaskType | string;
  /** 任务状态（0-停止 1-启动 2-暂停） */
  status?: SnailJobStatus | string;
  /** Cron表达式 */
  cronExpression?: string;
  /** 失败重试次数 */
  retryCount?: number;
  /** 超时时间（秒） */
  timeout?: number;
  /** 分片参数 */
  shardingParam?: string;
  /** 机器地址列表 */
  machineList?: string;
  /** 最大线程数 */
  maxThreadNum?: number;
  /** 客户端ID */
  clientId?: string;
  /** 下次执行时间 */
  nextFireTime?: string;
  /** 最后执行时间 */
  lastFireTime?: string;
  /** 最后执行状态（0-成功 1-失败） */
  lastExecuteStatus?: ExecuteStatus | string;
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
export interface SnailJobQuery {
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
  /** 任务名称 */
  jobName?: string;
  /** 任务组名 */
  jobGroup?: string;
  /** 任务状态 */
  status?: SnailJobStatus | string;
  /** 执行器类型 */
  executorType?: ExecutorType | string;
  /** 任务类型 */
  taskType?: TaskType | string;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
}

/** 任务执行日志 */
export interface SnailJobLog {
  /** 日志ID */
  logId?: number;
  /** 任务ID */
  jobId?: number;
  /** 任务名称 */
  jobName?: string;
  /** 任务组名 */
  jobGroup?: string;
  /** 执行器处理器 */
  executorHandler?: string;
  /** 执行器类型 */
  executorType?: string;
  /** 任务类型 */
  taskType?: string;
  /** 执行参数 */
  executorParam?: string;
  /** 执行时间 */
  executeTime?: string;
  /** 执行状态（0-成功 1-失败 2-取消） */
  executeStatus?: ExecuteStatus | string;
  /** 执行耗时（毫秒） */
  executeDuration?: number;
  /** 失败原因 */
  failReason?: string;
  /** 重试次数 */
  retryCount?: number;
  /** 机器地址 */
  machineAddress?: string;
  /** 创建时间 */
  createTime?: string;
  /** 备注 */
  remark?: string;
}

/** 日志查询参数 */
export interface SnailJobLogQuery {
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
  /** 任务ID */
  jobId?: number;
  /** 执行状态 */
  executeStatus?: ExecuteStatus | string;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
}

/** 任务分页响应 */
export interface SnailJobPageResp {
  total: number;
  pageNum: number;
  pageSize: number;
  rows: SnailJob[];
}

/** 日志分页响应 */
export interface SnailJobLogPageResp {
  total: number;
  pageNum: number;
  pageSize: number;
  rows: SnailJobLog[];
}

// ============= API 接口 =============

/**
 * 获取任务列表
 */
export function fetchSnailJobList(params: SnailJobQuery) {
  return request<SnailJobPageResp>({
    url: '/snailjob/task/list',
    method: 'get',
    params
  });
}

/**
 * 获取任务详情
 */
export function fetchSnailJobDetail(id: number) {
  return request<SnailJob>({
    url: `/snailjob/task/${id}`,
    method: 'get'
  });
}

/**
 * 新增任务
 */
export function fetchAddSnailJob(data: SnailJob) {
  return request<void>({
    url: '/snailjob/task',
    method: 'post',
    data
  });
}

/**
 * 修改任务
 */
export function fetchUpdateSnailJob(id: number, data: SnailJob) {
  return request<void>({
    url: `/snailjob/task/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除任务
 */
export function fetchDeleteSnailJob(ids: number[]) {
  return request<void>({
    url: `/snailjob/task/${ids.join(',')}`,
    method: 'delete'
  });
}

/**
 * 手动执行任务
 */
export function fetchRunSnailJob(id: number) {
  return request<void>({
    url: `/snailjob/task/${id}/run`,
    method: 'post'
  });
}

/**
 * 暂停任务
 */
export function fetchPauseSnailJob(id: number) {
  return request<void>({
    url: `/snailjob/task/${id}/pause`,
    method: 'post'
  });
}

/**
 * 恢复任务
 */
export function fetchResumeSnailJob(id: number) {
  return request<void>({
    url: `/snailjob/task/${id}/resume`,
    method: 'post'
  });
}

/**
 * 修改任务状态
 */
export function fetchChangeSnailJobStatus(id: number, status: SnailJobStatus | string) {
  return request<void>({
    url: `/snailjob/task/${id}/changeStatus`,
    method: 'post',
    params: { status }
  });
}

/**
 * 导出任务
 */
export function fetchExportSnailJob(params: SnailJobQuery) {
  return request<Blob>({
    url: '/snailjob/task/export',
    method: 'post',
    params,
    responseType: 'blob'
  });
}

/**
 * 获取执行日志列表
 */
export function fetchSnailJobLogList(params: SnailJobLogQuery) {
  return request<SnailJobLogPageResp>({
    url: '/snailjob/log/list',
    method: 'get',
    params
  });
}

/**
 * 获取执行日志详情
 */
export function fetchSnailJobLogDetail(id: number) {
  return request<SnailJobLog>({
    url: `/snailjob/log/${id}`,
    method: 'get'
  });
}

/**
 * 删除执行日志
 */
export function fetchDeleteSnailJobLog(ids: number[]) {
  return request<void>({
    url: `/snailjob/log/${ids.join(',')}`,
    method: 'delete'
  });
}

/**
 * 清理执行日志
 */
export function fetchCleanSnailJobLog() {
  return request<void>({
    url: '/snailjob/log/clean',
    method: 'delete'
  });
}

/**
 * 导出执行日志
 */
export function fetchExportSnailJobLog(params: SnailJobLogQuery) {
  return request<Blob>({
    url: '/snailjob/log/export',
    method: 'post',
    params,
    responseType: 'blob'
  });
}

// ============= 常量定义 =============

/** 任务状态选项 */
export const SNAIL_JOB_STATUS_OPTIONS: Record<string, { label: string; type: string }> = {
  '0': { label: '停止', type: 'default' },
  '1': { label: '启动', type: 'success' },
  '2': { label: '暂停', type: 'warning' }
};

/** 任务状态列表（下拉选择） */
export const SNAIL_JOB_STATUS_LIST = [
  { label: '停止', value: '0' },
  { label: '启动', value: '1' },
  { label: '暂停', value: '2' }
];

/** 执行器类型选项 */
export const EXECUTOR_TYPE_OPTIONS: Record<string, { label: string; icon: string }> = {
  '1': { label: 'Bean', icon: 'carbon:java' },
  '2': { label: 'Spring Bean', icon: 'carbon:api' },
  '3': { label: 'Python', icon: 'carbon:script' },
  '4': { label: 'HTTP', icon: 'carbon:request' }
};

/** 执行器类型列表 */
export const EXECUTOR_TYPE_LIST = [
  { label: 'Bean', value: '1' },
  { label: 'Spring Bean', value: '2' },
  { label: 'Python', value: '3' },
  { label: 'HTTP', value: '4' }
];

/** 任务类型选项 */
export const TASK_TYPE_OPTIONS: Record<string, { label: string; description: string }> = {
  '1': { label: '简单任务', description: '单机执行' },
  '2': { label: '广播任务', description: '所有节点执行' },
  '3': { label: '失败重试', description: '失败自动重试' },
  '4': { label: '延迟任务', description: '延迟执行' },
  '5': { label: '分片任务', description: '分片并行执行' },
  '6': { label: '工作流任务', description: '工作流引擎' }
};

/** 任务类型列表 */
export const TASK_TYPE_LIST = [
  { label: '简单任务', value: '1', description: '单机执行' },
  { label: '广播任务', value: '2', description: '所有节点执行' },
  { label: '失败重试', value: '3', description: '失败自动重试' },
  { label: '延迟任务', value: '4', description: '延迟执行' },
  { label: '分片任务', value: '5', description: '分片并行执行' },
  { label: '工作流任务', value: '6', description: '工作流引擎' }
];

/** 执行状态选项 */
export const EXECUTE_STATUS_OPTIONS: Record<string, { label: string; type: string }> = {
  '0': { label: '成功', type: 'success' },
  '1': { label: '失败', type: 'error' },
  '2': { label: '取消', type: 'warning' }
};

/** 执行状态列表 */
export const EXECUTE_STATUS_LIST = [
  { label: '成功', value: '0' },
  { label: '失败', value: '1' },
  { label: '取消', value: '2' }
];
