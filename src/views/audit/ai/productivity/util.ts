/**
 * 20261227-chenweihua：生产力引擎纯函数工具（数值归一、金额/日期格式化、安全取值）。
 * 不依赖 Vue 响应式，可被 esbuild 打包后在 Node 下直接断言。
 */
import dayjs from 'dayjs';

/** 任意输入转有限数字，失败回退 fallback */
export function toNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** 保留两位小数（金额口径：万元） */
export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** 万元金额千分位展示，如 12,345.67 */
export function fmtWan(v: unknown): string {
  const n = round2(toNum(v));
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** 整数千分位 */
export function fmtInt(v: unknown): string {
  return Math.round(toNum(v)).toLocaleString('zh-CN');
}

/** 百分比兜底：非法值返回 0 */
export function fmtPct(v: unknown): string {
  return `${Math.round(toNum(v))}%`;
}

/**
 * 距今天数：dateStr 为 YYYY-MM-DD；
 * 已过期返回正数（逾期天数），未到期返回负数，无法解析返回 0。
 */
export function overdueDays(dateStr?: string | null): number {
  if (!dateStr) return 0;
  const d = dayjs(dateStr, 'YYYY-MM-DD', true);
  if (!d.isValid()) return 0;
  return dayjs().startOf('day').diff(d.startOf('day'), 'day');
}

/** 安全执行数据源读取：任何异常都返回 fallback，保证引擎不向页面抛错 */
export function safeCall<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** 从对象数组中按字段计数 */
export function countBy<T>(rows: T[], pick: (row: T) => string): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = pick(row);
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

/** Map 转「标签=数量」数组并按数量降序 */
export function mapToSortedEntries(map: Map<string, number>): Array<[string, number]> {
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

/** 截取前 n 条并映射为字符串，空数组返回空数组 */
export function topStrings<T>(rows: T[], n: number, pick: (row: T) => string): string[] {
  return rows.slice(0, n).map(pick).filter(Boolean);
}

/** 生成当前时间戳文本（导出与结果元信息共用） */
export function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

/** 归一化页面 key：去掉 /audit/ 前缀与首尾斜杠 */
export function normalizePageKey(key?: string | null): string {
  return (key || '')
    .trim()
    .replace(/^\/audit\//, '')
    .replace(/^\/+|\/+$/g, '');
}
