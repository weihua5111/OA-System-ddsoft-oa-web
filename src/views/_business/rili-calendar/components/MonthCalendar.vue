<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：右侧月视图网格
 *
 * 依赖：../constants、../types
 * 被依赖：index.vue
 * 约束：DOM 层级与 class 命名与参考页保持一一对应，样式按参考页原值 1:1 移植。
 *      工具栏（标题/翻页/今天/日周月切换）已拆到 ./CalendarToolbar.vue，
 *      本组件只负责 42 格网格 —— 拆分是为了让日/周视图能复用同一套工具栏。
 */
import { $t } from '@/locales';
import type { CalendarCell } from '../types';

interface Props {
  /** 42 格日历数据 */
  cells: CalendarCell[];
  /** 当前选中的日期（ISO） */
  selectedIso: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 点击某一天 */
  selectDate: [iso: string];
}>();

defineOptions({ name: 'RiliCalendarMonthView' });

/**
 * 星期表头文案（索引 0 = 周日）
 *
 * 简体中文「周日 / 周一 / … / 周六」，英文环境退化为 Sunday / Monday / … / Saturday。
 */
const weekHeaders = [
  $t('calendar.weekFullSun'),
  $t('calendar.weekFullMon'),
  $t('calendar.weekFullTue'),
  $t('calendar.weekFullWed'),
  $t('calendar.weekFullThu'),
  $t('calendar.weekFullFri'),
  $t('calendar.weekFullSat')
];

/**
 * 法定节假日角标文案：休 / 班
 *
 * '休' 同时是 dutyClass 的判别值（取自节假日数据），比较处保持字面量不动，只翻译渲染出来的文案。
 */
const dutyText = (duty: string) => (duty === '休' ? $t('calendar.dutyRest') : $t('calendar.dutyWork'));

/**
 * 日号 span 的 class
 *
 * 严格对齐参考页源码：
 *   今天    → { today, selected?, normal }
 *   非今天  → { selected?, not-month?, normal }
 * 其中 selected 来自「当前选中日期」（与今天无关），not-month 表示非本月。
 */
function dayNumClass(cell: CalendarCell) {
  const selected = cell.iso === props.selectedIso;
  if (cell.isToday) {
    return { today: true, selected, normal: true };
  }
  return { selected, 'not-month': !cell.inMonth, normal: true };
}

/** 日号文字：今天显示「今」，其余显示数字（参考页：今 只绑定 today，与选中无关） */
function dayNumText(cell: CalendarCell) {
  return cell.isToday ? $t('calendar.todayShort') : `${cell.day}`;
}

/** 法定节假日角标：休（绿）/ 班（红） */
function dutyClass(cell: CalendarCell) {
  return cell.duty === '休' ? 'on' : 'off';
}
</script>

<template>
  <div class="calendar-month">
    <div class="calendar-month-week">
      <div v-for="(label, index) in weekHeaders" :key="index" class="weekday big-calendar-week">{{ label }}</div>
    </div>
    <div class="calendar-month-body">
      <div v-for="(cell, index) in cells" :id="`months-${index}`" :key="cell.iso" class="months">
        <div class="big-calendar-day" @click="emit('selectDate', cell.iso)">
          <div class="day-header">
            <div class="big-calendar-day-num">
              <span :class="dayNumClass(cell)">{{ dayNumText(cell) }}</span>
              <div v-if="cell.duty" class="duty" :class="dutyClass(cell)">
                <span class="duty-text">{{ dutyText(cell.duty) }}</span>
              </div>
            </div>
            <div class="big-calendar-day-lunar" :class="{ holiday: cell.isHoliday }">{{ cell.lunarText }}</div>
          </div>
          <div :id="`months-${cell.iso}`" class="schedule-list" :data-add-schedule="$t('calendar.addSchedule')" />
          <div class="schedule-list-other" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* 与周/日视图共用的「日期数字 + 农历」样式 */
@use '../styles/day-cell.scss';

/* ---------- 月视图网格 ---------- */
.calendar-month {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.calendar-month .calendar-month-week {
  display: flex;
  border-top: 1px solid var(--rili-line-1);
  box-shadow: var(--rili-shadow-sm);
}

.calendar-month .calendar-month-week .weekday {
  width: 14.28%;
}

.calendar-month-body {
  display: flex;
  flex-wrap: wrap;
  overflow: hidden;
  width: 100%;
  flex: 1;
}

.calendar-month-body .months {
  width: 14.28%;
  height: 16.67%;
}

/*
 * 参考页是 `.big-calendar .months`，但 .big-calendar 外壳已上移到 index.vue，
 * scoped 样式跨组件不生效 —— 边框规则必须跟着 .months 元素一起留在本组件。
 *
 * 网格线分三级，避免所有线条一样重、糊成一片：
 *   横线（行分隔）0.07 / 竖线（列分隔）0.055 / 外框 0.09
 * 每格只画「右 + 下」，靠伪类补外框，内部格线不会重复。
 */
.months {
  border-right: 1px solid var(--rili-line-2);
  border-bottom: 1px solid var(--rili-line-4);
  position: relative;
}

/* 每行最后一格不要右边框，否则行末多出一道竖线 */
.months:nth-child(7n) {
  border-right: none;
}

/* 外框：左边缘（第一列）与右边缘（最后一格） */
.months:nth-child(7n + 1) {
  border-left: 1px solid var(--rili-line-6);
}

.months:last-child {
  border-right: 1px solid var(--rili-line-6);
}

/* 顶边：与表头投影一起，闭合成一块完整网格 */
.months:nth-child(-n + 7) {
  border-top: 1px solid var(--rili-line-6);
}

.big-calendar-week {
  color: var(--rili-text-2);
  font-size: 14px;
  font-weight: 500;
  /* 中文字距略放开，表头一排「周日 周一 …」不再挤成一团 */
  letter-spacing: 0.4px;
  height: 24px;
  line-height: 24px;
  text-align: center;
  box-sizing: border-box;
}

.big-calendar-day {
  box-sizing: border-box;
  cursor: pointer;
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
}

.big-calendar-day:hover {
  background-color: var(--rili-bg-cell-hover);
}

/*
 * 日程区：hover 时露出「+ 添加日程」占位条。
 *
 * 为什么不放一条假事件：这是 1:1 复刻页，编造日程会破坏与参考页的对照；
 * 占位条只表达「这里可以加」的入口语义，不引入任何假数据。
 * 绝对定位 → 出现/消失不改变布局，hover 前后格子高度完全一致。
 */
.schedule-list {
  position: relative;
}

.big-calendar-day:hover .schedule-list::before {
  content: attr(data-add-schedule);
  position: absolute;
  top: 0;
  left: 4px;
  height: 22px;
  line-height: 22px;
  padding: 0 6px;
  font-size: 12px;
  color: var(--rili-primary-hover);
  background-color: var(--rili-primary-tint);
  border-radius: 2px;
  white-space: nowrap;
  pointer-events: none;
}

.schedule-list-other {
  flex: 1;
}
</style>
