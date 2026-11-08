/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页的类型定义
 *
 * 依赖：无（纯类型声明）
 * 被依赖：本目录下 index.vue / components/* / composables/*
 * 约束：字段命名与参考页 DOM 的 class 语义保持一一对应，便于逐像素比对
 */

/** 右侧主视图模式：日 / 周 / 月 / 日程列表 */
export type CalendarViewMode = 'day' | 'week' | 'month' | 'agenda';

/** 法定节假日角标：休 / 班 / 无 */
export type DutyMark = '' | '休' | '班';

/**
 * 日历单元格
 *
 * 迷你日历与月视图共用同一份 42 格数据（参考页两侧渲染的是同一个月），
 * 因此这里只描述「一天」，由各视图决定如何呈现。
 */
export interface CalendarCell {
  /** 该格日期 */
  date: Date;
  /** ISO 日期串，作为 v-for key 与节假日表的查询键 */
  iso: string;
  /** 月内第几天 */
  day: number;
  /** 是否属于当前展示的月份 */
  inMonth: boolean;
  /** 是否是今天 */
  isToday: boolean;
  /** 是否早于今天（周/日视图里过去的日期要置灰） */
  isPast: boolean;
  /** 是否落在本周（迷你日历的浅灰底） */
  isCurWeek: boolean;
  /** 农历文字：初一 / 十五 / 节日名 */
  lunarText: string;
  /** 是否为节日（参考页用绿色显示） */
  isHoliday: boolean;
  /** 法定节假日角标 */
  duty: DutyMark;
}

/** 日历订阅项（「日历管理」列表） */
export interface CalendarSubscription {
  id: string;
  /** 订阅名对应的 i18n 键（渲染时按当前语言取值） */
  nameKey: string;
  /** 复选框 / 色块颜色 */
  color: string;
  /** 是否勾选 */
  enabled: boolean;
}

/**
 * 检索区已选人员
 *
 * id 用于匹配个人日程的创建者（createBy 存的是用户 id），
 * name 用于匹配流程实例的发起人 / 当前处理人（日历接口只返回姓名字符串）。
 */
export interface CalendarPersonFilter {
  id: string;
  name: string;
}

/** 左上角「创建」下拉菜单项的语义分类 */
export type CreateTargetKey = 'event' | 'okr' | 'task' | 'project' | 'flow';

/** 左上角「创建」下拉菜单项 */
export interface CreateMenuItem {
  /** 语义分类 */
  key: CreateTargetKey;
  /** 菜单文案对应的 i18n 键（渲染时按当前语言取值） */
  labelKey: string;
  /** Iconify 图标名（须存在于离线图标包 src/assets/iconify/local-icon-bundle.json） */
  icon: string;
  /** 点击后跳转的 OA 路由；省略 = 由日历页面自身弹框处理（新建日程 / 新建任务 / 新建OKR目标） */
  path?: string;
}
