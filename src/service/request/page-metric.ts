/**
 * 页面级耗时采集器
 * 20261118-chenweihua
 *
 * 【为什么需要它】
 *   现有慢接口监控只在「单条请求 ≥1000ms」时落库。用户真实感受是「页面转了 3 秒，但每条接口
 *   都只有 200~400ms」——10 条请求串起来超时，单条永远不落库；再加上浏览器同域 6 连接被
 *   SSE / 长轮询占住时的排队时间，服务端根本看不到。本采集器以「一次页面访问」为单位，
 *   用 Resource Timing 把时间拆成三段，页面总耗时超阈值才上报。
 *
 * 【三段口径】数据全部来自浏览器自身计时，零侵入、不需要业务代码埋点：
 *   排队  = requestStart  - startTime     （连接池/同域连接被占满时的等待）
 *   等待  = responseStart - requestStart  （含代理、网络、服务端处理 → 对应后端自己记的耗时）
 *   下载  = responseEnd   - responseStart （大响应体，如 900KB 的菜单树）
 *   页面总耗时 = 路由切换 → 网络静默的墙上时间；与三段之和的差值就是前端渲染/解析/空闲。
 *
 * 【为什么不用 sendBeacon】sendBeacon 带不了 Authorization，后端起不到用户信息且会 401，
 *   所以用 fetch(url, { keepalive: true }) 手工带鉴权头。
 *
 * 【不污染相邻页面】每次导航生成一个独立 visit；导航发生时先把上一个 visit 就地结算
 *   （窗口截到此刻），新页面的资源条目不会被算进旧页面。
 */

import { getAuthorization } from '@/service/request/shared';
import type { PageMetricRecord } from '@/service/api/monitor/page';
import { getServiceBaseURL } from '@/utils/service';

// 与 service/request/index.ts 同一份计算口径：proxy 模式下拿代理前缀，生产拿完整地址。
// 入参断言成 getServiceBaseURL 自己的形参类型，避免和全局 Env 命名空间声明打架。
const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
const { baseURL } = getServiceBaseURL(
  import.meta.env as unknown as Parameters<typeof getServiceBaseURL>[0],
  isHttpProxy
);

/** 页面总耗时阈值（ms）：与服务端 page-threshold-ms 保持同一口径，服务端仍会二次校验 */
const PAGE_THRESHOLD_MS = 2000;
/** 单条请求超阈值时，即使页面总耗时没到 2s 也上报（说明这页有一个明显慢的接口） */
const REQUEST_THRESHOLD_MS = 1000;
/** 网络静默判定：连续这么久没有新请求开始，就认为页面加载完了 */
const SETTLE_IDLE_MS = 400;
/** 兜底上限：长连接 / 轮询页面永远静不下来，不能无限等 */
const MAX_WAIT_MS = 20000;
/** 轮询间隔 */
const TICK_MS = 120;
/** 上报接口自身的地址，绝不能把自己算进统计 */
const REPORT_PATH = '/monitor/slow/page/report';
/** 超时上报同样是旁路请求，不能把它算成页面慢请求 */
const TIMEOUT_REPORT_PATH = '/monitor/slow/timeout/report';
/** 资源条目池上限：只保留最近的条目，避免长期开着页面把内存吃掉 */
const POOL_LIMIT = 1500;

interface Visit {
  path: string;
  title: string;
  /** performance.now() 起点，与 Resource Timing 的 startTime 同一时基 */
  startAt: number;
  /** 结算定时器，导航发生时先清掉再就地结算 */
  timer?: number;
}

/** 资源条目池：PerformanceObserver 持续收集，避免每次结算都全表扫描 */
const pool: PerformanceResourceTiming[] = [];
let observing = false;
let current: Visit | null = null;

function pushEntry(entry: PerformanceResourceTiming) {
  if (!entry || !entry.startTime) return;
  pool.push(entry);
  if (pool.length > POOL_LIMIT) pool.splice(0, pool.length - POOL_LIMIT);
}

