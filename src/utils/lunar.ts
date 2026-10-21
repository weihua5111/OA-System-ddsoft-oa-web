/* eslint-disable no-bitwise -- 农历表本身按位编码（bit0-3=闰月月份、bit16=闰月大小、其余=各月大小），位运算不可替代 */

/**
 * 20261022-chenweihua-农历（阴历）日期转换工具（公历 ⇄ 农历）
 *
 * 依赖：无
 * 被依赖：views/_business/calendar/index.vue、views/_business/rili-calendar/composables/useCalendarGrid.ts
 *
 * 为什么整体换掉原来的表（原表有错，且换算结果系统性偏早约 28 天）：
 *  原实现用的是另一套民间流传的编码表（214 条），与标准表存在错位，
 *  实测 2026-02-17（真实春节 / 正月初一）被判成「正月廿八」，2026-09-25（真实中秋 / 八月十五）被判成「九月十一」。
 *  现表取自 calendar.js 作者 JJonline 的公开标准表（npm 包 js-calendar-converter 的
 *  src/constant/Lunar.js 中 lunarInfo，取 1900-2100 段，与原表逐项一致），
 *  并与该包官方实现做过全量逐日双向交叉校验（1900-01-31 ~ 2100-12-31，0 处不一致）。
 *
 * 为什么表边界必须写死：
 *  LUNAR_INFO 是定长数组，越界索引拿到 undefined，而 `undefined & 0xf` 的结果是 0 ——
 *  闰月被当成「无闰月」、每月被当成 29 天，换算会「看起来有结果但全是错的」，
 *  静默错值比直接报错更危险。
 *
 * 编码含义：低 4 位 = 闰月月份（0 表示无闰月），bit16 = 闰月是否 30 天，bit4~15 = 各月是否 30 天。
 */

