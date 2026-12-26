/**
 * 线程监控 API（对接本项目后端 /monitor/thread/*）
 *
 * 数据来自当前 FlowEngine JVM 的 ThreadMXBean（见 ThreadMetricController），
 * 不再对接历史工程 srjeeping / flowsvc。
 */
import { request } from '@/service/request';

/** 线程信息 */
export interface ThreadInfo {
  /** 线程ID */
  threadId: number | string;
  /** 线程名称 */
  name: string;
  /** 线程状态 */
  state: ThreadState;
  /** CPU占用时间（纳秒） */
  cpuTimeNanos?: number | string;
  /** 内存占用（字节） */
  memoryBytes?: number | string;
  /** 阻塞次数 */
  blockedCount?: number | string;
  /** 等待次数 */
  waitedCount?: number | string;
  /** 守护线程 */
  daemon?: boolean;
  /** 优先级 */
  priority?: number | string;
  /** 线程组 */
  threadGroup?: string;
  /** 类名 */
  className?: string;
  /** 是否活跃 */
  alive?: boolean;
  /** 锁名 */
  lockName?: string;
  /** 堆栈行 */
  stackTrace?: string[];
}

/** 线程状态映射 */
export type ThreadState = 'NEW' | 'RUNNABLE' | 'BLOCKED' | 'WAITING' | 'TIMED_WAITING' | 'TERMINATED';

/** 线程状态统计 */
export interface ThreadStateStats {
  state: string;
  count: number;
  percent: number;
}

/** 线程堆栈信息 */
export interface ThreadStackInfo {
  threadId: number | string;
  threadName: string;
  threadState: ThreadState;
  stackFrames: StackFrame[];
}

/** 堆栈帧 */
export interface StackFrame {
  className: string;
  methodName: string;
  fileName?: string;
  lineNumber?: number;
  nativeMethod?: boolean;
}

/** 死锁检测结果 */
export interface DeadLockResult {
  hasDeadLock: boolean;
  deadLockThreads: DeadLockThread[];
}

/** 死锁线程信息 */
export interface DeadLockThread {
  threadId: number | string;
  threadName: string;
  threadState: ThreadState;
  waitingOnLock: string;
  waitingOnLockLocation: string;
  lockedMonitors: LockInfo[];
  lockedSynchronizers: LockInfo[];
  stackTrace?: string[];
}

/** 锁信息 */
export interface LockInfo {
  className: string;
  identityHashCode?: string;
  lockedClassName?: string;
  lockedClassIdentityHashCode?: string;
}

/** 热点线程信息 */
export interface HotThreadInfo extends ThreadInfo {
  cpuUsage?: number;
  memoryUsage?: number;
  sampleCount?: number;
}

/** 线程分析概览 */
export interface ThreadOverview {
  totalThreads: number;
  activeThreads: number;
  daemonThreads: number;
  peakThreads: number;
  stateStats: ThreadStateStats[];
  startTime: number | string;
  currentTime: number | string;
}

/** 获取线程分析概览 */
export function fetchThreadOverview() {
  return request<ThreadOverview>({
    url: '/monitor/thread/overview',
    method: 'get'
  });
}

/** 获取线程列表 */
export function fetchThreadList(state?: ThreadState, keyword?: string) {
  return request<ThreadInfo[]>({
    url: '/monitor/thread/list',
    method: 'get',
    params: { state: state || undefined, keyword: keyword || undefined }
  });
}

/** 获取线程详情 */
export function fetchThreadDetail(threadId: number | string) {
  return request<ThreadInfo>({
    url: `/monitor/thread/detail/${threadId}`,
    method: 'get'
  });
}

/** 获取线程堆栈 */
export function fetchThreadStack(threadId?: number | string) {
  const url =
    threadId !== undefined && threadId !== null ? `/monitor/thread/stack/${threadId}` : '/monitor/thread/stack';
  return request<ThreadStackInfo[]>({
    url,
    method: 'get'
  });
}

/** 检测死锁 */
export function fetchDeadLockDetection() {
  return request<DeadLockResult>({
    url: '/monitor/thread/deadlock',
    method: 'get'
  });
}

/** 获取热点线程 */
export function fetchHotThreads(limit: number = 10) {
  return request<HotThreadInfo[]>({
    url: '/monitor/thread/hot',
    method: 'get',
    params: { limit }
  });
}

/** 导出线程Dump（纯文本） */
export function fetchThreadDump() {
  return request<string, 'text'>({
    url: '/monitor/thread/dump',
    method: 'get',
    responseType: 'text'
  });
}

/** 线程状态中文映射 */
export const threadStateMap: Record<ThreadState, { label: string; color: string }> = {
  NEW: { label: '新建', color: '#909399' },
  RUNNABLE: { label: '运行中', color: '#67c23a' },
  BLOCKED: { label: '阻塞', color: '#f56c6c' },
  WAITING: { label: '等待', color: '#e6a23c' },
  TIMED_WAITING: { label: '定时等待', color: '#909399' },
  TERMINATED: { label: '终止', color: '#c0c4cc' }
};

/** 线程状态选项 */
export const threadStateOptions = Object.entries(threadStateMap).map(([value, meta]) => ({
  value,
  label: meta.label,
  color: meta.color
}));
