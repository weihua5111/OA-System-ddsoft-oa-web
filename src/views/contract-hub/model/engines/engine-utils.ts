/**
 * 引擎公共工具（纯函数，无副作用）
 *
 * 依赖：无
 * 被依赖：所有 engines/*
 * 约束：日期统一用 YYYY-MM-DD 字符串承载，避免时区把到期日算错一天；
 *       比较一律按"当天 00:00"处理，不引入后端时区字段。
 */

export function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function addMonths(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00`);
  const originalDay = d.getDate();
  // 先落到目标月 1 号再按"目标月天数"封顶，避免 1/31 +1 月溢出成 3/3
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(originalDay, lastDay));
  return toISO(target);
}

/** b - a 的天数；正数表示 a 在 b 之前 */
export function diffDays(a: string, b: string): number {
  return Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86400000);
}

/** 归一化条款文本：去掉空白与常见标点，便于比对标准条款与 fallback */
export function normalize(text: string): string {
  return text.replace(/\s+/g, '').replace(/[，,。.；;：:、（）()【】]/g, '');
}
