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
  loadAverage: number;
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

function str(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback;
}

/** 把后端返回的钱字符串化数值统一成 number，页面侧就不再关心序列化细节 */
function toSummary(raw: RawSummary): SystemSummary {
  return {
    app: str(raw.app, 'FlowEngine'),
    timestamp: num(raw.timestamp),
    uptimeSeconds: num(raw.uptimeSeconds),
    javaVersion: str(raw.javaVersion, '-'),
    pool: {
      type: str(raw.pool.type, 'unknown'),
      poolName: str(raw.pool.poolName, '-'),
      active: num(raw.pool.active),
      idle: num(raw.pool.idle),
      total: num(raw.pool.total),
      max: num(raw.pool.max),
      min: num(raw.pool.min),
      pending: num(raw.pool.pending),
      usagePercent: num(raw.pool.usagePercent)
    },
    db: {
      available: raw.db.available !== false,
      reason: str(raw.db.reason, ''),
      total: num(raw.db.total),
      active: num(raw.db.active),
      idle: num(raw.db.idle),
      waiting: num(raw.db.waiting)
    },
    jvm: {
      heapUsedMb: num(raw.jvm.heapUsedMb),
      heapCommittedMb: num(raw.jvm.heapCommittedMb),
      heapMaxMb: num(raw.jvm.heapMaxMb),
      nonHeapUsedMb: num(raw.jvm.nonHeapUsedMb),
      heapUsagePercent: num(raw.jvm.heapUsagePercent),
      pendingFinalization: num(raw.jvm.pendingFinalization)
    },
    threads: {
      live: num(raw.threads.live),
      peak: num(raw.threads.peak),
      daemon: num(raw.threads.daemon),
      deadlocked: num(raw.threads.deadlocked)
    },
    gc: {
      count: num(raw.gc.count),
      timeMs: num(raw.gc.timeMs),
      names: raw.gc.names ?? []
    },
    os: {
      processors: num(raw.os.processors),
      loadAverage: num(raw.os.loadAverage),
      cpuLoadPercent: num(raw.os.cpuLoadPercent),
      memoryTotalMb: num(raw.os.memoryTotalMb),
      memoryFreeMb: num(raw.os.memoryFreeMb)
    }
  };
}

/**
 * 本项目运行态汇总。一次请求取全，避免多接口各自超时。
 * 数据来源：后端 JMX + HikariCP 池实例 + 一次 pg_stat_activity 查询。
 */
export function getSystemSummary() {
  return request.get<RawSummary>('/monitor/system/summary').then(result => {
    const data = result.data ? toSummary(result.data) : null;
    return { ...result, data };
  });
}
