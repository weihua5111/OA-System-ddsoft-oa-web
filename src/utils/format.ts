/**
 * 20260903-陈伟华-日期/数字格式化工具
 *
 * 背景：项目内约 213 个文件直接调用 toLocaleString/toLocaleDateString/toLocaleTimeString，
 *   硬编码 'zh-CN' 或依赖浏览器默认 locale，切换语言后日期/数字仍显示中文格式。
 *
 * 方案：集中封装 formatDate/formatDateTime/formatTime/formatNumber，
 *   内部从 vue-i18n 实例读取当前 locale（zh-CN / en-US），
 *   保证格式化结果与界面语言一致。
 *
 * 用法：
 *   import { formatDateTime, formatNumber } from '@/utils/format';
 *   formatDateTime(new Date(), { year: 'numeric', month: '2-digit', day: '2-digit' });
 *   formatNumber(1234567.89, { style: 'currency', currency: 'CNY' });
 */

import i18n from '@/locales';

/**
 * 20260903-陈伟华-获取当前 i18n locale
 * 从 vue-i18n 全局实例读取当前语言，保证日期/数字格式化与界面语言同步
 * @returns 当前 locale 字符串，如 'zh-CN' 或 'en-US'
 */
export function getLocale(): string {
  return i18n.global.locale.value;
}

/**
 * 20260903-陈伟华-安全转换 Date
 * 支持 Date 实例、时间戳字符串、毫秒数；无效输入返回 null
 * @param date 日期值（Date / 字符串 / 数字）
 * @returns Date 实例，无效时返回 null
 */
function toDate(date: Date | string | number): Date | null {
  const d = date instanceof Date ? date : new Date(date);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * 20260903-陈伟华-格式化日期时间（年月日时分秒）
 * 锚定当前 i18n locale，替代 new Date().toLocaleString('zh-CN', ...)
 * @param date 日期值（Date / 字符串 / 数字）
 * @param options Intl 日期格式化选项，与 toLocaleString 第二参数一致
 * @returns 格式化后的字符串，无效日期返回空串
 */
export function formatDateTime(date: Date | string | number, options?: Intl.DateTimeFormatOptions): string {
  const d = toDate(date);
  if (!d) return '';
  return d.toLocaleString(getLocale(), options);
}

/**
 * 20260903-陈伟华-格式化日期（仅年月日）
 * 锚定当前 i18n locale，替代 new Date().toLocaleDateString('zh-CN', ...)
 * @param date 日期值（Date / 字符串 / 数字）
 * @param options Intl 日期格式化选项
 * @returns 格式化后的字符串，无效日期返回空串
 */
export function formatDate(date: Date | string | number, options?: Intl.DateTimeFormatOptions): string {
  const d = toDate(date);
  if (!d) return '';
  return d.toLocaleDateString(getLocale(), options);
}

/**
 * 20260903-陈伟华-格式化时间（仅时分秒）
 * 锚定当前 i18n locale，替代 new Date().toLocaleTimeString('zh-CN', ...)
 * @param date 日期值（Date / 字符串 / 数字）
 * @param options Intl 日期格式化选项
 * @returns 格式化后的字符串，无效日期返回空串
 */
export function formatTime(date: Date | string | number, options?: Intl.DateTimeFormatOptions): string {
  const d = toDate(date);
  if (!d) return '';
  return d.toLocaleTimeString(getLocale(), options);
}

/**
 * 20260903-陈伟华-格式化数字
 * 锚定当前 i18n locale，替代 (1234567).toLocaleString('zh-CN', ...)
 * @param num 数字值
 * @param options Intl 数字格式化选项（style、currency、minimumFractionDigits 等）
 * @returns 格式化后的字符串
 */
export function formatNumber(num: number, options?: Intl.NumberFormatOptions): string {
  return num.toLocaleString(getLocale(), options);
}