/** 农历信息表：1900-2100 年，每条编码一年 */
const LUNAR_INFO = [
  0x04bd8,
  0x04ae0,
  0x0a570,
  0x054d5,
  0x0d260,
  0x0d950,
  0x16554,
  0x056a0,
  0x09ad0,
  0x055d2, // 1900-1909
  0x04ae0,
  0x0a5b6,
  0x0a4d0,
  0x0d250,
  0x1d255,
  0x0b540,
  0x0d6a0,
  0x0ada2,
  0x095b0,
  0x14977, // 1910-1919
  0x04970,
  0x0a4b0,
  0x0b4b5,
  0x06a50,
  0x06d40,
  0x1ab54,
  0x02b60,
  0x09570,
  0x052f2,
  0x04970, // 1920-1929
  0x06566,
  0x0d4a0,
  0x0ea50,
  0x16a95,
  0x05ad0,
  0x02b60,
  0x186e3,
  0x092e0,
  0x1c8d7,
  0x0c950, // 1930-1939
  0x0d4a0,
  0x1d8a6,
  0x0b550,
  0x056a0,
  0x1a5b4,
  0x025d0,
  0x092d0,
  0x0d2b2,
  0x0a950,
  0x0b557, // 1940-1949
  0x06ca0,
  0x0b550,
  0x15355,
  0x04da0,
  0x0a5b0,
  0x14573,
  0x052b0,
  0x0a9a8,
  0x0e950,
  0x06aa0, // 1950-1959
  0x0aea6,
  0x0ab50,
  0x04b60,
  0x0aae4,
  0x0a570,
  0x05260,
  0x0f263,
  0x0d950,
  0x05b57,
  0x056a0, // 1960-1969
  0x096d0,
  0x04dd5,
  0x04ad0,
  0x0a4d0,
  0x0d4d4,
  0x0d250,
  0x0d558,
  0x0b540,
  0x0b6a0,
  0x195a6, // 1970-1979
  0x095b0,
  0x049b0,
  0x0a974,
  0x0a4b0,
  0x0b27a,
  0x06a50,
  0x06d40,
  0x0af46,
  0x0ab60,
  0x09570, // 1980-1989
  0x04af5,
  0x04970,
  0x064b0,
  0x074a3,
  0x0ea50,
  0x06b58,
  0x05ac0,
  0x0ab60,
  0x096d5,
  0x092e0, // 1990-1999
  0x0c960,
  0x0d954,
  0x0d4a0,
  0x0da50,
  0x07552,
  0x056a0,
  0x0abb7,
  0x025d0,
  0x092d0,
  0x0cab5, // 2000-2009
  0x0a950,
  0x0b4a0,
  0x0baa4,
  0x0ad50,
  0x055d9,
  0x04ba0,
  0x0a5b0,
  0x15176,
  0x052b0,
  0x0a930, // 2010-2019
  0x07954,
  0x06aa0,
  0x0ad50,
  0x05b52,
  0x04b60,
  0x0a6e6,
  0x0a4e0,
  0x0d260,
  0x0ea65,
  0x0d530, // 2020-2029
  0x05aa0,
  0x076a3,
  0x096d0,
  0x04afb,
  0x04ad0,
  0x0a4d0,
  0x1d0b6,
  0x0d250,
  0x0d520,
  0x0dd45, // 2030-2039
  0x0b5a0,
  0x056d0,
  0x055b2,
  0x049b0,
  0x0a577,
  0x0a4b0,
  0x0aa50,
  0x1b255,
  0x06d20,
  0x0ada0, // 2040-2049
  0x14b63,
  0x09370,
  0x049f8,
  0x04970,
  0x064b0,
  0x168a6,
  0x0ea50,
  0x06aa0,
  0x1a6c4,
  0x0aae0, // 2050-2059
  0x092e0,
  0x0d2e3,
  0x0c960,
  0x0d557,
  0x0d4a0,
  0x0da50,
  0x05d55,
  0x056a0,
  0x0a6d0,
  0x055d4, // 2060-2069
  0x052d0,
  0x0a9b8,
  0x0a950,
  0x0b4a0,
  0x0b6a6,
  0x0ad50,
  0x055a0,
  0x0aba4,
  0x0a5b0,
  0x052b0, // 2070-2079
  0x0b273,
  0x06930,
  0x07337,
  0x06aa0,
  0x0ad50,
  0x14b55,
  0x04b60,
  0x0a570,
  0x054e4,
  0x0d160, // 2080-2089
  0x0e968,
  0x0d520,
  0x0daa0,
  0x16aa6,
  0x056d0,
  0x04ae0,
  0x0a9d4,
  0x0a2d0,
  0x0d150,
  0x0f252, // 2090-2099
  0x0d520 // 2100
];

/** 表覆盖的年份范围 */
const TABLE_START_YEAR = 1900;
const TABLE_END_YEAR = 2100;

/** 农历月中文名（不含「月」字） */
const LUNAR_MONTH_CN = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];

/** 农历日中文名 */
const LUNAR_DAY_CN = [
  '初一',
  '初二',
  '初三',
  '初四',
  '初五',
  '初六',
  '初七',
  '初八',
  '初九',
  '初十',
  '十一',
  '十二',
  '十三',
  '十四',
  '十五',
  '十六',
  '十七',
  '十八',
  '十九',
  '二十',
  '廿一',
  '廿二',
  '廿三',
  '廿四',
  '廿五',
  '廿六',
  '廿七',
  '廿八',
  '廿九',
  '三十'
];

/** 农历传统节日（按「农历月-日」索引） */
const LUNAR_FESTIVALS: Record<string, string> = {
  '1-1': '春节',
  '1-15': '元宵节',
  '2-2': '龙抬头',
  '5-5': '端午节',
  '7-7': '七夕',
  '7-15': '中元节',
  '8-15': '中秋节',
  '9-9': '重阳节',
  '12-8': '腊八节',
  '12-23': '小年'
};

/** 农历换算结果 */
export interface LunarDate {
  /** 农历年 */
  year: number;
  /** 农历月（1-12） */
  month: number;
  /** 农历日（1-30） */
  day: number;
  /** 是否闰月 */
  isLeap: boolean;
  /** 农历月中文名，如「闰四月」「正月」 */
  monthCn: string;
  /** 农历日中文名，如「初一」「廿二」 */
  dayCn: string;
  /** 传统节日名（非节日为空串） */
  festival: string;
  /** 展示文案：节日 > 农历初一显示月名 > 农历日名 */
  display: string;
}

