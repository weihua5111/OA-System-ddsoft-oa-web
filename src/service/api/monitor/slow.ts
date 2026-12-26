/**
 * 慢接口 / 慢SQL 监控 - API
 * 20261117-chenweihua
 *
 * 后端固定按 total_ms 倒序返回，前端不再传排序参数。
 */
import { request } from '@/service/request';

/** 记录类型：REQUEST=接口整体，SQL=无HTTP上下文的慢SQL，CLIENT_TIMEOUT=浏览器超时上报 */
export type SlowLogType = 'REQUEST' | 'SQL' | 'CLIENT_TIMEOUT';

/** 单条慢SQL明细 */
export interface SlowSqlDetail {
  /** 耗时（ms） */
  durationMs?: number;
  /** 返回/影响行数，-1 表示未知 */
  rows?: number;
  /** Mapper 方法（namespace.method） */
  mapper?: string;
  /** SQL 文本（空白已压缩，超长截断） */
  sql?: string;
  /** 是否执行失败 */
  failed?: boolean;
}

/** 慢日志记录 */
export interface SlowLogRecord {
  id?: string;
  logType?: SlowLogType;
  traceId?: string;
  uri?: string;
  httpMethod?: string;
  statusCode?: number | null;
  userId?: string | null;
  username?: string | null;
  clientIp?: string | null;
  /** 命中方法：Controller类名.方法名 */
  handler?: string | null;
  /** 总耗时（ms） */
  totalMs?: number;
  /** SQL 累计耗时（ms） */
  sqlMs?: number;
  /** 非 SQL 耗时（ms） */
  otherMs?: number;
  /** 请求内 SQL 条数 */
  sqlCount?: number;
  /** 最慢单条 SQL 耗时（ms） */
  slowestSqlMs?: number;
  /** 最慢 SQL 所属 Mapper */
  slowestMapper?: string | null;
  /** 最慢 SQL 文本 */
  slowestSql?: string | null;
  /** 后端自动推定的根因 */
  rootCause?: string | null;
  /** SQL 明细原始文本 */
  sqlDetail?: string | null;
  createTime?: string;
  /** 解析后的 SQL 明细（详情接口返回） */
  details?: SlowSqlDetail[];
}

/** 查询条件 */
export interface SlowLogQuery {
  pageNum?: number;
  pageSize?: number;
  /** REQUEST / SQL */
  logType?: SlowLogType | null;
  /** 最小耗时（ms） */
  minMs?: number | null;
  /** 请求内 SQL 条数精确匹配（0=零 SQL 慢接口） */
  sqlCount?: number | null;
  /** 接口/Mapper 关键字 */
  keyword?: string | null;
  /** 用户关键字 */
  username?: string | null;
  /** traceId 精确匹配 */
  traceId?: string | null;
  /** 开始时间 yyyy-MM-dd HH:mm:ss */
  beginTime?: string | null;
  /** 结束时间 yyyy-MM-dd HH:mm:ss */
  endTime?: string | null;
}

