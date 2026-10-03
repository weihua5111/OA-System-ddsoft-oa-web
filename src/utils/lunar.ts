/**
 * 农历（阴历）日期转换工具
 * Lunar-to-solar / Solar-to-lunar conversion utilities.
 *
 * 数据来源：经典 1900-2099 农历编码表（每一年 16 位编码，业界公开算法）。
 * 仅供日历 UI 展示使用，不保证节气/星宿等扩展精度。
 */

/** 农历月份中文名（不含"闰"字，闰月由调用者加"闰"前缀） */
const LUNAR_MONTH_CN = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];

/** 农历日期中文名（初/十/廿/卅） */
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

/** 特殊日期中文名（节日按 2025 之后的常见说法简化） */
const LUNAR_SPECIAL: Record<string, string> = {
  '1-1': '春节',
  '1-15': '元宵',
  '2-2': '龙抬头',
  '5-5': '端午',
  '7-7': '七夕',
  '7-15': '中元',
  '8-15': '中秋',
  '9-9': '重阳',
  '12-8': '腊八',
  '12-23': '小年'
};

/**
 * 1900-2099 农历信息表。每个十六进制数编码一年：
 * - bit 15..4（12 位）：对应 1..12 月每月大小（0=29 天，1=30 天）
 * - bit 3..0（4 位）：高 3 位为闰月月份（0 表示无闰月），最低位为闰月大小（0=29，1=30）
 */
const LUNAR_INFO: number[] = [
  0x04bd8,
  0x04ae0,
  0x0a570,
  0x054e5,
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
  0x06e95,
  0x05ad0,
  0x02b60,
  0x186e3,
  0x092e0,
  0x1c8d7,
  0x0c950, // 1930-1939
  0x0d4a0,
  0x1d8a6,
  0x0b540,
  0x0b6a0,
  0x195a6,
  0x095b0,
  0x049b0,
  0x0a974,
  0x0a4b0,
  0x0b27a, // 1940-1949
  0x06a50,
  0x06d40,
  0x0af46,
  0x0ab60,
  0x09570,
  0x04af5,
  0x04970,
  0x064b0,
  0x074a3,
  0x0ea50, // 1950-1959
  0x06b58,
  0x055c0,
  0x0ab60,
  0x096d5,
  0x092e0,
  0x0c960,
  0x0d954,
  0x0d4a0,
  0x0da50,
  0x07552, // 1960-1969
  0x056a0,
  0x0abb7,
  0x025d0,
  0x092d0,
  0x0cab5,
  0x0a950,
  0x0b4a0,
  0x0baa4,
  0x0ad50,
  0x055d9, // 1970-1979
  0x04ba0,
  0x0a5b0,
  0x15176,
  0x052b0,
  0x0a930,
  0x07954,
  0x06aa0,
  0x0ad50,
  0x05b52,
  0x04b60, // 1980-1989
  0x0a6e6,
  0x0a4e0,
  0x0d260,
  0x0ea65,
  0x0d530,
  0x05aa0,
  0x076a3,
  0x096d0,
  0x04afb,
  0x04ad0, // 1990-1999
  0x0a4d0,
  0x0d0d3,
  0x0d250,
  0x0d520,
  0x0dd45,
  0x0b5a0,
  0x056d0,
  0x055b2,
  0x049b0,
  0x0a577, // 2000-2009
  0x0a4b0,
  0x0aa50,
  0x1b255,
  0x09d40,
  0x0ea50,
  0x0d4e0,
  0x0f6a6,
  0x0a4d0,
  0x0d250,
  0x1d255, // 2010-2019
  0x0b540,
  0x0d6a0,
  0x0b6f2,
  0x0c5b0,
  0x0a950,
  0x15695,
  0x07550,
  0x056a0,
  0x0ad50,
  0x055d2, // 2020-2029
  0x04b60,
  0x0a5b0,
  0x0ab55,
  0x09570,
  0x04af5,
  0x04970,
  0x06564,
  0x0d4a0,
  0x0ea50,
  0x06e95, // 2030-2039
  0x05ad0,
  0x02b60,
  0x186e3,
  0x092e0,
  0x1c8d7,
  0x0c950,
  0x0d4a0,
  0x1d8a6,
  0x0b540,
  0x0b6a0, // 2040-2049
  0x195a6,
  0x095b0,
  0x049b0,
  0x0a974,
  0x0a4b0,
  0x0b27a,
  0x06a50,
  0x06d40,
  0x0af46,
  0x0ab60, // 2050-2059
  0x09570,
  0x04af5,
  0x04970,
  0x064b0,
  0x074a3,
  0x0ea50,
  0x06b58,
  0x055c0,
  0x0ab60,
  0x096d5, // 2060-2069
  0x092e0,
  0x0c960,
  0x0d954,
  0x0d4a0,
  0x0da50,
  0x07552,
  0x056a0,
  0x0abb7,
  0x025d0,
  0x092d0, // 2070-2079
  0x0cab5,
  0x0a950,
  0x0b4a0,
  0x0baa4,
  0x0ad50,
  0x055d9,
  0x04ba0,
  0x0a5b0,
  0x15176,
  0x052b0, // 2080-2089
  0x0a930,
  0x07954,
  0x06aa0,
  0x0ad50,
  0x05b52,
  0x04b60,
  0x0a6e6,
  0x0a4e0,
  0x0d260,
  0x0ea65, // 2090-2099
  0x0d530,
  0x05aa0,
  0x076a3,
  0x096d0,
  0x04afb,
  0x04ad0,
  0x0a4d0,
  0x0d0d3,
  0x0d250,
  0x0d520, // 2100-2109 (备查)
  0x0dd45,
  0x0b5a0,
  0x056d0,
  0x055b2
];