function ensureObserver() {
  if (observing) return;
  observing = true;
  try {
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) pushEntry(entry as PerformanceResourceTiming);
    });
    observer.observe({ type: 'resource', buffered: true } as PerformanceObserverInit);
  } catch {
    // 老浏览器 / 隐私模式可能没有 PerformanceObserver：结算时退化为一次性读取
    observing = false;
  }
}

/** 取窗口内的接口请求（只看 fetch/xhr/beacon，图片/字体/CDN 不计入接口耗时） */
function collectRequests(startAt: number, endAt: number): PerformanceResourceTiming[] {
  const source = pool.length > 0 ? pool : (performance.getEntriesByType('resource') as PerformanceResourceTiming[]);

  return source.filter(entry => {
    if (entry.startTime < startAt || entry.startTime > endAt) return false;
    if (entry.name.includes(REPORT_PATH) || entry.name.includes(TIMEOUT_REPORT_PATH)) return false;

    const type = entry.initiatorType;
    if (type !== 'fetch' && type !== 'xmlhttprequest' && type !== 'beacon') return false;

    // 跨域且没开 Timing-Allow-Origin 时 responseStart 恒为 0，这种条目无法拆分，跳过
    return !(entry.responseStart <= 0 && entry.duration <= 0);
  });
}

/** 把一条资源条目拆成三段（三段之和 = duration） */
function split(entry: PerformanceResourceTiming) {
  const queue = entry.requestStart > 0 ? Math.max(0, entry.requestStart - entry.startTime) : 0;
  if (entry.responseStart <= 0) {
    // 无拆分信息时，把整段耗时都记在「等待」上，至少不丢失总量
    return { queue, ttfb: entry.duration, download: 0, total: entry.duration };
  }
  const ttfb = Math.max(0, entry.responseStart - entry.requestStart);
  const download = Math.max(0, entry.responseEnd - entry.responseStart);
  return { queue, ttfb, download, total: entry.duration };
}

/** URI 归一：去掉协议和主机，保留路径（含 query 的关键部分），过长截断 */
function shortUri(name: string) {
  let uri = name;
  try {
    const url = new URL(name);
    uri = url.pathname;
    const keys = ['pageNum', 'pageSize', 'current', 'size', 'id'];
    const picked: string[] = [];
    keys.forEach(key => {
      const value = url.searchParams.get(key);
      if (value) picked.push(`${key}=${value}`);
    });
    if (picked.length > 0) uri += `?${picked.join('&')}`;
  } catch {
    uri = name;
  }
  return uri.length > 200 ? `${uri.slice(0, 200)}…` : uri;
}

function deviceType() {
  const width = window.innerWidth;
  if (width <= 768) return 'mobile';
  if (width <= 1024) return 'tablet';
  return 'desktop';
}

/** 结算并上报一个 visit */
function settle(visit: Visit, endAt: number) {
  const totalMs = Math.round(endAt - visit.startAt);
  const requests = collectRequests(visit.startAt, endAt);

  let queueMs = 0;
  let ttfbMs = 0;
  let downloadMs = 0;
  let slowest = null as null | { uri: string; total: number; queue: number; ttfb: number; download: number };

  const rows = requests.map(entry => {
    const parts = split(entry);
    queueMs += parts.queue;
    ttfbMs += parts.ttfb;
    downloadMs += parts.download;
    const row = { uri: shortUri(entry.name), ...parts };
    if (!slowest || row.total > slowest.total) slowest = row;
    return row;
  });

  // 门槛：页面不到 2s 且没有单条请求超 1s，就不打扰后端
  if (totalMs < PAGE_THRESHOLD_MS && (!slowest || slowest.total < REQUEST_THRESHOLD_MS)) return;

  rows.sort((a, b) => b.total - a.total);

  const record: PageMetricRecord = {
    pagePath: visit.path,
    pageTitle: visit.title,
    totalMs,
    requestCount: requests.length,
    queueMs: Math.round(queueMs),
    ttfbMs: Math.round(ttfbMs),
    downloadMs: Math.round(downloadMs),
    slowestUri: slowest?.uri ?? null,
    slowestMs: Math.round(slowest?.total ?? 0),
    slowestBreakdown: slowest
      ? `排队 ${Math.round(slowest.queue)}ms / 等待 ${Math.round(slowest.ttfb)}ms / 下载 ${Math.round(slowest.download)}ms`
      : null,
    requestDetail: rows
      .slice(0, 15)
      .map(
        row =>
          `${Math.round(row.total)}\t${Math.round(row.queue)}\t${Math.round(row.ttfb)}\t${Math.round(row.download)}\t${row.uri}`
      )
      .join('\n'),
    device: deviceType(),
    viewport: `${window.innerWidth}x${window.innerHeight}`
  };

  report(record);
}

