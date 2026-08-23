/**
 * 性能监控模块 - 类型定义
 * @description 系统性能监控相关类型定义
 */

// ============= 连接池相关类型 ==============

/** Druid连接池数据 */
export interface DruidPoolData {
  /** 最大连接数 */
  maxActive?: number;
  /** 活跃连接数 */
  activeCount?: number;
  /** 空闲连接数 */
  poolingCount?: number;
  /** 等待线程数 */
  waitThreadCount?: number;
  /** 连接获取次数 */
  connectCount?: number;
  /** 连接关闭次数 */
  closeCount?: number;
  /** 逻辑关闭连接次数 */
  logicCloseCount?: number;
  /** 物理关闭连接次数 */
  physicCloseCount?: number;
  /** 连接错误次数 */
  errorCount?: number;
  /** 启用状态 */
  enable?: boolean;
}

/** HikariCP连接池数据（Actuator） */
export interface HikariPoolData {
  /** 活跃连接数 */
  active?: number;
  /** 空闲连接数 */
  idle?: number;
  /** 总连接数 */
  total?: number;
  /** 最大连接数 */
  max?: number;
  /** 最小空闲连接 */
  min?: number;
  /** 等待线程数 */
  pending?: number;
  /** 活跃连接使用率 */
  activeUsage?: number;
  /** 连接超时次数 */
  connectionTimeout?: number;
  /** 连接创建次数 */
  connectionCreation?: number;
  /** 连接释放次数 */
  connectionRelease?: number;
}

/** 连接池配置信息 */
export interface PoolConfig {
  /** 最大连接数 */
  maxActive?: number;
  /** 最小空闲连接 */
  minIdle?: number;
  /** 初始连接数 */
  initialSize?: number;
  /** 最大等待时间（ms） */
  maxWait?: number;
  /** 连接池类型 */
  poolType?: 'druid' | 'hikari';
}

// ============= 线程池相关类型 ==============

/** JVM线程数据 */
export interface JvmThreadData {
  /** 当前线程数 */
  threadCount?: number;
  /** 峰值线程数 */
  peakThreadCount?: number;
  /** 守护线程数 */
  daemonThreadCount?: number;
  /** 活跃线程数 */
  activeThreadCount?: number;
  /** 核心线程数 */
  corePoolSize?: number;
  /** 最大线程数 */
  maximumPoolSize?: number;
  /** 队列任务数 */
  queueSize?: number;
  /** 已完成任务数 */
  completedTaskCount?: number;
  /** 总任务数 */
  taskCount?: number;
}

// ============= 内存相关类型 =============

/** JVM内存数据 */
export interface JvmMemoryData {
  /** 堆内存最大阀值 */
  heapMemoryMax?: number;
  /** 堆内存已使用 */
  heapMemoryUsed?: number;
  /** 堆内存已提交 */
  heapMemoryCommitted?: number;
  /** 非堆内存最大阀值 */
  nonHeapMemoryMax?: number;
  /** 非堆内存已使用 */
  nonHeapMemoryUsed?: number;
  /** 非堆内存已提交 */
  nonHeapMemoryCommitted?: number;
  /** 老年代使用率 */
  oldGenUsage?: number;
  /** 元空间使用率 */
  metaspaceUsage?: number;
  /** Young区使用率 */
  youngGenUsage?: number;
  /** 上次GC时间 */
  lastGCTime?: string;
}

// ============= GC相关类型 =============

/** GC数据 */
export interface GcData {
  /** Young GC次数 */
  youngGCCount?: number;
  /** Young GC时间（ms） */
  youngGCTime?: number;
  /** Full GC次数 */
  fullGCCount?: number;
  /** Full GC时间（ms） */
  fullGCTime?: number;
  /** GC总时间 */
  totalGCTime?: number;
  /** 上次GC时间 */
  lastGCTime?: string;
  /** 上次GC类型 */
  lastGCType?: string;
}

// ============= 健康检查相关类型 =============

/** 健康检查数据 */
export interface HealthData {
  /** 整体状态 */
  status?: 'UP' | 'DOWN' | 'UNKNOWN' | 'OUT_OF_SERVICE';
  /** 组件状态 */
  components?: {
    /** 数据库状态 */
    db?: ComponentHealth;
    /** 磁盘状态 */
    diskSpace?: ComponentHealth;
    /** 内存状态 */
    memory?: ComponentHealth;
    /** 自定义检查 */
    custom?: ComponentHealth;
    [key: string]: ComponentHealth | undefined;
  };
}

/** 单个组件健康状态 */
export interface ComponentHealth {
  status?: string;
  details?: Record<string, unknown>;
}

// ============= 慢查询相关类型 =============

