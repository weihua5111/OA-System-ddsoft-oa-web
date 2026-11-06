/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页的日历数据
 *
 * 依赖：../constants（节假日静态表）、@/utils/lunar（农历换算）
 * 被依赖：index.vue
 * 约束：迷你日历与月视图共用同一份 42 格数据（参考页两侧渲染的是同一个月），
 *      因此格子数据只描述「一天」，呈现方式交由各视图组件决定
 */

import { computed, ref } from 'vue';
import { solarToLunar } from '@/utils/lunar';
import { $t } from '@/locales';
import { DUTY_MARKS, MONTH_KEYS, SOLAR_HOLIDAY_KEYS, WEEK_LABELS_FULL_KEYS } from '../constants';
import type { CalendarCell, CalendarViewMode } from '../types';

/**
 * 翻页边界
 *
 * 参考页的迷你日历翻月有硬边界：date 模式下不允许翻到 1970-01 之前 / 2099-12 之后
 * （源码里是 "date"===b && e<=1970 && t<=0 与 e>=2099 && t>=11 两个判断）。
 * 这同时兜住了农历表的可用区间：边界月份连带相邻月份只到 1969-12 / 2100-01，
 * 都在自带表（1900-2100）内，不会出现「翻到远古月份农历文案变空」。
 */
const MIN_VIEW_MONTH = new Date(1970, 0, 1);
const MAX_VIEW_MONTH = new Date(2099, 11, 1);

/** 选中日期允许的最早/最晚（比翻月边界再宽一天，够覆盖跨月那一周） */
const MIN_SELECTED_DATE = new Date(1970, 0, 1);
const MAX_SELECTED_DATE = new Date(2099, 11, 31);

/** 把 Date 规整到当天零点，避免跨时区/夏令时导致的日期漂移 */
function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** 本地时区的 ISO 日期串（不能用 toISOString，那是 UTC，会在东八区退化成前一天） */
function toIso(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 取某天所在周的周日（参考页用 dayjs startOf('week')，默认周日起始） */
function startOfWeek(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay());
}

/**
 * 取某天的日历文字
 *
 * @param date 公历日期
 * @returns 展示文字 + 是否为节日
 *
 * 参考页的规则：
 *  1. 公历节日（如国庆节）优先，且显示为绿色；
 *  2. 其次是农历节日（如重阳节），同样显示为绿色；
 *  3. 其余显示农历日名，农历初一显示「初一」而不是月份名。
 */
function resolveLunarText(date: Date): { text: string; isHoliday: boolean } {
  const iso = toIso(date);
  const solarHolidayKey = SOLAR_HOLIDAY_KEYS[iso];
  if (solarHolidayKey) {
    return { text: $t(solarHolidayKey), isHoliday: true };
  }

  const info = solarToLunar(date);
  if (!info) {
    return { text: '', isHoliday: false };
  }

  return {
    text: info.festival || info.dayCn,
    isHoliday: Boolean(info.festival)
  };
}

/** 构建格子所需的公共上下文（避免函数参数超过规范上限 3 个） */
interface CellContext {
  /** 今天 */
  today: Date;
  /** 选中日期（决定「本周」灰带） */
  selected: Date;
  /** 「是否本月」的基准月 */
  refMonth: Date;
}

/**
 * 构建单个日期的格子数据
 *
 * @param date 该格日期
 * @param ctx 公共上下文（今天 / 选中日 / 基准月）
 */
