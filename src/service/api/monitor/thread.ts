import { request } from '@/service/request';
import { type ProjectType, projects } from './index';

/** 线程信息 */
export interface ThreadInfo {
  /** 线程ID */
  threadId: number;
  /** 线程名称 */
  name: string;
  /** 线程状态 */
  state: ThreadState;
  /** CPU占用时间（纳秒） */
  cpuTimeNanos?: number;
  /** 内存占用（字节） */
  memoryBytes?: number;
  /** 阻塞次数 */
  blockedCount?: number;
  /** 等待次数 */
  waitedCount?: number;
  /** 守护线程 */
  daemon?: boolean;
  /** 优先级 */
  priority?: number;
  /** 线程组 */
  threadGroup?: string;
  /** 类名 */
  className?: string;
  /** 是否活跃 */
  alive?: boolean;
}

/** 线程状态映射 */
export type ThreadState = 'NEW' | 'RUNNABLE' | 'BLOCKED' | 'WAITING' | 'TIMED_WAITING' | 'TERMINATED';

/** 线程状态统计 */
export interface ThreadStateStats {
  /** 状态名称 */
  state: string;
  /** 数量 */
  count: number;
  /** 占比 */
  percent: number;
}

/** 线程堆栈信息 */
export interface ThreadStackInfo {
  /** 线程ID */
  threadId: number;
  /** 线程名称 */
  threadName: string;
  /** 线程状态 */
  threadState: ThreadState;
  /** 堆栈帧列表 */
  stackFrames: StackFrame[];
}

/** 堆栈帧 */
export interface StackFrame {
  /** 类名 */
  className: string;
  /** 方法名 */
  methodName: string;
  /** 文件名 */
  fileName?: string;
  /** 行号 */
  lineNumber?: number;
  /** 是否Native方法 */
  nativeMethod?: boolean;
}

/** 死锁检测结果 */
export interface DeadLockResult {
  /** 是否存在死锁 */
  hasDeadLock: boolean;
  /** 死锁线程信息列表 */
  deadLockThreads: DeadLockThread[];
}

/** 死锁线程信息 */
export interface DeadLockThread {
  /** 线程ID */
  threadId: number;
  /** 线程名称 */
  threadName: string;
  /** 线程状态 */
  threadState: ThreadState;
  /** 等待的锁信息 */
  waitingOnLock: string;
  /** 等待锁的位置 */
  waitingOnLockLocation: string;
  /** 持有的锁列表 */
  lockedMonitors: LockInfo[];
  /** 锁住的对象同步块列表 */
  lockedSynchronizers: LockInfo[];
}

/** 锁信息 */
export interface LockInfo {
  /** 类名 */
  className: string;
  /** 标识 */
  identityHashCode?: string;
  /** 锁住的类 */
  lockedClassName?: string;
  /** 锁住的类标识 */
  lockedClassIdentityHashCode?: string;
}

/** 线程对比结果 */
export interface ThreadCompareResult {
  /** 对比时间戳 */
  timestamp: string;
  /** 快照1的线程数 */
  snapshot1ThreadCount: number;
  /** 快照2的线程数 */
  snapshot2ThreadCount: number;
  /** 新增的线程 */
  newThreads: ThreadInfo[];
  /** 结束的线程 */
  terminatedThreads: ThreadInfo[];
  /** 状态变化的线程 */
  stateChangedThreads: StateChangeThread[];
}

/** 状态变化的线程 */
export interface StateChangeThread {
  /** 线程ID */
  threadId: number;
  /** 线程名称 */
  threadName: string;
  /** 原状态 */
  oldState: ThreadState;
  /** 新状态 */
  newState: ThreadState;
}

/** 线程Dump请求参数 */
export interface ThreadDumpOptions {
  /** 是否只获取死锁线程 */
  onlyDeadlocked?: boolean;
  /** 最大深度 */
  maxDepth?: number;
}

/** 热点线程信息 */
export interface HotThreadInfo extends ThreadInfo {
  /** CPU使用率 */
  cpuUsage?: number;
  /** 内存使用率 */
  memoryUsage?: number;
  /** 采样次数 */
  sampleCount?: number;
}

/** 线程分析概览 */
export interface ThreadOverview {
  /** 总线程数 */
  totalThreads: number;
  /** 活跃线程数 */
  activeThreads: number;
  /** 守护线程数 */
  daemonThreads: number;
  /** 峰值线程数 */
  peakThreads: number;
  /** 各状态统计 */
  stateStats: ThreadStateStats[];
  /** JVM启动时间 */
  startTime: number;
  /** 当前时间 */
  currentTime: number;
}

