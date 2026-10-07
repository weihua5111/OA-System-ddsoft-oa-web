/**
 * 20261007-chenweihua
 * 预约模块日期工具：只做「本地时区」的日期运算，供页面构造 API 的 dateFrom/dateTo/日期区间。
 *
 * 20261007-chenweihua（P4 审计修复）：原实现散落 8 处 `new Date().toISOString().slice(0, 10)`，
 * toISOString() 输出的是 **UTC** 日期，而中国区（UTC+8）本地 00:00–07:59 之间的 UTC 日期
 * 是「昨天」——于是每天早上 8 点前打开页面，默认日期、可约日历、按期展开都会整体前移一天
 * （默认查昨天、日历少一天、按期次数算错）。日期语义必须用本地时区，此处统一收口。
 *
 * 约束：只用本地时区的 getFullYear/getMonth/getDate，禁止再出现 toISOString().slice(0,10)。
 */

/** 本地时区的 YYYY-MM-DD。d 缺省为当前时刻。 */
export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 在给定日期上加减天数（按本地时区整日推进，跨月/跨年安全）。 */
export function addDays(d: Date, days: number): Date {
  const next = new Date(d.getTime());
  // 用 setDate 而非 +days*86400000：夏令时切换日不会错位
  next.setDate(next.getDate() + days);
  return next;
}

/** 本地时区 YYYY-MM-DD HH:mm（大屏时钟用，避免 UTC 显示差 8 小时）。 */
export function localDateTimeStr(d: Date = new Date()): string {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${localDateStr(d)} ${hh}:${mm}`;
}
