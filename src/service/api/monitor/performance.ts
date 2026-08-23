/**
 * 性能监控模块 - API接口
 * @description 系统性能监控相关API接口
 */
import { request } from '@/service/request';
import type {
  DruidPoolData,
  HikariPoolData,
  JvmMemoryData,
  JvmThreadData,
  GcData,
  HealthData,
  SlowSqlRecord,
  DruidApiResponse,
  ActuatorMetricResponse
} from './performance-types';

// ============= Druid监控API =============

/**
 * 获取Druid连接池数据
 */
export function fetchDruidPoolData() {
  return request<DruidApiResponse>({
    url: '/druid/datasource.json',
    method: 'get'
  });
}

/**
 * 获取Druid基础信息(JVM线程、内存等)
 */
export function fetchDruidBasicInfo() {
  return request<{
    /** 线程数 */
    ThreadCount?: number;
    /** 峰值线程数 */
    PeakThreadCount?: number;
    /** 守护线程数 */
    DaemonThreadCount?: number;
    /** 最大内存 */
    MemoryMax?: number;
    /** 已用内存 */
    MemoryUsed?: number;
    /** 已提交内存 */
    MemoryCommitted?: number;
  }>({
    url: '/druid/basic.json',
    method: 'get'
  });
}

/**
 * 获取Druid SQL监控数据
 */
export function fetchDruidSqlData() {
  return request<{
    Status?: number;
    Message?: string;
    Content?: Array<{
      SQL?: string;
      ExecuteCount?: number;
      ErrorCount?: number;
      TotalTime?: number;
      MaxTimespan?: number;
      AvgTimespan?: number;
      InTransactionCount?: number;
      ExecRelyDataSource?: number;
      DataSource?: string;
    }>;
  }>({
    url: '/druid/sql.json',
    method: 'get'
  });
}

/**
 * 获取Druid连接池状态信息
 */
export function fetchDruidPoolingData() {
  return request<{
    Content?: Array<{
      poolingCount?: number;
      activeCount?: number;
      poolingPeak?: number;
    }>;
  }>({
    url: '/druid/pooling.json',
    method: 'get'
  });
}

// ============= Actuator监控API =============

/**
 * 获取HikariCP连接池指标
 * @param metric 指标名称
 */
export function fetchHikariMetric(metric: string) {
  return request<ActuatorMetricResponse>({
    url: `/actuator/metrics/hikaricp.connections.${metric}`,
    method: 'get'
  });
}

/**
 * 获取健康检查信息
 */
export function fetchActuatorHealth() {
  return request<HealthData>({
    url: '/actuator/health',
    method: 'get'
  });
}

/**
 * 获取JVM内存指标
 */
export function fetchJvmMemoryMetric() {
  return request<ActuatorMetricResponse>({
    url: '/actuator/metrics/jvm.memory.used',
    method: 'get'
  });
}

/**
 * 获取JVM GC指标
 */
export function fetchJvmGcMetric() {
  return request<ActuatorMetricResponse>({
    url: '/actuator/metrics/jvm.gc.pause',
    method: 'get'
  });
}

/**
 * 获取系统信息
 */
export function fetchSystemInfo() {
  return request<{
    osName?: string;
    osVersion?: string;
    osArch?: string;
    availableProcessors?: number;
    systemLoadAverage?: number;
  }>({
    url: '/actuator/metrics/system.cpu.count',
    method: 'get'
  });
}

// ============= 操作API =============

/**
 * 清理Druid连接池
 */
export function fetchShrinkDruidPool() {
  return request<void>({
    url: '/druid/datasource.json',
    method: 'post',
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

/**
 * 触发GC
 */
export function fetchTriggerGC() {
  return request<void>({
    url: '/actuator/gc',
    method: 'post'
  });
}

/**
 * 执行健康检查
 */
export function fetchHealthCheck() {
  return request<HealthData>({
    url: '/health/check',
    method: 'get'
  });
}

/**
 * 执行连接泄漏检查
 */
export function fetchLeakCheck() {
  return request<void>({
    url: '/druid/leak',
    method: 'post'
  });
}

// ============= 辅助函数 =============

/**
 * 汇总所有连接池的measurements
 */
export function sumMeasurements(measurements: ActuatorMetricResponse['measurements']): number {
  if (!measurements || !Array.isArray(measurements)) {
    return 0;
  }
  return measurements.reduce((sum, m) => sum + (m.value || 0), 0);
}

/**
 * 格式化字节大小
 */
export function formatBytes(bytes: number | undefined): string {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

/**
 * 获取连接池使用率
 */
export function getPoolUsage(
  poolData: DruidPoolData | HikariPoolData,
  poolType: 'druid' | 'hikari'
): number {
  if (poolType === 'druid') {
    const druidData = poolData as DruidPoolData;
    if (!druidData.maxActive) return 0;
    return Math.round(((druidData.activeCount || 0) / druidData.maxActive) * 100);
  } else {
    const hikariData = poolData as HikariPoolData;
    if (!hikariData.max) return 0;
    return Math.round(((hikariData.active || 0) / hikariData.max) * 100);
  }
}

/**
 * 计算可能的泄漏连接数
 */
export function getLeakCount(poolData: DruidPoolData): number {
  const connect = poolData.connectCount || 0;
  const close = poolData.closeCount || 0;
  const active = poolData.activeCount || 0;
  return Math.max(0, connect - close - active);
}

/**
 * 计算健康库评分
 */
export function calculateHealthScore(
  poolUsage: number,
  memoryUsage: number,
  fullGCCount: number,
  healthStatus: string
): { score: number; level: 'excellent' | 'good' | 'normal' | 'poor' | 'danger' } {
  let score = 100;

  // 连接池使用率扣分
  if (poolUsage > 90) {
    score -= 30;
  } else if (poolUsage > 80) {
    score -= 20;
  } else if (poolUsage > 70) {
    score -= 10;
  }

  // 内存使用率扣分
  if (memoryUsage > 90) {
    score -= 25;
  } else if (memoryUsage > 85) {
    score -= 15;
  } else if (memoryUsage > 80) {
    score -= 10;
  }

  // Full GC次数扣分
  if (fullGCCount > 20) {
    score -= 25;
  } else if (fullGCCount > 10) {
    score -= 15;
  } else if (fullGCCount > 5) {
    score -= 10;
  }

  // 健康状态扣分
  if (healthStatus !== 'UP') {
    score -= 20;
  }

  const finalScore = Math.max(0, score);

  let level: 'excellent' | 'good' | 'normal' | 'poor' | 'danger';
  if (finalScore >= 90) {
    level = 'excellent';
  } else if (finalScore >= 80) {
    level = 'good';
  } else if (finalScore >= 70) {
    level = 'normal';
  } else if (finalScore >= 60) {
    level = 'poor';
  } else {
    level = 'danger';
  }

  return { score: finalScore, level };
}

// ============= 类型导出 =============

export type {
  DruidPoolData,
  HikariPoolData,
  JvmMemoryData,
  JvmThreadData,
  GcData,
  HealthData,
  SlowSqlRecord
};
