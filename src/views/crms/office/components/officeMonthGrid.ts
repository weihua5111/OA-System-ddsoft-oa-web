/**
 * 月历格子的结构类型
 *
 * 20261030-chenweihua：日程管理的月视图与考勤日历共用同一套月历框架，
 * 只有「格里放什么」不同（事件条 / 打卡记录），所以格子的结构单独定一个类型，
 * 两个页面各写各的格子内容。
 */

/** 月历里的一格 */
export interface OfficeMonthCell {
  /** 'YYYY-MM-DD' */
  date: string;
  /** 日期数字 */
  day: number;
  /** 是否落在当前月内（月初那周补上月末、月末那周补下月初） */
  inMonth: boolean;
  /** 日期数字（格子左上角显示的那一段） */
  dayText: string;
  /** 农历 / 节日标注（「愚人节」「初二」这一段，没有则空） */
  markText: string;
  /** 放假 / 上班标记 */
  workText: string;
}
