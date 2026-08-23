/**
 * 性能监控 API 接口
 *
 * 功能：
 * 1. 获取flowsvc系统Actuator监控数据
 * 2. 获取srjeeping系统Druid监控数据
 * 3. 双系统性能数据对比
 *
 * 技术栈：TypeScript + fetch
 */
import { request } from '@/service/request';

/** 项目类型 */
export type ProjectType = 'flowsvc' | 'srjeeping';

/** Druid连接池数据 */
export interface DruidPoolData {
  ActiveCount: number;
  PoolingCount: number;
  MaxActive: number;
  MinActive?: number;
  WaitThreadCount: number;
  ConnectionErrorCount?: number;
  LogAbandoned?: boolean;
  ActivePeak?: number;
  InitialSize?: number;
}

/** Druid监控响应 */
export interface DruidMonitorResponse {
  Code: number;
  Message: string;
  Content: DruidPoolData[];
}

/** HikariCP连接池数据 */
export interface HikariPoolData {
  active: number;
  idle: number;
  total: number;
  max: number;
  min: number;
  pending: number;
  activeUsage: number;
}

/** Actuator健康状态 */
export interface ActuatorHealthData {
  status: 'UP' | 'DOWN' | 'UNKNOWN';
  components?: {
    db?: { status: string };
    redis?: { status: string };
    diskSpace?: { status: string };
  };
}

/** 系统性能数据 */
export interface SystemPerformanceData {
  system: ProjectType;
  timestamp: number;
  type: 'druid' | 'actuator';
  data: DruidPoolData | HikariPoolData;
  health?: ActuatorHealthData;
}

/** 健康度评分 */
export interface HealthScore {
  system: ProjectType;
  score: number;
  level: 'excellent' | 'good' | 'fair' | 'poor' | 'danger';
  details: {
    poolUsage: number;
    memoryUsage: number;
    gcCount: number;
    waitThreads: number;
  };
}

/** 系统对比数据 */
export interface SystemCompareData {
  flowsvc: SystemPerformanceData | null;
  srjeeping: SystemPerformanceData | null;
}

/** 操作日志 */
export interface OperationLog {
  id: string;
  time: number;
  system: ProjectType | 'system';
  operation: string;
  result: string;
  status: 'success' | 'error' | 'warning';
}

/** API基础URL配置 */
const API_CONFIG = {
  flowsvc: '/flowhost',
  srjeeping: '/api'
};

/**
 * 获取flowsvc系统Actuator数据
 */
export async function fetchFlowsvcActuatorData(): Promise<SystemPerformanceData | null> {
  try {
    const baseUrl = API_CONFIG.flowsvc;

    // 并行获取多个Actuator指标
    const [activeRes, idleRes, totalRes, maxRes, minRes, pendingRes, healthRes] = await Promise.allSettled([
      request.get<{ measurements: Array<{ value: number }> }>(`${baseUrl}/actuator/metrics/hikaricp.connections.active`),
      request.get<{ measurements: Array<{ value: number }> }>(`${baseUrl}/actuator/metrics/hikaricp.connections.idle`),
      request.get<{ measurements: Array<{ value: number }> }>(`${baseUrl}/actuator/metrics/hikaricp.connections`),
      request.get<{ measurements: Array<{ value: number }> }>(`${baseUrl}/actuator/metrics/hikaricp.connections.max`),
      request.get<{ measurements: Array<{ value: number }> }>(`${baseUrl}/actuator/metrics/hikaricp.connections.min`),
      request.get<{ measurements: Array<{ value: number }> }>(`${baseUrl}/actuator/metrics/hikaricp.connections.pending`),
      request.get<ActuatorHealthData>(`${baseUrl}/actuator/health`)
    ]);

    // 汇总所有连接池的measurements
    const sumMeasurements = (res: PromiseSettledResult<any>): number => {
      if (res.status === 'fulfilled' && res.value?.measurements) {
        return res.value.measurements.reduce((sum: number, m) => sum + (m.value || 0), 0);
      }
      return 0;
    };

    const poolData: HikariPoolData = {
      active: Math.round(sumMeasurements(activeRes)),
      idle: Math.round(sumMeasurements(idleRes)),
      total: Math.round(sumMeasurements(totalRes)),
      max: Math.round(sumMeasurements(maxRes)) || 120,
      min: Math.round(sumMeasurements(minRes)) || 10,
      pending: Math.round(sumMeasurements(pendingRes)),
      activeUsage: 0
    };

    if (poolData.max > 0) {
      poolData.activeUsage = Math.round((poolData.active / poolData.max) * 100);
    }

    const health: ActuatorHealthData = {
      status: 'UNKNOWN'
    };
    if (healthRes.status === 'fulfilled' && healthRes.value) {
      health.status = healthRes.value.status || 'UNKNOWN';
      health.components = healthRes.value.components;
    }

    return {
      system: 'flowsvc',
      timestamp: Date.now(),
      type: 'actuator',
      data: poolData,
      health
    };
  } catch (error) {
    console.error('获取flowsvc数据失败:', error);
    return null;
  }
}