/** 该年农历的总天数（按 LUNAR_INFO 推算） */
function lunarYearDays(year: number): number {
  let sum = 29 * 12;
  const info = LUNAR_INFO[year - 1900];
  if (!info) return 0;
  for (let i = 0x8000; i > 0x8; i >>= 1) {
    if (info & i) sum += 1;
  }
  return sum + (lunarLeapMonth(year) ? lunarLeapDays(year) : 0);
}

/** 该年闰月月份（0 表示无闰月） */
export function lunarLeapMonth(year: number): number {
  const info = LUNAR_INFO[year - 1900];
  if (!info) return 0;
  return info & 0xf;
}

/** 该年闰月天数 */
function lunarLeapDays(year: number): number {
  const info = LUNAR_INFO[year - 1900];
  if (!info) return 0;
  return info & 0x10000 ? 30 : 29;
}

/** 该年非闰月各月天数（数组下标 0..11 对应农历 1..12 月） */
function lunarMonthDays(year: number, month: number): number {
  const info = LUNAR_INFO[year - 1900];
  if (!info) return 29;
  return info & (0x10000 >> month) ? 30 : 29;
}

/**
 * 农历转公历：通过累加每月天数定位公历日期。
 * 仅在 LunarInfo 表范围内可用（1900-2099）。
 */
export function lunarToSolar(year: number, month: number, day: number, isLeap = false): Date | null {
  if (year < 1900 || year > 2099) return null;
  // 农历 1900-01-01 == 公历 1900-01-31
  let offset = 0;
  for (let y = 1900; y < year; y++) {
    offset += lunarYearDays(y);
  }
  const leap = lunarLeapMonth(year);
  // 加到目标月之前的天数
  for (let m = 1; m < month; m++) {
    offset += lunarMonthDays(year, m);
  }
  if (isLeap) {
    if (leap !== month) return null;
    offset += lunarMonthDays(year, month);
  }
  offset += day - 1;
  const base = new Date(1900, 0, 31);
  base.setDate(base.getDate() + offset);
  return base;
}

/**
 * 公历转农历：定位该日的农历年月日与是否闰月。
 * 范围外的日期返回 null。
 */
export function solarToLunar(date: Date | number | string): {
  year: number;
  month: number;
  day: number;
  isLeap: boolean;
  monthCn: string;
  dayCn: string;
  display: string;
} | null {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  let offset = Math.floor((d.getTime() - new Date(1900, 0, 31).getTime()) / 86400000);
  if (offset < 0) return null;

  // 1. 累加整年天数，定位到目标农历年
  let year = 1900;
  let yearDays = 0;
  while (year <= 2099) {
    yearDays = lunarYearDays(year);
    if (offset < yearDays) break;
    offset -= yearDays;
    year += 1;
  }
  if (year > 2099) return null;

  // 2. 累加逐月天数，定位到目标农历月（闰月按实际位置插入）
  const leap = lunarLeapMonth(year);
  let mIter = 1;
  let monthDays = 0;
  while (mIter <= 12) {
    monthDays = lunarMonthDays(year, mIter);
    if (offset < monthDays) {
      return buildLunarInfo(year, mIter, offset + 1, false);
    }
    offset -= monthDays;
    if (leap > 0 && mIter === leap) {
      // 闰月跟在原月之后；若 offset 落在闰月内部，立即返回
      const leapDays = lunarLeapDays(year);
      if (offset < leapDays) {
        return buildLunarInfo(year, mIter, offset + 1, true);
      }
      offset -= leapDays;
    }
    mIter += 1;
  }
  return null;
}

/** 构造返回对象：月份中文 + 日期中文 + 完整展示文字 */
function buildLunarInfo(year: number, month: number, day: number, isLeap: boolean) {
  const monthCn = `${isLeap ? '闰' : ''}${LUNAR_MONTH_CN[month - 1]}月`;
  const festival = LUNAR_SPECIAL[`${month}-${day}`];
  // 农历初一：展示月份（"七月"）；节日：展示节日名；其他：展示日（"廿二"）
  let display: string;
  if (festival) {
    display = festival;
  } else if (day === 1) {
    display = `${LUNAR_MONTH_CN[month - 1]}月`;
  } else {
    display = LUNAR_DAY_CN[day - 1];
  }
  const dayCn = day === 1 ? `${LUNAR_MONTH_CN[month - 1]}月` : LUNAR_DAY_CN[day - 1];
  return { year, month, day, isLeap, monthCn, dayCn, display };
}

/**
 * 简便：取某一天要显示在日历单元格上的农历文字。
 * - 初一显示月份（"七月"、"腊月"）
 * - 廿一/廿二等直接显示日（"廿二"）
 * - 节日优先（"春节"、"中秋"）
 */
export function getLunarLabel(date: Date | number | string): string {
  const info = solarToLunar(date);
  if (!info) return '';
  return info.display;
}
