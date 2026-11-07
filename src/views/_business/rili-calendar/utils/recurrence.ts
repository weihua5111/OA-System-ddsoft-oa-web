/**
 * 20261107-chenweihua-重复规则联动的数据与文案
 *
 * 依赖：@/service/api/oa/calendar（CalendarRecurrenceDetail）
 * 被依赖：components/RecurrencePicker.vue、components/CalendarEventEditor.vue、
 *        components/CalendarEventDetail.vue（详情里把重复明细读成一句话）
 * 约束：
 *  1. 数字口径固定：weekday 用 JS getDay（0=周日 … 6=周六）；month 1-12；
 *     weekOrdinal / weekOfMonth 1-5（5=最后一个）；quarter 1-4；dayOfQuarter 1-92。
 *     该口径与后端将来落地 RRULE 展开时无需转换，改动要同步后端；
 *  2. 本层只做「取值 + 归一 + 摘要」，不含 UI 状态，便于详情页复用摘要。
 */
import type { CalendarRecurrenceDetail } from '@/service/api/oa/calendar';
import { $t } from '@/locales';
import { WEEK_LABELS_FULL_KEYS } from '../constants';

/** 星期下拉/勾选的取值（0=周日 … 6=周六，展示顺序按参考页从周一开始） */
export const WEEKDAY_VALUES = [1, 2, 3, 4, 5, 6, 0];

/** 第几周选项：1..5，5 读作「最后」 */
export const WEEK_ORDINAL_VALUES = [1, 2, 3, 4, 5];

/** 每月/每年按周定位的星期选项（一~日，值同 getDay） */
export const WEEKDAY_PICK_VALUES = [1, 2, 3, 4, 5, 6, 0];

/** 月份选项值 1-12 */
export const MONTH_VALUES = Array.from({ length: 12 }, (_, i) => i + 1);

/** 季度选项值 1-4 */
export const QUARTER_VALUES = [1, 2, 3, 4];

/** 每年定位方式 */
export type YearlyByType = 'monthDay' | 'weekDay' | 'quarterDay';

/** 每月定位方式（比每年少一个「季度日」） */
export type MonthlyByType = 'monthDay' | 'weekDay';

/** 重复明细空值（新建时的起点，全部落在开始日那一天） */
export function createDefaultRecurrenceDetail(): CalendarRecurrenceDetail {
  return {
    weekdays: [],
    byType: 'monthDay',
    dayOfMonth: 1,
    weekOfMonth: 1,
    month: 1,
    weekOrdinal: 1,
    weekday: 1,
    quarter: 1,
    dayOfQuarter: 1
  };
}

/** 用开始日期填充默认值：不填的话用户新建「每周」时星期是空的，容易直接保存成无效序列 */
export function seedRecurrenceDetail(rule: string, start: Date | null): CalendarRecurrenceDetail {
  const detail = createDefaultRecurrenceDetail();
  if (!start) return detail;
  if (rule === 'WEEKLY') {
    detail.weekdays = [start.getDay()];
    detail.weekday = start.getDay();
  }
  if (rule === 'MONTHLY' || rule === 'YEARLY') {
    detail.dayOfMonth = start.getDate();
    detail.month = start.getMonth() + 1;
  }
  return detail;
}

/**
 * 归一后端/本地已有的重复明细
 *
 * 字段可能缺失（后端未落库时返回 null）或类型漂移（数字被序列化成字符串），
 * 统一收口成完整对象，避免 UI 与摘要各自做防御。
 */
export function normalizeRecurrenceDetail(raw?: CalendarRecurrenceDetail | null): CalendarRecurrenceDetail {
  const base = createDefaultRecurrenceDetail();
  if (!raw) return base;
  const num = (value: unknown, min: number, max: number, fallback: number): number => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  };
  return {
    weekdays: Array.isArray(raw.weekdays)
      ? raw.weekdays.map(item => num(item, 0, 6, 1)).filter((item, index, list) => list.indexOf(item) === index)
      : [],
    byType: raw.byType === 'weekDay' ? 'weekDay' : raw.byType === 'quarterDay' ? 'quarterDay' : 'monthDay',
    dayOfMonth: num(raw.dayOfMonth, 1, 31, base.dayOfMonth),
    weekOfMonth: num(raw.weekOfMonth, 1, 5, base.weekOfMonth),
    month: num(raw.month, 1, 12, base.month),
    weekOrdinal: num(raw.weekOrdinal, 1, 5, base.weekOrdinal),
    weekday: num(raw.weekday, 0, 6, base.weekday),
    quarter: num(raw.quarter, 1, 4, base.quarter),
    dayOfQuarter: num(raw.dayOfQuarter, 1, 92, base.dayOfQuarter)
  };
}