/** 分页响应 */
export interface SlowLogPage {
  rows: SlowLogRecord[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 汇总统计 */
export interface SlowLogSummary {
  total: number;
  maxMs: number;
  requestCount: number;
  sqlCount: number;
  noSqlRequestCount: number;
  clientTimeoutCount: number;
}

/** 时间范围参数：两个都可选，格式 yyyy-MM-dd HH:mm:ss；都不传时后端走全量口径 */
export interface SlowLogRangeParams {
  /** 开始时间 yyyy-MM-dd HH:mm:ss */
  beginTime?: string | null;
  /** 结束时间 yyyy-MM-dd HH:mm:ss */
  endTime?: string | null;
}

/**
 * 按接口聚合的慢请求条目（GET /monitor/slow/top）
 * 契约字段固定，但 Long 可能以字符串序列化，这里统一按可空 + number/string 做防御式读取。
 */
export interface SlowEndpointTopItem {
  uri?: string | null;
  handler?: string | null;
  count?: number | string | null;
  maxMs?: number | string | null;
  avgMs?: number | string | null;
  avgSqlMs?: number | string | null;
  noSqlCount?: number | string | null;
  lastTime?: string | null;
}

/** 按接口聚合查询参数：limit 默认 10，上限 50 */
export interface SlowLogTopQuery extends SlowLogRangeParams {
  limit?: number | null;
}

/** 采集自检（GET /monitor/slow/self-check）：原有字段之外新增丢弃计数与告警配置 */
export interface SlowLogSelfCheck {
  /** 慢日志队列丢弃累计条数 */
  droppedCount?: number | string | null;
  /** 慢请求告警是否开启 */
  alertEnabled?: boolean | string | number | null;
  /** 慢请求告警阈值（ms） */
  alertThresholdMs?: number | string | null;
  [key: string]: unknown;
}

/**
 * JVM 停顿记录（GET /monitor/slow/jvm-pause）
 * 后端字段名尚未最终确定：页面按候选字段名防御式读取，拿不到就显示 '-'，不能因字段缺失整页报错。
 */
export interface JvmPauseRecord {
  id?: string | number | null;
  gcName?: string | null;
  gcCause?: string | null;
  cause?: string | null;
  reason?: string | null;
  pauseMs?: number | string | null;
  durationMs?: number | string | null;
  startTime?: string | null;
  time?: string | null;
  createTime?: string | null;
  [key: string]: unknown;
}

/** JVM 停顿汇总（GET /monitor/slow/jvm-pause/summary）：字段名同样未最终确定 */
export interface JvmPauseSummary {
  total?: number | string | null;
  maxPauseMs?: number | string | null;
  avgPauseMs?: number | string | null;
  maxMs?: number | string | null;
  avgMs?: number | string | null;
  [key: string]: unknown;
}

/** JVM 停顿查询参数：limit 默认 50，上限 200 */
export interface JvmPauseQuery extends SlowLogRangeParams {
  limit?: number | null;
}

/** 只把有值的时间参数传给后端：都不传时不下发参数，保证全量口径与原来一致 */
function pickRangeParams(params?: SlowLogRangeParams): SlowLogRangeParams | undefined {
  const query: SlowLogRangeParams = {};
  if (params?.beginTime) query.beginTime = params.beginTime;
  if (params?.endTime) query.endTime = params.endTime;
  return Object.keys(query).length > 0 ? query : undefined;
}

/** 分页列表（服务端按耗时倒序） */
export function fetchSlowLogList(params: SlowLogQuery) {
  return request<SlowLogPage>({
    url: '/monitor/slow/list',
    method: 'get',
    params
  });
}

/** 汇总卡片数据（beginTime/endTime 可选，都不传时与原行为一致） */
export function fetchSlowLogSummary(params?: SlowLogRangeParams) {
  return request<SlowLogSummary>({
    url: '/monitor/slow/summary',
    method: 'get',
    params: pickRangeParams(params)
  });
}

/** 按接口聚合排行（服务端固定按 count DESC, maxMs DESC 排序） */
export function fetchSlowLogTop(params?: SlowLogTopQuery) {
  // beginTime/endTime 为可选且允许 null，query 类型需容纳 null（axios 序列化时按原样处理）
  const query: Record<string, string | number | null | undefined> = { ...(pickRangeParams(params) ?? {}) };
  if (params?.limit !== null && params?.limit !== undefined) query.limit = params.limit;
  return request<SlowEndpointTopItem[]>({
    url: '/monitor/slow/top',
    method: 'get',
    params: Object.keys(query).length > 0 ? query : undefined
  });
}

/** 采集自检（队列丢弃计数、告警开关与阈值） */
export function fetchSlowLogSelfCheck() {
  return request<SlowLogSelfCheck>({
    url: '/monitor/slow/self-check',
    method: 'get'
  });
}

/** JVM 停顿列表（GC pause） */
export function fetchJvmPauseList(params?: JvmPauseQuery) {
  const query: Record<string, string | number | null | undefined> = { ...(pickRangeParams(params) ?? {}) };
  if (params?.limit !== null && params?.limit !== undefined) query.limit = params.limit;
  return request<JvmPauseRecord[]>({
    url: '/monitor/slow/jvm-pause',
    method: 'get',
    params: Object.keys(query).length > 0 ? query : undefined
  });
}

/** JVM 停顿汇总（总条数 / 最大停顿 / 平均停顿） */
export function fetchJvmPauseSummary(params?: SlowLogRangeParams) {
  return request<JvmPauseSummary>({
    url: '/monitor/slow/jvm-pause/summary',
    method: 'get',
    params: pickRangeParams(params)
  });
}

/** 详情（含逐条 SQL 明细与根因） */
export function fetchSlowLogDetail(id: string) {
  return request<SlowLogRecord>({
    url: `/monitor/slow/detail/${id}`,
    method: 'get'
  });
}
