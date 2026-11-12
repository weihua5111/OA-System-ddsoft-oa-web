/**
 * 2026-10-06 chenweihua
 * 状态映射与格式化工具 — 纯函数族
 * 替代模板内重复三元，统一枚举 → 文案/颜色/类名
 */

/** 状态映射项 */
export interface StatusMapItem {
  label: string;
  color: string;
  bgColor: string;
  className?: string;
}

/**
 * 通用状态映射表
 * 调用方可按业务域扩展
 */
export const statusMap: Record<string, StatusMapItem> = {
  success: { label: '已完成', color: '#10b981', bgColor: '#d1fae5' },
  warning: { label: '进行中', color: '#f59e0b', bgColor: '#fef3c7' },
  info: { label: '待处理', color: '#3b82f6', bgColor: '#dbeafe' },
  danger: { label: '已逾期', color: '#ef4444', bgColor: '#fee2e2' },
  default: { label: '未知', color: '#6b7280', bgColor: '#f3f4f6' }
};

/** 优先级映射 */
export const priorityMap: Record<string, StatusMapItem> = {
  high: { label: '高', color: '#ef4444', bgColor: '#fee2e2' },
  medium: { label: '中', color: '#f59e0b', bgColor: '#fef3c7' },
  low: { label: '低', color: '#3b82f6', bgColor: '#dbeafe' }
};

/** 标签类型映射（用于 ElementPlus tag type） */
export const tagTypeMap: Record<string, 'success' | 'warning' | 'info' | 'danger' | ''> = {
  success: 'success',
  warning: 'warning',
  info: 'info',
  danger: 'danger',
  default: ''
};

/**
 * 获取状态项（安全回退）
 */
export function getStatus(status: string): StatusMapItem {
  return statusMap[status] || statusMap.default;
}

/**
 * 2026-10-06 chenweihua
 * 浏览量格式化（万单位）
 * 12345 → "1.2万" / 999 → "999"
 */
export function formatViews(views: number): string {
  if (views >= 10_000) {
    const w = (views / 10_000).toFixed(1);
    return `${w.endsWith('.0') ? w.slice(0, -2) : w}万`;
  }
  return String(views);
}

/**
 * 百分比格式化
 */
export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`;
}

/**
 * 日期格式化（YYYY-MM-DD）
 * 统一字符串 key，规避 Date vs string 比较恒 false
 */
export function formatDate(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 日期 key（YYYY-MM-DD）用于比较
 */
export function dateKey(date: Date | string | number): string {
  return formatDate(date);
}

/**
 * 是否同一天
 */
export function isSameDay(a: Date | string | number, b: Date | string | number): boolean {
  return dateKey(a) === dateKey(b);
}

/**
 * 进度条颜色（分段阈值）
 */
export function getProgressColor(percent: number): string {
  if (percent >= 80) return '#10b981';
  if (percent >= 50) return '#3b82f6';
  if (percent >= 20) return '#f59e0b';
  return '#ef4444';
}

// 20261112-chenweihua：此处原有自研 sanitizeRichTextHtml（先 div.innerHTML 解析再走白名单），
// 解析即执行 img onerror 等载荷，且全仓无调用方，属死代码攻击面，直接删除；
// 富文本消毒统一走 @/utils/sanitizeHtml（DOMPurify 白名单）。