/** 星期完整名（值 → 周一…周日） */
export function weekdayLabel(value: number): string {
  return $t(WEEK_LABELS_FULL_KEYS[value] ?? WEEK_LABELS_FULL_KEYS[1]);
}

/** 第几周文案：5 读作「最后」，与常见日历口径一致 */
export function weekOrdinalLabel(value: number): string {
  return value >= 5
    ? $t('calendar.recurWeekLast')
    : $t('calendar.recurWeekNth', { n: value });
}

/** 月份文案 */
export function monthLabel(value: number): string {
  const keys = [
    'calendar.monthJan',
    'calendar.monthFeb',
    'calendar.monthMar',
    'calendar.monthApr',
    'calendar.monthMay',
    'calendar.monthJun',
    'calendar.monthJul',
    'calendar.monthAug',
    'calendar.monthSep',
    'calendar.monthOct',
    'calendar.monthNov',
    'calendar.monthDec'
  ];
  return $t(keys[value - 1] ?? keys[0]);
}

/** 季度文案 */
export function quarterLabel(value: number): string {
  return $t('calendar.recurQuarterN', { n: value });
}

/** 每月定位方式选项 */
export function monthlyByOptions(): { value: MonthlyByType; label: string }[] {
  return [
    { value: 'monthDay', label: $t('calendar.recurByMonthDay') },
    { value: 'weekDay', label: $t('calendar.recurByWeekDay') }
  ];
}

/** 每年定位方式选项 */
export function yearlyByOptions(): { value: YearlyByType; label: string }[] {
  return [
    { value: 'monthDay', label: $t('calendar.recurByMonthDate') },
    { value: 'weekDay', label: $t('calendar.recurByMonthWeekDay') },
    { value: 'quarterDay', label: $t('calendar.recurByQuarterDay') }
  ];
}

/**
 * 重复明细 → 一句话摘要（详情页展示用）
 *
 * @param rule 重复规则（NONE 返回空串）
 * @param detail 重复明细
 * @param startDate 首次发生日期，用于 WEEKLY 未勾选星期时兜底
 */
export function recurrenceSummary(
  rule: string | undefined,
  detail: CalendarRecurrenceDetail | null | undefined,
  startDate?: Date | null
): string {
  const value = normalizeRecurrenceDetail(detail);
  switch (rule) {
    case 'WEEKLY': {
      const days = value.weekdays.length ? value.weekdays : startDate ? [startDate.getDay()] : [];
      if (!days.length) return $t('calendar.recurWeekly');
      return $t('calendar.recurWeeklyOn', { days: days.map(weekdayLabel).join('、') });
    }
    case 'MONTHLY': {
      if (value.byType === 'weekDay') {
        return $t('calendar.recurMonthlyWeek', {
          week: weekOrdinalLabel(value.weekOfMonth),
          day: weekdayLabel(value.weekday)
        });
      }
      return $t('calendar.recurMonthlyDay', { day: value.dayOfMonth });
    }
    case 'YEARLY': {
      if (value.byType === 'weekDay') {
        return $t('calendar.recurYearlyWeek', {
          month: monthLabel(value.month),
          week: weekOrdinalLabel(value.weekOrdinal),
          day: weekdayLabel(value.weekday)
        });
      }
      if (value.byType === 'quarterDay') {
        return $t('calendar.recurYearlyQuarter', {
          quarter: quarterLabel(value.quarter),
          day: value.dayOfQuarter
        });
      }
      return $t('calendar.recurYearlyDate', { month: monthLabel(value.month), day: value.dayOfMonth });
    }
    case 'DAILY':
      return $t('calendar.recurDaily');
    case 'NONE':
    default:
      return '';
  }
}

/**
 * 重复明细校验
 *
 * WEEKLY 一个星期都没勾、或按季度定位时天数超出该季实际天数，都会让后端展开不出日子；
 * 这里在提交前拦下，返回错误文案（null = 通过）。
 */
export function validateRecurrenceDetail(rule: string, detail: CalendarRecurrenceDetail): string | null {
  if (rule === 'WEEKLY' && !detail.weekdays.length) {
    return $t('calendar.recurWeekdayRequired');
  }
  if (rule === 'YEARLY' && detail.byType === 'quarterDay') {
    const maxDay = detail.quarter === 1 || detail.quarter === 4 ? 92 : 91;
    if (detail.dayOfQuarter > maxDay) {
      return $t('calendar.recurQuarterDayTooLarge', { max: maxDay });
    }
  }
  return null;
}
