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

/** 分页列表（服务端按耗时倒序） */
export function fetchSlowLogList(params: SlowLogQuery) {
  return request<SlowLogPage>({
    url: '/monitor/slow/list',
    method: 'get',
    params
  });
}

/** 汇总卡片数据 */
export function fetchSlowLogSummary() {
  return request<SlowLogSummary>({
    url: '/monitor/slow/summary',
    method: 'get'
  });
}

/** 详情（含逐条 SQL 明细与根因） */
export function fetchSlowLogDetail(id: string) {
  return request<SlowLogRecord>({
    url: `/monitor/slow/detail/${id}`,
    method: 'get'
  });
}