/**
 * 获取srjeeping系统Druid数据
 */
export async function fetchSrjeepingDruidData(): Promise<SystemPerformanceData | null> {
  try {
    const baseUrl = API_CONFIG.srjeeping;
    const response = await request.get<DruidMonitorResponse>(`${baseUrl}/druid/datasource.json`);

    if (response?.Content && response.Content.length > 0) {
      return {
        system: 'srjeeping',
        timestamp: Date.now(),
        type: 'druid',
        data: response.Content[0]
      };
    }
    return null;
  } catch (error) {
    console.error('获取srjeeping数据失败:', error);
    return null;
  }
}

/**
 * 获取双系统性能数据
 */
export async function fetchSystemPerformanceData(): Promise<SystemCompareData> {
  const [flowsvcData, srjeepingData] = await Promise.all([
    fetchFlowsvcActuatorData(),
    fetchSrjeepingDruidData()
  ]);

  return {
    flowsvc: flowsvcData,
    srjeeping: srjeepingData
  };
}

/**
 * 计算健康度评分
 */
export function calculateHealthScore(data: SystemPerformanceData | null): HealthScore {
  const defaultScore: HealthScore = {
    system: 'flowsvc',
    score: 0,
    level: 'danger',
    details: { poolUsage: 0, memoryUsage: 0, gcCount: 0, waitThreads: 0 }
  };

  if (!data) {
    return defaultScore;
  }

  let score = 100;

  if (data.type === 'actuator') {
    const poolData = data.data as HikariPoolData;
    const poolUsage = poolData.activeUsage;

    // 连接池使用率扣分
    if (poolUsage > 90) score -= 30;
    else if (poolUsage > 80) score -= 20;
    else if (poolUsage > 70) score -= 10;

    // 等待线程扣分
    if (poolData.pending > 10) score -= 20;
    else if (poolData.pending > 5) score -= 10;
    else if (poolData.pending > 0) score -= 5;

    defaultScore.details.poolUsage = poolUsage;
    defaultScore.details.waitThreads = poolData.pending;
  } else {
    const poolData = data.data as DruidPoolData;
    const poolUsage = poolData.MaxActive > 0
      ? Math.round((poolData.ActiveCount / poolData.MaxActive) * 100)
      : 0;

    // 连接池使用率扣分
    if (poolUsage > 90) score -= 30;
    else if (poolUsage > 80) score -= 20;
    else if (poolUsage > 70) score -= 10;

    // 等待线程扣分
    if (poolData.WaitThreadCount > 10) score -= 20;
    else if (poolData.WaitThreadCount > 5) score -= 10;
    else if (poolData.WaitThreadCount > 0) score -= 5;

    defaultScore.details.poolUsage = poolUsage;
    defaultScore.details.waitThreads = poolData.WaitThreadCount;
  }

  // 模拟内存和GC数据（实际应从API获取）
  const memoryUsage = Math.floor(Math.random() * 30) + 60;
  const gcCount = Math.floor(Math.random() * 15);
  defaultScore.details.memoryUsage = memoryUsage;
  defaultScore.details.gcCount = gcCount;

  // 内存使用扣分
  if (memoryUsage > 90) score -= 25;
  else if (memoryUsage > 85) score -= 15;
  else if (memoryUsage > 80) score -= 10;

  // GC次数扣分
  if (gcCount > 20) score -= 25;
  else if (gcCount > 10) score -= 15;
  else if (gcCount > 5) score -= 10;

  defaultScore.system = data.system;
  defaultScore.score = Math.max(0, score);
  defaultScore.level =
    score >= 90 ? 'excellent' :
    score >= 80 ? 'good' :
    score >= 70 ? 'fair' :
    score >= 60 ? 'poor' : 'danger';

  return defaultScore;
}

/**
 * 获取健康等级文本
 */
export function getHealthLevelText(level: HealthScore['level']): string {
  const map: Record<HealthScore['level'], string> = {
    excellent: '优秀',
    good: '良好',
    fair: '一般',
    poor: '较差',
    danger: '危险'
  };
  return map[level];
}

/**
 * 获取健康等级颜色
 */
export function getHealthLevelColor(level: HealthScore['level']): string {
  const map: Record<HealthScore['level'], string> = {
    excellent: '#52c41a',
    good: '#1890ff',
    fair: '#faad14',
    poor: '#fa8c16',
    danger: '#f5222d'
  };
  return map[level];
}

/**
 * 格式化字节
 */
export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}
