/**
 * OKR · 展示格式化
 *
 * 20261010-chenweihua:比率类一律返回 '--' 而非 NaN/Infinity（PRD §1.4 硬要求），
 * 所以分母为 0 的分支必须显式处理，不能指望调用方兜底。
 */
import { METRIC_TYPE_UNIT } from '@/types/api/okr';
import type { MetricType } from '@/types/api/okr';

/** 无数据占位 */
export const PLACEHOLDER = '--';

/** 比率型格式化：分母为 0 返回 '--'，否则 value/denominator*100 保留 1 位小数 */
export function formatRatio(value: number, denominator: number, unit = '%'): string {
  if (denominator === 0) return PLACEHOLDER;
  return `${((value / denominator) * 100).toFixed(1)}${unit}`;
}

/** 0-1 小数 → 百分比文本 */
export function formatPercent(ratio: number, digits = 0): string {
  if (Number.isNaN(ratio)) return PLACEHOLDER;
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** 0-100 数值 → 百分比文本（带符号，用于 delta 展示） */
export function formatSigned(value: number, digits = 1): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

/** 指标值 + 单位后缀（金额 ¥、百分比 %、时长天、数值无后缀） */
export function formatMetricValue(value: number, metricType: MetricType): string {
  const unit = METRIC_TYPE_UNIT[metricType];
  if (!Number.isFinite(value)) return PLACEHOLDER;
  // 整数不带小数点，符合业务观感
  const text = Number.isInteger(value) ? String(value) : String(value.toFixed(2));
  return `${unit}${text}`;
}

/** 日期截断到 YYYY-MM-DD（去掉时分秒） */
export function formatDate(value?: string): string {
  if (!value) return PLACEHOLDER;
  return value.slice(0, 10);
}

/** 时间格式化到分钟 */
export function formatDateTime(value?: string): string {
  if (!value) return PLACEHOLDER;
  return value.slice(0, 16).replace('T', ' ');
}

/** 周次展示：2026-W07 */
export function formatWeek(cycleName: string, week: number): string {
  return `${cycleName}-W${String(week).padStart(2, '0')}`;
}

/** 权重展示 */
export function formatWeight(weight: number): string {
  return `${weight}%`;
}

/** 截断长文本，超长补省略号（标题两行截断场景） */
export function ellipsis(text: string, max = 40): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}…`;
}