/** 取表项；年份越界返回 0（调用方据此判定超范围） */
function tableValue(year: number): number {
  if (year < TABLE_START_YEAR || year > TABLE_END_YEAR) return 0;
  return LUNAR_INFO[year - TABLE_START_YEAR] ?? 0;
}

/** 该农历年的闰月月份（0 表示无闰月） */
export function lunarLeapMonth(year: number): number {
  return tableValue(year) & 0xf;
}

/** 该农历年闰月的天数（无闰月返回 0） */
function leapDays(year: number): number {
  if (!lunarLeapMonth(year)) return 0;
  return tableValue(year) & 0x10000 ? 30 : 29;
}

/**
 * 该农历年某个月（非闰月）的天数
 *
 * 闰月是额外的第 13 个月，由调用方的循环单独插入，
 * 这里不能把同名月替换成闰月 —— 否则该月长度会算错，后续月份整体偏移。
 */
function lunarMonthDays(year: number, month: number): number {
  if (month < 1 || month > 12) return 29;
  const info = tableValue(year);
  if (!info) return 29;
  return info & (0x10000 >> month) ? 30 : 29;
}

/** 该农历年的总天数 */
function lunarYearDays(year: number): number {
  const info = tableValue(year);
  if (!info) return 0;
  let sum = 348; // 12 个月 × 29 天
  for (let bit = 0x8000; bit > 0x8; bit >>= 1) {
    sum += info & bit ? 1 : 0;
  }
  return sum + leapDays(year);
}

/** 把入参规整成本地时区的 Date（'YYYY-MM-DD' 字符串按本地日期解析，避免 UTC 偏移串日） */
function toLocalDate(value: Date | number | string): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value.trim());
  if (parts) return new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
  return new Date(value);
}

/** 扣减整年后的定位结果 */
interface YearPosition {
  /** 农历年 */
  year: number;
  /** 落在该农历年内的天数偏移 */
  offset: number;
}

/** 扣减逐月后的定位结果 */
interface MonthPosition {
  /** 农历月（1-12） */
  month: number;
  /** 农历日（1-30） */
  day: number;
  /** 是否闰月 */
  isLeap: boolean;
}

/**
 * 第一步：扣减整年，定位到目标农历年
 *
 * @param offset 距 1900-01-31 的天数
 * @returns 农历年与年内偏移；超出表范围返回 null
 */
function locateLunarYear(offset: number): YearPosition | null {
  let year = TABLE_START_YEAR;
  let temp = 0;
  let rest = offset;
  for (; year <= TABLE_END_YEAR && rest > 0; year += 1) {
    temp = lunarYearDays(year);
    rest -= temp;
  }
  if (rest < 0) {
    rest += temp;
    year -= 1;
  }
  if (year > TABLE_END_YEAR) return null;
  return { year, offset: rest };
}

/**
 * 第二步：扣减逐月，定位到目标农历月日（闰月插在同名月之后）
 *
 * @param year 农历年
 * @param offset 年内天数偏移
 * @returns 农历月/日；越界返回 null
 */
function locateLunarMonth(year: number, offset: number): MonthPosition | null {
  const leap = lunarLeapMonth(year);
  let isLeap = false;
  let month = 1;
  let temp = 0;
  let rest = offset;

  for (; month < 13 && rest > 0; month += 1) {
    if (leap > 0 && month === leap + 1 && !isLeap) {
      // 闰月：先回退到闰月再扣天数，循环自增后回到 leap + 1
      month -= 1;
      isLeap = true;
      temp = leapDays(year);
    } else {
      temp = lunarMonthDays(year, month);
    }
    if (isLeap && month === leap + 1) {
      isLeap = false;
    }
    rest -= temp;
  }

  // 恰好落在闰月最后一天的边界修正
  if (rest === 0 && leap > 0 && month === leap + 1) {
    if (isLeap) {
      isLeap = false;
    } else {
      isLeap = true;
      month -= 1;
    }
  }
  if (rest < 0) {
    rest += temp;
    month -= 1;
  }

  if (month < 1 || month > 12) return null;
  return { month, day: rest + 1, isLeap };
}