/** 慢SQL记录 */
export interface SlowSqlRecord {
  /** 执行时间 */
  executeTime?: number;
  /** SQL语句 */
  sql?: string;
  /** 执行次数 */
  executeCount?: number;
  /** 平均执行时间 */
  avgTime?: number;
  /** 最大执行时间 */
  maxTime?: number;
  /** 错误次数 */
  errorCount?: number;
  /** 数据源名称 */
  dataSource?: string;
}

// ============= 系统性能数据 =============

/** 系统性能数据（统一格式） */
export interface SystemPerformanceData {
  /** 系统名称 */
  system: 'flowsvc' | 'srjeeping';
  /** 数据类型 */
  type: 'actuator' | 'druid';
  /** 时间戳 */
  timestamp: number;
  /** 连接池数据 */
  poolData?: DruidPoolData | HikariPoolData;
  /** 线程池数据 */
  threadData?: JvmThreadData;
  /** 内存数据 */
  memoryData?: JvmMemoryData;
  /** GC数据 */
  gcData?: GcData;
  /** 健康状态 */
  healthData?: HealthData;
  /** 慢SQL列表 */
  slowSqlList?: SlowSqlRecord[];
}

// ============= 健康库评分 =============

/** 健康库评分结果 */
export interface HealthScore {
  /** 总分(0-100) */
  score: number;
  /** 健康等级 */
  level: 'excellent' | 'good' | 'normal' | 'poor' | 'danger';
  /** 各维度评分 */
  dimensions: {
    /** 连接池评分 */
    poolScore: number;
    /** 内存评分 */
    memoryScore: number;
    /** GC评分 */
    gcScore: number;
    /** 健康状态评分 */
    healthScore: number;
  };
}

/** 健康等级映射 */
export const HEALTH_LEVEL_MAP: Record<string, { label: string; color: string; type: string }> = {
  excellent: { label: '优秀', color: '#52c41a', type: 'success' },
  good: { label: '良好', color: '#1890ff', type: 'info' },
  normal: { label: '一般', color: '#faad14', type: 'warning' },
  poor: { label: '较差', color: '#fa8c16', type: 'warning' },
  danger: { label: '危险', color: '#ff4d4f', type: 'error' }
};

// ============= 操作日志 =============

/** 操作日志记录 */
export interface OperationLog {
  /** 日志ID */
  id: string;
  /** 操作时间 */
  time: number;
  /** 系统名称 */
  system: string;
  /** 操作类型 */
  operation: string;
  /** 操作结果 */
  result: string;
  /** 状态 */
  status: 'success' | 'warning' | 'error' | 'info';
}

// ============= 自动优化配置 =============

/** 自动优化配置 */
export interface AutoOptimizeConfig {
  /** 是否启用 */
  enabled: boolean;
  /** 检查间隔（ms） */
  interval: number;
  /** 连接池使用率阈值（%） */
  threshold: number;
}

/** 检查间隔选项 */
export const CHECK_INTERVAL_OPTIONS = [
  { label: '1分钟', value: 60000 },
  { label: '5分钟', value: 300000 },
  { label: '10分钟', value: 600000 },
  { label: '30分钟', value: 1800000 }
] as const;

/** 阈值范围 */
export const THRESHOLD_RANGE = {
  min: 50,
  max: 95,
  default: 80
} as const;

// ============= 图表数据 =============

/** 历史数据点 */
export interface HistoryDataPoint {
  /** 时间标签 */
  time: string;
  /** 数值 */
  value: number;
}

/** 图表配置 */
export interface ChartConfig {
  /** 标签 */
  labels: string[];
  /** 数据集 */
  datasets: ChartDataset[];
}

/** 图表数据集 */
export interface ChartDataset {
  /** 数据标签 */
  label: string;
  /** 数据 */
  data: number[];
  /** 边框颜色 */
  borderColor?: string;
  /** 背景颜色 */
  backgroundColor?: string;
  /** 填充 */
  fill?: boolean;
  /** 平滑度 */
  tension?: number;
}

// ============= API响应 =============

/** Druid API响应 */
export interface DruidApiResponse {
  /** 状态码 */
  Status?: number;
  /** 消息 */
  Message?: string;
  /** 数据内容 */
  Content?: DruidPoolData[];
};

/** Actuator指标响应 */
export interface ActuatorMetricResponse {
  /** 名称 */
  name?: string;
  /** 描述 */
  description?: string;
  /** 基础单位 */
  baseUnit?: string;
  /** 测量值 */
  measurements?: Array<{
    statistic: string;
    value: number;
  }>;
  /** 可用标签 */
  availableTags?: Array<{
    tag: string;
    values: string[];
  }>;
}