function buildCell(date: Date, ctx: CellContext): CalendarCell {
  const iso = toIso(date);
  const { text, isHoliday } = resolveLunarText(date);

  /**
   * 「本周」灰带 = 选中日期所在周（周日起始）
   *
   * 为什么不是固定在今天那一周：参考页渲染迷你日历时用的是
   *   C(date) = date === selected ? (把周区间重置为选中日所在周, true) : date 在区间内
   * 即选中日期会立刻把灰带挪到自己那一周；初始 selected === today，看起来才像「本周」。
   */
  const weekStart = startOfWeek(ctx.selected);
  const todayIso = toIso(ctx.today);

  return {
    date,
    iso,
    day: date.getDate(),
    inMonth: date.getFullYear() === ctx.refMonth.getFullYear() && date.getMonth() === ctx.refMonth.getMonth(),
    isToday: iso === todayIso,
    isPast: iso < todayIso,
    isCurWeek: date.getTime() >= weekStart.getTime() && date.getTime() < weekStart.getTime() + 7 * 86400000,
    lunarText: text,
    isHoliday,
    duty: DUTY_MARKS[iso] ?? ''
  };
}

/** 构建某个月的 42 格（6 行 × 7 列，周日起始） */
function buildCells(month: Date, today: Date, selected: Date): CalendarCell[] {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  // 回退到当月第一周所在的周日，保证 42 格覆盖完整 6 行
  const gridStart = new Date(month.getFullYear(), month.getMonth(), 1 - firstDay.getDay());

  const ctx: CellContext = { today, selected, refMonth: month };
  const cells: CalendarCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    cells.push(buildCell(date, ctx));
  }
  return cells;
}

/** 构建选中日期所在周的 7 格（周视图的列） */
function buildWeekCells(selected: Date, today: Date): CalendarCell[] {
  const weekStart = startOfWeek(selected);
  const ctx: CellContext = {
    today,
    selected,
    refMonth: new Date(selected.getFullYear(), selected.getMonth(), 1)
  };
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index);
    return buildCell(date, ctx);
  });
}

/** 构建选中日期当天的 1 格（日视图的列） */
function buildDayCells(selected: Date, today: Date): CalendarCell[] {
  const ctx: CellContext = {
    today,
    selected,
    refMonth: new Date(selected.getFullYear(), selected.getMonth(), 1)
  };
  return [buildCell(selected, ctx)];
}

