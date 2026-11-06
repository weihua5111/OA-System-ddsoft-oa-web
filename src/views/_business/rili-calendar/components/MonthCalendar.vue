<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：右侧月视图网格
 *
 * 20261026-chenweihua-新增：格子里渲染流程实例条目（色条）。
 *
 * 依赖：../constants、../types、../utils/flowEvents
 * 被依赖：index.vue
 * 约束：DOM 层级与 class 命名与参考页保持一一对应，样式按参考页原值 1:1 移植。
 *      工具栏（标题/翻页/今天/日周月切换）已拆到 ./CalendarToolbar.vue，
 *      本组件只负责 42 格网格 —— 拆分是为了让日/周视图能复用同一套工具栏。
 *      流程实例是本组件在参考页之外新增的内容（参考页恒为空），只加不减，不动原有层级。
 */
import { computed } from 'vue';
import { $t } from '@/locales';
import type { CalendarCell } from '../types';
import { buildItemSegments } from '../utils/calendarItems';
import type { CalendarItem, CalendarItemSegment } from '../utils/calendarItems';
import { formatMinute } from '../utils/flowEvents';

interface Props {
  /** 42 格日历数据 */
  cells: CalendarCell[];
  /** 当前选中的日期（ISO） */
  selectedIso: string;
  /** 日历上的统一条目（流程实例 + 个人日程） */
  items?: CalendarItem[];
  /** 是否显示休 / 班角标（左侧「节假日」订阅开关） */
  showDuty?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  showDuty: true
});

const emit = defineEmits<{
  /** 点击某一天 */
  selectDate: [iso: string];
  /** 点击某个条目 */
  selectItem: [item: CalendarItem];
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
 * 统一条目按天切片后的结果：日期 → 该天的片段
 *
 * 跨天条目会被切开：起始当天显示「时间 + 标题」，中间与结束当天只显示延续条。
 */
const segmentsByDay = computed(() => buildItemSegments(props.items));

/** 某一天上的片段 */
function segmentsOf(iso: string): CalendarItemSegment[] {
  return segmentsByDay.value.get(iso) ?? [];
}

/** 片段的起始时刻文案（只有第一天且非全天时显示时间） */
function segmentTime(segment: CalendarItemSegment): string {
  if (segment.item.allDay) return $t('calendar.allDay');
  return segment.isFirstDay ? formatMinute(segment.startMinute) : '';
}

/** 片段的标题（跨天时只在该条目的第一天显示，后续天显示空标题的延续条） */
function segmentTitle(segment: CalendarItemSegment): string {
  return segment.isFirstDay ? segment.item.title : '';
}

/** 条目的颜色变量（个人日程取自身颜色，流程按状态语义色） */
function segmentStyle(segment: CalendarItemSegment) {
  return { '--item-color': segment.item.color };
}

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
              <div v-if="cell.duty && showDuty" class="duty" :class="dutyClass(cell)">
                <span class="duty-text">{{ dutyText(cell.duty) }}</span>
              </div>
            </div>
            <div class="big-calendar-day-lunar" :class="{ holiday: cell.isHoliday }">{{ cell.lunarText }}</div>
          </div>
          <div :id="`months-${cell.iso}`" class="schedule-list">
            <!--
              统一条目色条：跨天条目在每一天各一段，起始当天显示「时间 + 标题」，
              后续天只显示延续条（标题留空），这样一眼能看出「这件事还没结束」。
            -->
            <div
              v-for="segment in segmentsOf(cell.iso)"
              :key="segment.item.key"
              class="flow-chip"
              :class="[segment.item.source, segment.item.state, { 'is-continuation': !segment.isFirstDay }]"
              :style="segmentStyle(segment)"
              :title="segment.item.title"
              @click.stop="emit('selectItem', segment.item)"
            >
              <span v-if="segmentTime(segment)" class="flow-chip-time">{{ segmentTime(segment) }}</span>
              <span class="flow-chip-title">{{ segmentTitle(segment) }}</span>
            </div>
            <!--
              「+ 添加日程」占位条：只在当天没有流程实例时出现。
              有实例时再显示会压在色条上面，两者叠在一起谁也看不清。
            -->
            <div
              v-if="!segmentsOf(cell.iso).length"
              class="schedule-add"
              :data-add-schedule="$t('calendar.addSchedule')"
            />
          </div>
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
 *
 * 20261026-chenweihua：占位条改成独立的 .schedule-add 元素，
 * 只在「当天没有流程实例」时渲染 —— 有实例时它会压在色条上。
 */
.schedule-list {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  /* 事件多时不撑破格子：超出部分裁掉，格子高度保持不变 */
  min-height: 0;
  overflow: hidden;
}

.schedule-add {
  position: relative;
  height: 0;
}

.big-calendar-day:hover .schedule-add::before {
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

/*
 * 流程实例色条
 *
 * 三态配色（绿=进行中 / 橙=已超时或预警 / 灰=已完成）统一走 theme.css 的令牌，
 * 暗色下由 html.dark 覆盖成同一套语义色的暗色档，组件里不写死颜色。
 */
.flow-chip {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 6px;
  border-left: 3px solid var(--rili-flow-running);
  border-radius: 2px;
  background-color: var(--rili-flow-running-bg);
  color: var(--rili-flow-running-text);
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
  overflow: hidden;
  cursor: pointer;
}

.flow-chip.warning {
  border-left-color: var(--rili-flow-warning);
  background-color: var(--rili-flow-warning-bg);
  color: var(--rili-flow-warning-text);
}

.flow-chip.done {
  border-left-color: var(--rili-flow-done);
  background-color: var(--rili-flow-done-bg);
  color: var(--rili-flow-done-text);
}

/* 个人日程：颜色来自日程自身（类型色或用户自选色） */
.flow-chip.personal {
  border-left-color: var(--item-color);
  background-color: color-mix(in srgb, var(--item-color) 12%, transparent);
  color: var(--rili-text-1);
}

/* 跨天实例的后续天：只剩一条延续带，标题留空 */
.flow-chip.is-continuation {
  padding-left: 8px;
}

.flow-chip-time {
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.flow-chip-title {
  overflow: hidden;
  text-overflow: ellipsis;
}

.schedule-list-other {
  flex: 1;
}
</style>
