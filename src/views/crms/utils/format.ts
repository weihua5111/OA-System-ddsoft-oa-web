/**
 * CMR 模块公共格式化工具
 *
 * 20261026-chenweihua：金额/时长/百分比的展示口径集中在这里，
 * 避免 50 个页面各写一份 toFixed(2) —— 口径一散，列表页与详情页的数字就会对不上。
 */
import { formatDate, formatDateTime } from '@/utils/format';

/** 金额展示：分位符 + 两位小数；null/undefined 显示 '—' */
export function formatCrmAmount(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 金额展示（带货币符号） */
export function formatCrmMoney(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `¥${formatCrmAmount(value)}`;
}

/** 数量展示：分位符；null/undefined 显示 '—' */
export function formatCrmNumber(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString('zh-CN');
}

/**
 * 百分比展示：入参是百分数（0~100）还是小数（0~1）都可能，
 * 这里统一按「大于 1 视为百分数」处理 —— 统计接口返回的是百分数，
 * 而前端算完成率时常常得到小数，两种都出现过。
 */
export function formatCrmPercent(value?: number | null, fractionDigits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const percent = Math.abs(value) <= 1 ? value * 100 : value;
  return `${percent.toFixed(fractionDigits)}%`;
}

/** 日期展示：yyyy-MM-dd */
export function formatCrmDate(value?: string | null): string {
  if (!value) return '—';
  return formatDate(value);
}

/** 时间展示：yyyy-MM-dd HH:mm:ss */
export function formatCrmDateTime(value?: string | null): string {
  if (!value) return '—';
  return formatDateTime(value);
}

/** 时长展示：秒 → 「1小时23分」/「23分05秒」 */
export function formatCrmDuration(seconds?: number | null): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return '—';
  if (seconds < 60) return `${seconds}秒`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes < 60) return `${minutes}分${String(rest).padStart(2, '0')}秒`;
  const hours = Math.floor(minutes / 60);
  return `${hours}小时${String(minutes % 60).padStart(2, '0')}分`;
}

/** 空值统一显示为 '—'（列表里空白列比 0 更难读） */
export function formatCrmText(value?: string | number | null): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}