export function useCalendarGrid() {
  const today = startOfDay(new Date());

  /** 右侧主视图模式：日 / 周 / 月 */
  const viewMode = ref<CalendarViewMode>('month');
  /** 当前展示的月份（取当月 1 号，避免时区导致的跨月） */
  const viewMonth = ref(new Date(today.getFullYear(), today.getMonth(), 1));
  /** 迷你日历选中日期，初始为今天 */
  const selectedDate = ref(today);
  /** 选中日期的 ISO 串（各视图都用它判断哪个格子高亮） */
  const selectedIso = computed(() => toIso(selectedDate.value));

  const cells = computed(() => buildCells(viewMonth.value, today, selectedDate.value));

  /** 迷你日历表头：2026年 / 10月（参考页是两个字 span） */
  const miniYearLabel = computed(() => $t('calendar.miniYear', { year: viewMonth.value.getFullYear() }));
  const miniMonthLabel = computed(() =>
    $t('calendar.miniMonth', { month: $t(MONTH_KEYS[viewMonth.value.getMonth()]) })
  );

  /**
   * 左侧「今天 (周三)」标题
   *
   * 直接用 selectedDate 计算而不是从当前 42 格里反查：
   * 翻到别的月份时选中日期不在当月网格内，反查会退化成「今天」。
   */
  const selectedDateLabel = computed(() => {
    const date = selectedDate.value;
    const weekday = $t(WEEK_LABELS_FULL_KEYS[date.getDay()]);
    const isToday = toIso(date) === toIso(today);
    const prefix = isToday
      ? $t('calendar.today')
      : $t('calendar.monthDay', { month: $t(MONTH_KEYS[date.getMonth()]), day: date.getDate() });
    return `${prefix} (${weekday})`;
  });

  /** 是否正展示当月（决定顶部「今天」按钮是否为禁用态） */
  const isCurrentMonth = computed(
    () => viewMonth.value.getFullYear() === today.getFullYear() && viewMonth.value.getMonth() === today.getMonth()
  );

  /**
   * 右侧主视图的标题（随模式变化）
   *
   * 月：2026年10月
   * 周：10月19日 - 10月25日（跨月时首尾各带月份）
   * 日：2026年10月21日 星期三
   */
  const titleLabel = computed(() => {
    if (viewMode.value === 'day') {
      const date = selectedDate.value;
      return $t('calendar.dateFull', {
        year: date.getFullYear(),
        month: $t(MONTH_KEYS[date.getMonth()]),
        day: date.getDate(),
        weekday: $t(WEEK_LABELS_FULL_KEYS[date.getDay()])
      });
    }
    if (viewMode.value === 'week') {
      const week = buildWeekCells(selectedDate.value, today);
      const start = week[0].date;
      const end = week[6].date;
      const startText = $t('calendar.monthDay', { month: $t(MONTH_KEYS[start.getMonth()]), day: start.getDate() });
      const endText = $t('calendar.monthDay', { month: $t(MONTH_KEYS[end.getMonth()]), day: end.getDate() });
      return `${startText} - ${endText}`;
    }
    // 日程列表视图按月翻页，标题与月视图一致
    return $t('calendar.calNavLabel', {
      year: viewMonth.value.getFullYear(),
      month: $t(MONTH_KEYS[viewMonth.value.getMonth()])
    });
  });

  /** 时间轴视图的日期列：日视图 1 列、周视图 7 列（同一套网格组件复用） */
  const timeGridDays = computed(() => {
    if (viewMode.value === 'month' || viewMode.value === 'agenda') return [];
    if (viewMode.value === 'day') return buildDayCells(selectedDate.value, today);
    return buildWeekCells(selectedDate.value, today);
  });

  /** 翻月：只换展示的月份，不动选中日期（与参考页一致） */
  function shiftMonth(offset: number) {
    const next = new Date(viewMonth.value.getFullYear(), viewMonth.value.getMonth() + offset, 1);
    if (next < MIN_VIEW_MONTH || next > MAX_VIEW_MONTH) return;
    viewMonth.value = next;
  }

  /**
   * 按当前模式翻页（迷你日历与主视图共用这一个入口）
   *
   * 月视图：只换月、保留选中日（参考页行为）
   * 周视图：选中日 ±7 天
   * 日视图：选中日 ±1 天
   */
  function shiftPeriod(offset: number) {
    if (viewMode.value === 'month' || viewMode.value === 'agenda') {
      shiftMonth(offset);
      return;
    }
    const step = viewMode.value === 'week' ? 7 : 1;
    const base = selectedDate.value;
    const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offset * step);
    if (next < MIN_SELECTED_DATE || next > MAX_SELECTED_DATE) return;
    selectedDate.value = next;
    viewMonth.value = new Date(next.getFullYear(), next.getMonth(), 1);
  }

  function goToday() {
    viewMonth.value = new Date(today.getFullYear(), today.getMonth(), 1);
    selectedDate.value = today;
  }

  /** 点击迷你日历某天：切到该天所在月份并选中 */
  function selectDate(iso: string) {
    const picked = cells.value.find(cell => cell.iso === iso);
    if (!picked) return;
    selectedDate.value = picked.date;
    const month = new Date(picked.date.getFullYear(), picked.date.getMonth(), 1);
    if (month < MIN_VIEW_MONTH || month > MAX_VIEW_MONTH) return;
    viewMonth.value = month;
  }

  /** 切换主视图模式（日 / 周 / 月） */
  function setViewMode(mode: CalendarViewMode) {
    viewMode.value = mode;
  }

  return {
    today,
    viewMode,
    cells,
    timeGridDays,
    viewMonth,
    selectedDate,
    selectedIso,
    titleLabel,
    miniYearLabel,
    miniMonthLabel,
    selectedDateLabel,
    isCurrentMonth,
    shiftPeriod,
    goToday,
    selectDate,
    setViewMode
  };
}
