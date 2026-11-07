/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页的静态数据
 *
 * 依赖：无
 * 被依赖：本目录下的 components/* 与 composables/*
 * 约束：所有数值/文案均取自参考页快照（2026 年 10 月），改动前先确认是否需要同步参考页
 */

import type { CalendarSubscription, CreateMenuItem } from './types';

/** 迷你日历表头：一 二 三 四 五 六（改用 i18n 键，组件侧按当前语言取） */
export const WEEK_LABELS_SHORT_KEYS = [
  'calendar.weekSun',
  'calendar.weekMon',
  'calendar.weekTue',
  'calendar.weekWed',
  'calendar.weekThu',
  'calendar.weekFri',
  'calendar.weekSat'
] as const;

/** 月视图表头：周日 周一 …（同时用于「今天 (周三)」标题的星期后缀） */
export const WEEK_LABELS_FULL_KEYS = [
  'calendar.weekFullSun',
  'calendar.weekFullMon',
  'calendar.weekFullTue',
  'calendar.weekFullWed',
  'calendar.weekFullThu',
  'calendar.weekFullFri',
  'calendar.weekFullSat'
] as const;

/** 月份名（英文用 January…December，中文用 1月…12月） */
export const MONTH_KEYS = [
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
] as const;

/**
 * 公历节日名（显示为绿色）
 *
 * 只收录参考页快照里实际出现过的条目，其余日期留空——静态页不臆造未验证的节假日数据。
 * 值为 i18n 键，取值时按当前语言解析。
 */
export const SOLAR_HOLIDAY_KEYS: Record<string, string> = {
  '2026-10-01': 'calendar.holidayNationalDay'
};

/**
 * 法定节假日角标（休 / 班）
 *
 * 只收录参考页快照里实际出现过的条目（2026 年中秋尾段 + 国庆假期 + 国庆调休）。
 * 其余日期无数据 → 不显示角标，这是静态页的已知边界，接真实节假日数据源后可去掉本表。
 */
export const DUTY_MARKS: Record<string, '休' | '班'> = {
  '2026-09-27': '休',
  '2026-10-01': '休',
  '2026-10-02': '休',
  '2026-10-03': '休',
  '2026-10-04': '休',
  '2026-10-05': '休',
  '2026-10-06': '休',
  '2026-10-07': '休',
  '2026-10-10': '班'
};

/** 「日历管理」列表项（参考页快照里的三个日历） */
export const CALENDAR_SUBSCRIPTIONS: CalendarSubscription[] = [
  { id: 'personal', nameKey: 'calendar.personalCalendar', color: 'rgb(0, 185, 150)', enabled: true },
  { id: 'collaboration', nameKey: 'calendar.subCollaboration', color: 'rgb(255, 120, 43)', enabled: true },
  { id: 'oa-system', nameKey: 'calendar.subOaSystem', color: 'rgb(14, 98, 255)', enabled: true }
];

/**
 * 左上角「创建」下拉菜单项
 *
 * 图标必须存在于离线图标包（src/assets/iconify/local-icon-bundle.json），
 * 否则运行时会退化为网络请求，首屏图标迟到。
 */
export const CREATE_MENU_ITEMS: CreateMenuItem[] = [
  // 20261107-chenweihua-改：新建日程入口从工具栏右上角统一收进这里（无 path = 页面自身弹编辑器）
  { key: 'event', labelKey: 'calendar.createEvent', icon: 'carbon:calendar-add' },
  { key: 'okr', labelKey: 'calendar.createOkr', icon: 'carbon:trophy', path: '/okr/objective' },
  { key: 'task', labelKey: 'calendar.createTask', icon: 'carbon:task', path: '/collab-task/lifecycle/create' },
  { key: 'project', labelKey: 'calendar.createProject', icon: 'carbon:folder', path: '/project' },
  { key: 'flow', labelKey: 'calendar.createFlow', icon: 'ion:git-branch-outline', path: '/workflow/workflow/start' }
];

/**
 * 日历订阅（左侧「日历管理」的勾选项）
 *
 * id 与「视图过滤维度」一一对应：personal / flow / holiday。
 * 与旧版静态三项（个人 / 协作 / OA系统）的区别：每一项都真实控制一类内容，
 * 勾选即从视图里移除该来源，不存在勾了没反应的装饰项。
 */
export const CALENDAR_SOURCE_OPTIONS: CalendarSubscription[] = [
  { id: 'personal', nameKey: 'calendar.subPersonal', color: '#0E62FF', enabled: true },
  { id: 'flow', nameKey: 'calendar.subFlow', color: '#00B996', enabled: true },
  { id: 'holiday', nameKey: 'calendar.subHoliday', color: '#FF434D', enabled: true }
];

/** 日程类型选项（label 在组件里按当前语言取，避免模块加载时锁死语言） */
export const EVENT_TYPE_OPTION_KEYS = [
  { value: 'personal', labelKey: 'calendar.typePersonal' },
  { value: 'meeting', labelKey: 'calendar.typeMeeting' },
  { value: 'task', labelKey: 'calendar.typeTask' },
  { value: 'birthday', labelKey: 'calendar.typeBirthday' },
  { value: 'holiday', labelKey: 'calendar.typeHoliday' }
] as const;

/** 重复规则选项 */
export const RECURRENCE_OPTION_KEYS = [
  { value: 'NONE', labelKey: 'calendar.recurNone' },
  { value: 'DAILY', labelKey: 'calendar.recurDaily' },
  { value: 'WEEKLY', labelKey: 'calendar.recurWeekly' },
  { value: 'MONTHLY', labelKey: 'calendar.recurMonthly' },
  { value: 'YEARLY', labelKey: 'calendar.recurYearly' }
] as const;

/** 提醒选项（分钟） */
export const REMIND_OPTION_KEYS = [
  { value: null, labelKey: 'calendar.remindNone' },
  { value: 0, labelKey: 'calendar.remindAtTime' },
  { value: 5, labelKey: 'calendar.remind5' },
  { value: 15, labelKey: 'calendar.remind15' },
  { value: 30, labelKey: 'calendar.remind30' },
  { value: 60, labelKey: 'calendar.remind60' },
  { value: 1440, labelKey: 'calendar.remind1Day' }
] as const;
