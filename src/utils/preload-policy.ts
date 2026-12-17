/**
 * 20261214-预热策略闸门。
 *
 * 背景：闲时预热（src/utils/idle-preload.ts）与重型插件延迟装载（src/plugins/deferredBootstrap.ts）
 * 原本是「登录后无条件跑」。实测它们在首屏之后仍会持续拉几十 MB 的路由 chunk，
 * 与用户真正在用的页面抢同一批连接和主线程，是「首屏后持续卡」的根因之一。
 *
 * 这里把三件事收口成一份策略，供两个调用方共用：
 *   1) URL 开关：?preload=off 彻底关掉（排查问题 / 弱网 / 演示时用），?preload=on 强制打开；
 *   2) 设备与连接门槛：核数、内存、省流模式、连接类型与 RTT 不达标就不预热；
 *   3) 字节预算：预热期间实际传输的字节数超过预算就停手，不再继续拉新的 chunk。
 *
 * 字节预算用 PerformanceObserver 的 resource 条目统计**真实传输量**（transferSize，
 * 缺失时退到 encodedBodySize），不是估算值 —— 估算出来的预算等于没有预算。
 */

/** 预热期间允许消耗的传输字节上限（默认 3MB）。超过后不再启动新的预热任务。 */
const WARM_BYTE_BUDGET = 3 * 1024 * 1024;

/** 最低硬件门槛：低于这个核数 / 内存的设备预热只会拖慢真实操作 */
const MIN_HARDWARE_CONCURRENCY = 4;
const MIN_DEVICE_MEMORY_GB = 4;

/** 连接 RTT 上限（毫秒）：高延迟下预热与真实点击是同一批连接，得不偿失 */
const MAX_EFFECTIVE_RTT_MS = 300;

/** 视为「够快」的连接类型；2g / slow-2g / 3g 一律不预热 */
const FAST_EFFECTIVE_TYPES = new Set(['4g']);

/** 解析 ?preload=xxx；off/0/false 关，on/1/true 强制开，其余返回 null（走默认策略） */
function readPreloadParam(): 'off' | 'on' | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('preload');
    if (!raw) return null;
    const value = raw.trim().toLowerCase();
    if (value === 'off' || value === '0' || value === 'false') return 'off';
    if (value === 'on' || value === '1' || value === 'true') return 'on';
  } catch {
    // URLSearchParams 理论上不会抛，兜底按默认策略
  }
  return null;
}

/** URL 显式关闭预热（?preload=off） */
export function isPreloadDisabledByUrl(): boolean {
  return readPreloadParam() === 'off';
}

/** URL 显式要求预热（?preload=on），用于临时跳过设备/连接门槛做对比验证 */
export function isPreloadForcedByUrl(): boolean {
  return readPreloadParam() === 'on';
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
  rtt?: number;
  downlink?: number;
}

/** 读取 Network Information API（Safari / Firefox 不支持时返回 undefined） */
function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  return (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
}

/**
 * 设备与连接是否值得预热。
 *
 * 只做「不达标就完全不预热」的判断，不在这里做降级 —— 降级（少预热几个）由字节预算
 * 与 topN 负责，否则策略会散成两套互相覆盖的规则。
 *
 * 注意：?preload=on 会跳过本判断（用于在弱网机器上临时复现/对比预热行为）。
 */
export function isDeviceWorthyOfPreload(): boolean {
  if (isPreloadForcedByUrl()) return true;
  if (typeof navigator === 'undefined') return false;

  // 核数：navigator.hardwareConcurrency 在极少数环境缺失，缺失时不拦
  const cores = navigator.hardwareConcurrency;
  if (typeof cores === 'number' && cores > 0 && cores < MIN_HARDWARE_CONCURRENCY) return false;

  // 内存：deviceMemory 仅 Chromium 支持且按 2 的幂取整；缺失时不拦
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (typeof memory === 'number' && memory > 0 && memory < MIN_DEVICE_MEMORY_GB) return false;

  const conn = getConnection();
  if (conn) {
    if (conn.saveData) return false;
    // effectiveType 缺失时（部分浏览器）不拦；存在时只放行 4g
    if (conn.effectiveType && !FAST_EFFECTIVE_TYPES.has(conn.effectiveType)) return false;
    // rtt 为 0 是 Chromium 在无数据时的占位值，不作为拦截依据
    if (typeof conn.rtt === 'number' && conn.rtt > MAX_EFFECTIVE_RTT_MS) return false;
  }

  return true;
}

/** 预热期间累计传输的字节数 */
let warmBytesUsed = 0;
/** 计量起点（performance.now()），只统计起点之后发起的资源 */
let meterStartedAt = 0;
let meterStarted = false;

/**
 * 预热任务窗口区间（performance.now() 毫秒）。
 *
 * 只统计**落在预热窗口内**发起的资源。页面自身首屏要加载的路由 / 布局 / 依赖模块
 * 不是预热开销 —— 把它们算进预算会让预算在首屏阶段就被「自己的加载」吃光，
 * 预热等于一次都没跑（20261214 首次实测就是这个现象：mount 后 3 秒预算即耗尽）。
 */
const warmWindows: Array<[number, number]> = [];
let openWindowStart: number | null = null;

/** 预热任务开始：进入计量窗口 */
export function enterWarmWindow(): void {
  if (openWindowStart === null) openWindowStart = performance.now();
}

/** 预热任务结束：关闭计量窗口 */
export function leaveWarmWindow(): void {
  if (openWindowStart === null) return;
  warmWindows.push([openWindowStart, performance.now()]);
  openWindowStart = null;
  // 窗口不会无限增长：超过 200 段就丢弃最早的（预热总量本来就有 topN 与预算两道上限）
  if (warmWindows.length > 200) warmWindows.splice(0, warmWindows.length - 200);
}

/** 某个资源是否属于预热开销 */
function isInsideWarmWindow(startTime: number): boolean {
  if (openWindowStart !== null && startTime >= openWindowStart) return true;
  return warmWindows.some(([from, to]) => startTime >= from && startTime <= to);
}

/**
 * 开始计量预热期间的真实传输量。幂等，重复调用无副作用。
 *
 * 用 buffered: true 一次性拿到已发生的条目，再按 startTime 过滤掉计量起点之前的，
 * 这样即使 observer 挂上得比首个请求晚也不会漏算。
 */
export function startWarmByteMeter(): void {
  if (meterStarted || typeof window === 'undefined') return;
  meterStarted = true;
  meterStartedAt = performance.now();

  if (typeof PerformanceObserver === 'undefined') return;
  try {
    const observer = new PerformanceObserver(list => {
      list.getEntries().forEach(entry => {
        if (entry.startTime < meterStartedAt) return;
        if (!isInsideWarmWindow(entry.startTime)) return;
        const resource = entry as PerformanceResourceTiming;
        const bytes = resource.transferSize || resource.encodedBodySize || 0;
        if (bytes > 0) warmBytesUsed += bytes;
      });
    });
    observer.observe({ type: 'resource', buffered: true });
  } catch {
    // 不支持 resource 条目时退化为「不计量」，由 topN 兜底限制预热规模
  }
}

/** 预热是否已超出字节预算 */
export function isWarmBudgetExhausted(): boolean {
  return warmBytesUsed >= WARM_BYTE_BUDGET;
}

/** 预热期间已消耗的传输字节数（供日志 / 排障查看） */
export function getWarmBytesUsed(): number {
  return warmBytesUsed;
}

/** 字节预算上限（供日志 / 排障查看） */
export const WARM_BYTE_BUDGET_BYTES = WARM_BYTE_BUDGET;