// ============================================================
// API 函数
// ============================================================

/** 获取线程分析概览 */
export function fetchThreadOverview(project: ProjectType = 'srjeeping') {
  const config = projects[project];
  return request.get<ThreadOverview>(`${config.apiPrefix}/thread/overview`, undefined, {
    baseURL: config.baseUrl || undefined
  });
}

/** 获取线程列表 */
export function fetchThreadList(project: ProjectType = 'srjeeping', state?: ThreadState) {
  const config = projects[project];
  return request.get<ThreadInfo[]>(
    `${config.apiPrefix}/thread/list`,
    { state },
    {
      baseURL: config.baseUrl || undefined
    }
  );
}

/** 获取线程详情 */
export function fetchThreadDetail(project: ProjectType = 'srjeeping', threadId: number) {
  const config = projects[project];
  return request.get<ThreadInfo>(`${config.apiPrefix}/thread/detail/${threadId}`, undefined, {
    baseURL: config.baseUrl || undefined
  });
}

/** 获取线程堆栈 */
export function fetchThreadStack(project: ProjectType = 'srjeeping', threadId?: number) {
  const config = projects[project];
  const url = threadId ? `${config.apiPrefix}/thread/stack/${threadId}` : `${config.apiPrefix}/thread/stack`;
  return request.get<ThreadStackInfo[]>(url, undefined, {
    baseURL: config.baseUrl || undefined
  });
}

/** 检测死锁 */
export function fetchDeadLockDetection(project: ProjectType = 'srjeeping') {
  const config = projects[project];
  return request.get<DeadLockResult>(`${config.apiPrefix}/thread/deadlock`, undefined, {
    baseURL: config.baseUrl || undefined
  });
}

/** 获取热点线程 */
export function fetchHotThreads(project: ProjectType = 'srjeeping', limit: number = 10) {
  const config = projects[project];
  return request.get<HotThreadInfo[]>(
    `${config.apiPrefix}/thread/hot`,
    { limit },
    {
      baseURL: config.baseUrl || undefined
    }
  );
}

/** 导出线程Dump */
export function fetchThreadDump(project: ProjectType = 'srjeeping', options?: ThreadDumpOptions) {
  const config = projects[project];
  return request.get<string>(`${config.apiPrefix}/thread/dump`, options, {
    baseURL: config.baseUrl || undefined,
    responseType: 'text'
  });
}

/** 线程对比 */
export async function fetchThreadCompare(project: ProjectType = 'srjeeping') {
  const config = projects[project];
  const first = await request.get<ThreadInfo[]>(`${config.apiPrefix}/thread/list`, undefined, {
    baseURL: config.baseUrl || undefined
  });
  // 等待2秒后获取第二次快照
  await new Promise(resolve => setTimeout(resolve, 2000));
  const second = await request.get<ThreadInfo[]>(`${config.apiPrefix}/thread/list`, undefined, {
    baseURL: config.baseUrl || undefined
  });

  return compareThreads(first || [], second || []);
}

/** 对比两个线程快照 */
function compareThreads(snapshot1: ThreadInfo[], snapshot2: ThreadInfo[]): ThreadCompareResult {
  const map1 = new Map(snapshot1.map(t => [t.threadId, t]));
  const map2 = new Map(snapshot2.map(t => [t.threadId, t]));

  const newThreads = snapshot2.filter(t => !map1.has(t.threadId));
  const terminatedThreads = snapshot1.filter(t => !map2.has(t.threadId));
  const stateChangedThreads: StateChangeThread[] = [];

  snapshot2.forEach(t2 => {
    const t1 = map1.get(t2.threadId);
    if (t1 && t1.state !== t2.state) {
      stateChangedThreads.push({
        threadId: t2.threadId,
        threadName: t2.name,
        oldState: t1.state,
        newState: t2.state
      });
    }
  });

  return {
    timestamp: new Date().toISOString(),
    snapshot1ThreadCount: snapshot1.length,
    snapshot2ThreadCount: snapshot2.length,
    newThreads,
    terminatedThreads,
    stateChangedThreads
  };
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

/** 导出线程状态选项 */
export const threadStateOptions = Object.entries(threadStateMap).map(([value, meta]) => ({
  value,
  label: meta.label,
  color: meta.color
}));