function report(record: PageMetricRecord) {
  const authorization = getAuthorization();
  try {
    fetch(`${baseURL}${REPORT_PATH}`, {
      method: 'POST',
      // keepalive：用户马上点去别的页面 / 关标签时，这条统计仍然发得出去
      keepalive: true,
      headers: {
        'Content-Type': 'application/json',
        ...(authorization ? { Authorization: authorization } : {})
      },
      body: JSON.stringify(record)
    }).catch(() => {
      // 旁路统计：失败静默，绝不影响用户操作
    });
  } catch {
    // fetch 本身不支持 keepalive 时（极老浏览器）直接放弃，不上报也不报错
  }
}

/** 在静默或超时后结算 */
function waitAndSettle(visit: Visit) {
  const startedAt = performance.now();
  let lastAt = startedAt;
  let lastCount = collectRequests(visit.startAt, startedAt).length;

  const tick = () => {
    if (current !== visit) return; // 已被新导航结算，定时器作废
    const now = performance.now();
    const count = collectRequests(visit.startAt, now).length;
    if (count !== lastCount) {
      lastCount = count;
      lastAt = now;
    }
    const idle = now - lastAt;
    if ((idle >= SETTLE_IDLE_MS && now - startedAt >= 600) || now - startedAt >= MAX_WAIT_MS) {
      visit.timer = undefined;
      current = null;
      settle(visit, now);
      return;
    }
    visit.timer = window.setTimeout(tick, TICK_MS);
  };

  visit.timer = window.setTimeout(tick, TICK_MS);
}

/** 结束当前 visit（导航发生时立刻就地结算） */
function closeCurrent() {
  if (!current) return;
  const visit = current;
  current = null;
  if (visit.timer) {
    window.clearTimeout(visit.timer);
    visit.timer = undefined;
  }
  settle(visit, performance.now());
}

function begin(path: string, title: string) {
  closeCurrent();
  const visit: Visit = { path, title, startAt: performance.now() };
  current = visit;
  waitAndSettle(visit);
}

/** 忽略的页面：登录/重定向/错误页，这些页面的"慢"不反映业务页面性能 */
function isIgnored(path: string) {
  return !path || path === '/' || path.startsWith('/login') || path.startsWith('/redirect') || path.includes('/oops');
}

/**
 * 启动采集器：只调用一次，在 setupRouter 里调用。
 * 首屏这次访问由它自己开启。
 */
export function startPageMetricCollector() {
  ensureObserver();
  // 首次进入站点也算一次访问：当前页面可能已经在加载
  begin(window.location.pathname, document.title);
}

/**
 * 记录一次页面切换：由 router.afterEach 调用（导航已确认，才知道用户真正停在哪个页面）。
 * 这里只收 path / title，不依赖路由实例的类型，避免把 vue-router 的类型命名空间拖进来。
 */
export function notifyPageChanged(path: string, title?: string) {
  if (isIgnored(path)) {
    // 跳去登录等页面时把上一页结算掉，别让它一直挂着
    closeCurrent();
    return;
  }
  begin(path, title || document.title);
}
