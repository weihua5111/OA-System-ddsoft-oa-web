import { request } from '@/service/request';

/** 连接池实时指标（HikariCP） */
export interface SystemPoolMetric {
  type: string;
  poolName: string;
  active: number;
  idle: number;
  total: number;
  max: number;
  min: number;
  /** 等连接池的线程数；长期 > 0 说明连接不够用 */
  pending: number;
  usagePercent: number;
}

/** 数据库会话分布（pg_stat_activity，仅当前库） */
export interface SystemDbMetric {
  available: boolean;
  reason: string;
  total: number;
  active: number;
  idle: number;
  waiting: number;
}

export interface SystemJvmMetric {
  heapUsedMb: number;
  heapCommittedMb: number;
  heapMaxMb: number;
  nonHeapUsedMb: number;
  heapUsagePercent: number;
  pendingFinalization: number;
}

export interface SystemThreadMetric {
  live: number;
  peak: number;
  daemon: number;
  deadlocked: number;
}

export interface SystemGcMetric {
  count: number;
  timeMs: number;
  names: string[];
}

export interface SystemOsMetric {
  processors: number;
  /** 系统负载均值；Windows 不支持时后端返回 null */
  loadAverage: number | null;
  cpuLoadPercent: number;
  memoryTotalMb: number;
  memoryFreeMb: number;
}

/** GET /monitor/system/summary 的规范化返回体（数字已转成 number） */
export interface SystemSummary {
  app: string;
  timestamp: number;
  uptimeSeconds: number;
  javaVersion: string;
  pool: SystemPoolMetric;
  db: SystemDbMetric;
  jvm: SystemJvmMetric;
  threads: SystemThreadMetric;
  gc: SystemGcMetric;
  os: SystemOsMetric;
}

/** 后端把 Long/Double 统一序列化成字符串（全局 Jackson 配置），这里只用它做入参类型 */
type RawNum = number | string | null | undefined;

interface RawSummary {
  app: string;
  timestamp: RawNum;
  uptimeSeconds: RawNum;
  javaVersion: string;
  pool: Partial<
    Record<'type' | 'poolName' | 'active' | 'idle' | 'total' | 'max' | 'min' | 'pending' | 'usagePercent', RawNum>
  >;
  db: Partial<Record<'available' | 'reason' | 'total' | 'active' | 'idle' | 'waiting', RawNum | boolean | string>>;
  jvm: Partial<
    Record<
      'heapUsedMb' | 'heapCommittedMb' | 'heapMaxMb' | 'nonHeapUsedMb' | 'heapUsagePercent' | 'pendingFinalization',
      RawNum
    >
  >;
  threads: Partial<Record<'live' | 'peak' | 'daemon' | 'deadlocked', RawNum>>;
  gc: Partial<Record<'count' | 'timeMs', RawNum>> & { names?: string[] };
  os: Partial<Record<'processors' | 'loadAverage' | 'cpuLoadPercent' | 'memoryTotalMb' | 'memoryFreeMb', RawNum>>;
}

function num(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** 负载均值可能是 null / 负数（Windows 不支持），统一归一成 null 让页面显示 '-' */
function loadAverageOf(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/** 把后端返回的钱字符串化数值统一成 number，页面侧就不再关心序列化细节 */
function toSummary(raw: RawSummary): SystemSummary {
  const pool: NonNullable<RawSummary['pool']> = raw.pool ?? {};
  const db: NonNullable<RawSummary['db']> = raw.db ?? {};
  const jvm: NonNullable<RawSummary['jvm']> = raw.jvm ?? {};
  const threads: NonNullable<RawSummary['threads']> = raw.threads ?? {};
  const gc: NonNullable<RawSummary['gc']> = raw.gc ?? {};
  const os: NonNullable<RawSummary['os']> = raw.os ?? {};
  return {
    app: str(raw.app, 'FlowEngine'),
    timestamp: num(raw.timestamp),
    uptimeSeconds: num(raw.uptimeSeconds),
    javaVersion: str(raw.javaVersion, '-'),
    pool: {
      type: str(pool.type, 'unknown'),
      poolName: str(pool.poolName, '-'),
      active: num(pool.active),
      idle: num(pool.idle),
      total: num(pool.total),
      max: num(pool.max),
      min: num(pool.min),
      pending: num(pool.pending),
      usagePercent: num(pool.usagePercent)
    },
    db: {
      available: db.available !== false,
      reason: str(db.reason, ''),
      total: num(db.total),
      active: num(db.active),
      idle: num(db.idle),
      waiting: num(db.waiting)
    },
    jvm: {
      heapUsedMb: num(jvm.heapUsedMb),
      heapCommittedMb: num(jvm.heapCommittedMb),
      heapMaxMb: num(jvm.heapMaxMb),
      nonHeapUsedMb: num(jvm.nonHeapUsedMb),
      heapUsagePercent: num(jvm.heapUsagePercent),
      pendingFinalization: num(jvm.pendingFinalization)
    },
    threads: {
      live: num(threads.live),
      peak: num(threads.peak),
      daemon: num(threads.daemon),
      deadlocked: num(threads.deadlocked)
    },
    gc: {
      count: num(gc.count),
      timeMs: num(gc.timeMs),
      names: Array.isArray(gc.names) ? gc.names : []
    },
    os: {
      processors: num(os.processors),
      loadAverage: loadAverageOf(os.loadAverage),
      cpuLoadPercent: os.cpuLoadPercent == null ? -1 : num(os.cpuLoadPercent),
      memoryTotalMb: num(os.memoryTotalMb),
      memoryFreeMb: num(os.memoryFreeMb)
    }
  };
}

/**
 * 本项目运行态汇总。一次请求取全，避免多接口各自超时。
 * 数据来源：后端 JMX + HikariCP 池实例 + 一次 pg_stat_activity 查询。
 * 20261219-chenweihua：轮询接口关闭全局错误 toast，由页面内联告警展示，避免后端短暂故障时反复弹窗。
 */
export function getSystemSummary() {
  return request.get<RawSummary>('/monitor/system/summary', { skipGlobalError: true }).then(result => {
    const data = result.data ? toSummary(result.data) : null;
    return { ...result, data };
  });
}
