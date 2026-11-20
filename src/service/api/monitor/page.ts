/**
 * 慢页面监控 - API
 * 20261118-chenweihua
 *
 * 口径：一条记录 = 一次页面访问（不是一次接口请求）。
 * 后端固定按页面总耗时 total_ms 倒序返回，前端不再传排序参数。
 */
import { request } from '@/service/request';

/** 页面耗时记录 */
export interface PageMetricRecord {
  /** 后端 Long 序列化为字符串，避免 JS 精度丢失 */
  id?: string;
  /** 页面路由，如 /system/user */
  pagePath?: string;
  pageTitle?: string | null;
  userId?: string | null;
  username?: string | null;
  clientIp?: string | null;
  /** 页面墙上时间（路由切换 → 网络静默） */
  totalMs?: number;
  /** 本次页面发出的接口请求数 */
  requestCount?: number;
  /** 浏览器排队合计：requestStart - startTime，同域连接被占满时最明显 */
  queueMs?: number;
  /** 等待首字节合计：responseStart - requestStart */
  ttfbMs?: number;
  /** 下载响应合计：responseEnd - responseStart */
  downloadMs?: number;
  /** 最慢的那条请求 */
  slowestUri?: string | null;
  slowestMs?: number;
  /** 最慢请求三段拆分，如「排队 320ms / 等待 150ms / 下载 40ms」 */
  slowestBreakdown?: string | null;
  /** 接口明细原始文本：每行「耗时\t排队\t等待\t下载\tURI」 */
  requestDetail?: string | null;
  device?: string | null;
  viewport?: string | null;
  createTime?: string;
}

/** 查询条件 */
export interface PageMetricQuery {
  pageNum?: number;
  pageSize?: number;
  /** 页面路径 / 标题关键字 */
  keyword?: string | null;
  /** 用户关键字 */
  username?: string | null;
  /** 最小页面耗时（ms） */
  minMs?: number | null;
  /** yyyy-MM-dd HH:mm:ss */
  beginTime?: string | null;
  endTime?: string | null;
}

/** 分页响应 */
export interface PageMetricPage {
  rows: PageMetricRecord[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 汇总统计 */
export interface PageMetricSummary {
  total: number;
  maxMs: number;
  avgMs: number;
  /** 排队时间占页面时长 ≥40% 的条数：占比高说明卡在浏览器连接排队，不是后端慢 */
  queueHeavyCount: number;
}

/** 分页列表（服务端按页面总耗时倒序） */
export function fetchPageMetricList(params: PageMetricQuery) {
  return request<PageMetricPage>({
    url: '/monitor/slow/page/list',
    method: 'get',
    params
  });
}

/** 汇总卡片数据 */
export function fetchPageMetricSummary() {
  return request<PageMetricSummary>({
    url: '/monitor/slow/page/summary',
    method: 'get'
  });
}

// 上报不提供 axios 封装：必须走 fetch + keepalive（见 service/request/page-metric.ts），
// 否则页面被切走时请求会被浏览器直接中断，且拦截器会在失败时弹全局错误提示。
