/**
 * CRM 筛选日期区间的编解码
 *
 * 20261027-chenweihua：Naive UI 的 daterange 回传毫秒时间戳，
 * 后端接收的是字符串（LocalDateTime → `yyyy-MM-dd HH:mm:ss`，LocalDate → `yyyy-MM-dd`）。
 * 每个筛选栏各抄一份转换函数，抄到第三个就会开始出现「有的页发时间戳、有的页发字符串」的分裂，
 * 所以统一收在这里。
 */

/** 毫秒时间戳 → yyyy-MM-dd HH:mm:ss（后端 LocalDateTime 的接收格式） */
export function formatCrmDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

/** 毫秒时间戳 → yyyy-MM-dd（后端 LocalDate 的接收格式） */
export function formatCrmDateOnly(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `yyyy-MM-dd HH:mm:ss` → 毫秒时间戳；解析失败返回 null（不回退到 0，避免显示成 1970 年） */
export function parseCrmDateTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = new Date(value.replace(' ', 'T')).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

/** `yyyy-MM-dd` → 毫秒时间戳；解析失败返回 null */
export function parseCrmDateOnly(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00`).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * 把一对区间字符串还原成 daterange 需要的元组。
 *
 * 20261027-chenweihua：任一端缺失就整体返回 null ——
 * 半截区间（NDatePicker 只回传两个值，回显时必须成对）画出来是残缺的日期框。
 */
export function toDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  parser: (value: string | null | undefined) => number | null = parseCrmDateTime
): [number, number] | null {
  const startAt = parser(start);
  const endAt = parser(end);
  if (startAt === null || endAt === null) return null;
  return [startAt, endAt];
}
