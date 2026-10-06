/**
 * 2026-10-06 chenweihua
 * CalendarMatrix — 日历矩阵纯函数族
 * 提炼 checkIn3/calendar1/calendar2 中的跨月补位日历算法
 * 统一 YYYY-MM-DD 字符串 key，规避 Date vs string 比较恒 false
 */

/** 日历单元格 */
export interface CalendarCell {
  /** 日期 key：YYYY-MM-DD */
  key: string;
  /** 日号 1-31 */
  date: number;
  /** 是否当月 */
  isCurrentMonth: boolean;
  /** 是否今天 */
  isToday: boolean;
  /** 是否周末 */
  isWeekend: boolean;
  /** 完整 Date 对象（用于需要 Date 的场景） */
  fullDate: Date;
}

/**
 * 构建月度日历矩阵（6行×7列）
 * 含上月/下月补位，保证每周从周日开始（可配置）
 */
export function buildMonthMatrix(
  year: number,
  month: number, // 0-11
  weekStart: 0 | 1 = 0 // 0=周日开始，1=周一开始
): CalendarCell[][] {
  const today = new Date();
  const todayKey = formatDateKey(today);

  // 当月第一天
  const firstDay = new Date(year, month, 1);
  // 当月最后一天
  const lastDay = new Date(year, month + 1, 0);

  // 当月第一天是星期几（0=周日）
  const firstWeekDay = firstDay.getDay();
  // 调整为以 weekStart 为起点的偏移
  const startOffset = (firstWeekDay - weekStart + 7) % 7;

  // 矩阵起始日（可能跨到上月）
  const matrixStart = new Date(year, month, 1 - startOffset);

  const matrix: CalendarCell[][] = [];
  const current = new Date(matrixStart);

  for (let week = 0; week < 6; week++) {
    const row: CalendarCell[] = [];
    for (let day = 0; day < 7; day++) {
      const cellYear = current.getFullYear();
      const cellMonth = current.getMonth();
      const cellDate = current.getDate();
      const key = formatDateKey(current);

      row.push({
        key,
        date: cellDate,
        isCurrentMonth: cellYear === year && cellMonth === month,
        isToday: key === todayKey,
        isWeekend: current.getDay() === 0 || current.getDay() === 6,
        fullDate: new Date(current)
      });

      current.setDate(current.getDate() + 1);
    }
    matrix.push(row);
  }

  return matrix;
}

/**
 * 格式化日期为 YYYY-MM-DD 字符串 key
 * 统一标准，所有日期比较必须使用此 key
 */
export function formatDateKey(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 解析 YYYY-MM-DD 为 Date
 */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * 获取月份第一天和最后一天的 key
 */
export function getMonthRange(year: number, month: number): { start: string; end: string } {
  const start = formatDateKey(new Date(year, month, 1));
  const end = formatDateKey(new Date(year, month + 1, 0));
  return { start, end };
}

/**
 * 获取相对月份的日期
 */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * 获取相对天数
 */
export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * 获取星期几名称
 */
export function getWeekdayNames(weekStart: 0 | 1 = 0): string[] {
  const names = ['日', '一', '二', '三', '四', '五', '六'];
  if (weekStart === 1) {
    return [...names.slice(1), names[0]];
  }
  return names;
}
