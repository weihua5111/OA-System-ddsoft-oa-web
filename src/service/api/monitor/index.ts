/**
 * 监控模块 API - Monitor API
 *
 * 接口新后端: D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 支持多项
项目监控 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

/** 项目配置映射 */
export const projects = {
  flowengine: {
    name: 'FlowEngine主系统',
    baseUrl: '',
    apiPrefix: '/monitor'
  }
};

/** 当前选中的项目，默认 FlowEngine 主系统 */
export type ProjectType = keyof typeof projects;

/** 系统状态数据 */
export interface SystemStatus {
  /** 线程数 */
  threadCount?: number;
  /** 最大线程数 */
  maxThreadCount?: number;
  /** 内存使用（MB） */
  memoryUsed?: number;
  /** 内存最大（MB） */
  memoryMax?: number;
  /** 内存使用率（%） */
  memoryUsagePercent?: number;
  /** CPU核心数 */
  cpuCount?: number;
  /** 系统名称 */
  sysName?: string;
  /** 操作系统 */
  os?: string;
  /** 服务器IP */
  serverIp?: string;
  /** JVM版本 */
  jvmVersion?: string;
  /** Java版本 */
  javaVersion?: string;
  /** 运行时间 */
  uptime?: string;
  /** 磁盘使用率 */
  diskUsagePercent?: number;
  /** 磁盘总量（GB） */
  diskTotal?: number;
  /** 磁盘使用（GB） */
  diskUsed?: number;
}

/** JVM内存数据 */
export interface JvmMemory {
  /** 堆内存使用（MB） */
  heapUsed?: number;
  /** 堆内存最大（MB） */
  heapMax?: number;
  /** 非堆内存使用（MB） */
  nonHeapUsed?: number;
  /** 非堆内存最大（MB） */
  nonHeapMax?: number;
  /** 堆内存使用率 */
  heapUsagePercent?: number;
  /** 年轻代使用（MB） */
  youngGenUsed?: number;
  /** 老年代使用（MB） */
  oldGenUsed?: number;
  /** 元空间使用（MB） */
  metaspaceUsed?: number;
}

/** 数据库连接池数据 */
export interface ConnectionPool {
  /** 连接池类型 */
  type?: string;
  /** 活跃连接数 */
  activeCount?: number;
  /** 空闲连接数 */
  idleCount?: number;
  /** 最大连接数 */
  maxActive?: number;
  /** 最小空闲数 */
  minIdle?: number;
  /** 初始连接数 */
  initialSize?: number;
  /** 等待线程数 */
  waitThreadCount?: number;
}

/** 接口响应时间数据 */
export interface ApiResponseTime {
  /** 接口名称 */
  name?: string;
  /** 平均响应时间（ms） */
  avgTime?: number;
  /** 最大响应时间（ms） */
  maxTime?: number;
  /** 最小响应时间（ms） */
  minTime?: number;
  /** 调用次数 */
  count?: number;
}

/** 系统健康状态 */
export interface HealthStatus {
  /** 状态（UP/DOWN/DEGRADED） */
  status?: 'UP' | 'DOWN' | 'DEGRADED';
  /** 健康得分（0-100） */
  score?: number;
  /** 检查项 */
  checks?: {
    name?: string;
    status?: string;
    message?: string;
  }[];
}

/** 定时任务状态 */
export interface ScheduledTask {
  /** 任务名称 */
  name?: string;
  /** 任务组 */
  group?: string;
  /** 状态 */
  status?: string;
  /** 下次执行时间 */
  nextRunTime?: string;
  /** 上次执行时间 */
  lastRunTime?: string;
  /** 上次执行结果 */
  lastResult?: string;
}

/** 监控仪表盘数据 */
export interface MonitorDashboard {
  /** 系统状态 */
  systemStatus?: SystemStatus;
  /** JVM内存 */
  jvmMemory?: JvmMemory;
  /** 数据库连接池 */
  connectionPool?: ConnectionPool;
  /** 接口响应时间列表 */
  apiResponseTimes?: ApiResponseTime[];
  /** 系统健康状态 */
  healthStatus?: HealthStatus;
  /** 定时任务列表 */
  scheduledTasks?: ScheduledTask[];
  /** Redis缓存信息 */
  redisInfo?: {
    version?: string;
    usedMemory?: string;
    connectedClients?: number;
    uptime?: number;
  };
}

/** 获取监控仪表盘数据 */
export function fetchMonitorDashboard(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.get<MonitorDashboard>(`${config.apiPrefix}/dashboard`);
}

/** 获取系统状态 */
export function fetchSystemStatus(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.get<SystemStatus>(`${config.apiPrefix}/status`);
}

/** 获取JVM内存数据 */
export function fetchJvmMemory(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.get<JvmMemory>(`${config.apiPrefix}/jvm/memory`);
}

/** 获取数据库连接池数据 */
export function fetchConnectionPool(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.get<ConnectionPool>(`${config.apiPrefix}/connection/pool`);
}

/** 获取接口响应时间数据 */
export function fetchApiResponseTimes(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.get<ApiResponseTime[]>(`${config.apiPrefix}/api/response-times`);
}

/** 获取系统健康状态 */
export function fetchHealthStatus(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.get<HealthStatus>(`${config.apiPrefix}/health`);
}

/** 获取定时任务列表 */
export function fetchScheduledTasks(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.get<ScheduledTask[]>(`${config.apiPrefix}/scheduled/tasks`);
}

/** 获取Redis缓存信息 */
export function fetchRedisInfo() {
  return request.get(`${projects.flowengine.apiPrefix}/cache/info`);
}

/** 清理线程 */
export function fetchCleanupThreads(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.post<{ cleanedCount: number; cleanedMemory: number }>(`${config.apiPrefix}/cleanup`);
}

/** 清理数据库连接池 */
export function fetchCleanupConnectionPool(project: ProjectType = 'flowengine') {
  const config = projects[project];
  return request.post<{ cleanedConnections: number }>(`${config.apiPrefix}/cleanup/connections`);
}

// ============= SnailJob 分布式任务调度导出 =============
export {
  fetchSnailJobList,
  fetchSnailJobDetail,
  fetchAddSnailJob,
  fetchUpdateSnailJob,
  fetchDeleteSnailJob,
  fetchRunSnailJob,
  fetchPauseSnailJob,
  fetchResumeSnailJob,
  fetchChangeSnailJobStatus,
  fetchExportSnailJob,
  fetchSnailJobLogList,
  fetchSnailJobLogDetail,
  fetchDeleteSnailJobLog,
  fetchCleanSnailJobLog,
  fetchExportSnailJobLog,
  type SnailJob,
  type SnailJobQuery,
  type SnailJobLog,
  type SnailJobLogQuery,
  type SnailJobStatus,
  type ExecutorType,
  type TaskType,
  type ExecuteStatus,
  SNAIL_JOB_STATUS_OPTIONS,
  SNAIL_JOB_STATUS_LIST,
  EXECUTOR_TYPE_OPTIONS,
  EXECUTOR_TYPE_LIST,
  TASK_TYPE_OPTIONS,
  TASK_TYPE_LIST,
  EXECUTE_STATUS_OPTIONS,
  EXECUTE_STATUS_LIST
} from './snailjob';

// ============= 性能监控导出 =============
export * from './performance';
export * from './performance-types';

// ============= 告警管理导出 =============
export * from './alert';

// ============= WebSocket 限流配置导出 =============
export * from './websocket-config';
