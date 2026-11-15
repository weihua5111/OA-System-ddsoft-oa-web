/**
 * 指标在线动态监测 — 数据新鲜度（stale 标记）
 *
 * 依赖：无（纯函数）
 * 被依赖：components/ImFreshnessTag.vue、monitor.vue、detail.vue
 * 约束：① 只看「数据更新时刻」与「采集周期」的差，不猜业务；
 *       ② 阈值随周期走，日频和月频不能用同一把尺子；
 *       ③ 后端落地后仍返回 dataUpdatedAt，本文件不必改。
 */

/** fresh=正常 / aging=临近超期 / stale=已超期未更新 */
export type FreshnessLevel = 'fresh' | 'aging' | 'stale';

export interface Freshness {
  level: FreshnessLevel;
  /** 未超期时为 0 */
  days: number;
  /** 展示文案 */
  label: string;
  /** 最近更新时间 */
  updatedAt: string;
}

/** 各采集周期的容忍天数：正常上限 / 超期上限 */
const THRESHOLD: Record<string, [number, number]> = {
  日: [2, 5],
  周: [3, 10],
  月: [5, 35],
  季: [15, 75],
  年: [45, 120]
};

function thresholdOf(cycle?: string): [number, number] {
  return THRESHOLD[cycle ?? ''] ?? THRESHOLD.月;
}

/** 解析 'YYYY-MM-DD HH:mm'，兼容 '-' 分隔与 'T' 分隔 */
function parseTime(text: string): number {
  const normalized = text.replace('T', ' ').replace(/-/g, '/');
  const t = new Date(normalized).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/**
 * 计算新鲜度。
 * @param input.updatedAt 最近一次数据更新时间；缺失或非法视为「从未出数」，直接判 stale
 * @param input.cycle 采集周期（日/周/月/季/年）
 */
export function freshnessOf(
  input: {
    updatedAt?: string;
    cycle?: string;
  },
  now: Date = new Date()
): Freshness {
  const [okLimit, staleLimit] = thresholdOf(input.cycle);
  const updatedAt = input.updatedAt ?? '';
  if (!updatedAt) {
    return { level: 'stale', days: 0, label: '从未出数', updatedAt };
  }
  const diff = now.getTime() - parseTime(updatedAt);
  const days = Math.max(0, Math.floor(diff / 86400000));
  if (days > staleLimit) {
    return { level: 'stale', days, label: `数据已 ${days} 天未更新`, updatedAt };
  }
  if (days > okLimit) {
    return { level: 'aging', days, label: `数据已 ${days} 天未更新`, updatedAt };
  }
  return { level: 'fresh', days, label: '数据正常', updatedAt };
}