/** 组装展示用的农历信息 */
function buildLunarInfo(raw: { year: number; month: number; day: number; isLeap: boolean }): LunarDate {
  const { year, month, day, isLeap } = raw;
  const dayCn = LUNAR_DAY_CN[day - 1] ?? '';
  const festival = LUNAR_FESTIVALS[`${month}-${day}`] ?? '';
  return {
    year,
    month,
    day,
    isLeap,
    monthCn: `${isLeap ? '闰' : ''}${LUNAR_MONTH_CN[month - 1]}月`,
    dayCn,
    festival,
    // 农历初一展示月名（不带「闰」前缀，闰月初一与同名月初一同形）
    display: festival || (day === 1 ? `${LUNAR_MONTH_CN[month - 1]}月` : dayCn)
  };
}

/**
 * 公历 → 农历
 *
 * @param date 公历日期（Date / 时间戳 / 'YYYY-MM-DD'）
 * @returns 农历信息；超出 1900-2100 范围或日期非法返回 null
 */
export function solarToLunar(date: Date | number | string): LunarDate | null {
  const d = toLocalDate(date);
  if (Number.isNaN(d.getTime())) return null;

  // 用 UTC 计算「距 1900-01-31 的天数」，避免本地时区与夏令时造成的偏移
  const offset = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1900, 0, 31)) / 86400000);
  if (offset < 0) return null;

  const yearPosition = locateLunarYear(offset);
  if (!yearPosition) return null;

  const monthPosition = locateLunarMonth(yearPosition.year, yearPosition.offset);
  if (!monthPosition) return null;

  return buildLunarInfo({ year: yearPosition.year, ...monthPosition });
}

/**
 * 农历 → 公历的入参
 *
 * 为什么用对象而不是 4 个位置参数：项目规范限制 max-params ≤ 3，
 * 且对象形式便于以后追加参数而不破坏既有调用方。
 */
export interface LunarTarget {
  /** 农历年 */
  year: number;
  /** 农历月（1-12） */
  month: number;
  /** 农历日（1-30） */
  day: number;
  /** 是否闰月，默认 false */
  isLeap?: boolean;
}

/**
 * 农历 → 公历
 *
 * @param target 农历日期
 * @returns 公历日期；越界或该年无此闰月返回 null
 */
export function lunarToSolar(target: LunarTarget): Date | null {
  const { year, month, day, isLeap = false } = target;
  if (year < TABLE_START_YEAR || year > TABLE_END_YEAR) return null;
  if (month < 1 || month > 12) return null;

  const leap = lunarLeapMonth(year);
  if (isLeap && leap !== month) return null;

  const monthLength = isLeap ? leapDays(year) : lunarMonthDays(year, month);
  if (day < 1 || day > monthLength) return null;

  // 距 1900-01-31 的天数：先扣完整年，再扣完整月（闰月排在同名月之后）
  let offset = 0;
  for (let y = TABLE_START_YEAR; y < year; y += 1) {
    offset += lunarYearDays(y);
  }
  for (let m = 1; m < month; m += 1) {
    offset += lunarMonthDays(year, m);
    if (m === leap) offset += leapDays(year);
  }
  if (isLeap) {
    // 闰月排在同名月之后，需要额外跳过同名月
    offset += lunarMonthDays(year, month);
  }
  offset += day - 1;

  const base = new Date(1900, 0, 31);
  base.setDate(base.getDate() + offset);
  return base;
}

/**
 * 取某一天要显示在日历单元格上的农历文字
 * - 节日优先（春节、中秋节……）
 * - 农历初一显示月名（正月、腊月）
 * - 其余显示日名（廿二）
 */
export function getLunarLabel(date: Date | number | string): string {
  const info = solarToLunar(date);
  if (!info) return '';
  return info.display;
}
