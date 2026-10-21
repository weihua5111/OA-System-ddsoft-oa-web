/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页的静态数据
 *
 * 依赖：无
 * 被依赖：本目录下的 components/* 与 composables/*
 * 约束：所有数值/文案均取自参考页快照（2026 年 10 月），改动前先确认是否需要同步参考页
 */

import type { CalendarSubscription, CreateMenuItem } from './types';

/** 迷你日历表头：一 二 三 四 五 六 */
export const WEEK_LABELS_SHORT = ['日', '一', '二', '三', '四', '五', '六'] as const;

/** 月视图表头：周日 周一 …（同时用于「今天 (周三)」标题的星期后缀） */
export const WEEK_LABELS_FULL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

/**
 * 公历节日名（显示为绿色）
 *
 * 只收录参考页快照里实际出现过的条目，其余日期留空——静态页不臆造未验证的节假日数据。
 */
export const SOLAR_HOLIDAYS: Record<string, string> = {
  '2026-10-01': '国庆节'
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
  { id: 'personal', name: '1545', color: 'rgb(0, 185, 150)', enabled: true },
  { id: 'collaboration', name: '协作日历', color: 'rgb(255, 120, 43)', enabled: true },
  { id: 'oa-system', name: '智能办公管理系统', color: 'rgb(14, 98, 255)', enabled: true }
];

/**
 * 左上角「创建」下拉菜单项
 *
 * 图标必须存在于离线图标包（src/assets/iconify/local-icon-bundle.json），
 * 否则运行时会退化为网络请求，首屏图标迟到。
 */
export const CREATE_MENU_ITEMS: CreateMenuItem[] = [
  { key: 'okr', label: '新建OKR目标', icon: 'carbon:trophy', path: '/okr/objective' },
  { key: 'task', label: '新建任务', icon: 'carbon:task', path: '/collab-task/lifecycle/create' },
  { key: 'project', label: '新建项目', icon: 'carbon:folder', path: '/project' },
  { key: 'flow', label: '新建流程', icon: 'ion:git-branch-outline', path: '/workflow/start' }
];
