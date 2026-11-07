<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：时间轴网格（日视图 / 周视图共用）
 *
 * 20261026-chenweihua-新增：在时间轴上渲染流程实例色块（按开始-结束时间定位）。
 *
 * 依赖：@/components/custom/svg-icon.vue、../constants、../styles/day-cell.scss、../types、../utils/flowEvents
 * 被依赖：index.vue
 * 约束：DOM 层级与 class 命名**严格对齐参考页源码**（React 组件 module 3016 的周视图 X）：
 *  1. 日视图 = 1 列、周视图 = 7 列，同一套网格组件按「传入几天」复用；
 *  2. 表头结构：左「全天」+ 右「每列 = 星期名 + 日期数字 + 农历」+ 下方全天事件区；
 *  3. 时间刻度共 25 格（0:00 ~ 24:00），文案是「上午0:00 / 下午12:00」这种中文 12 小时制；
 *  4. 时间轴高度 24 × 58px + 末位 18px = 1410px，正好等于参考页的 min-height:1410px。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { $t } from '@/locales';
import type { CalendarCell } from '../types';
import { buildItemSegments, layoutSegments } from '../utils/calendarItems';
import type { CalendarItem, CalendarItemSegment, LaidOutSegment } from '../utils/calendarItems';
import { formatMinute } from '../utils/flowEvents';

interface Props {
  /** 日期列：日视图 1 格、周视图 7 格 */
  days: CalendarCell[];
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
  /** 点击某一天的日期数字 */
  selectDate: [iso: string];
  /** 点击某个条目 */
  selectItem: [item: CalendarItem];
}>();

defineOptions({ name: 'RiliCalendarTimeGrid' });

/**
 * 25 个时间刻度：0:00 ~ 24:00
 *
 * 文案格式取自参考页源码：
 *   t = hour >= 12 ? '下午' : '上午'；r = hour > 12 ? hour - 12 : hour
 *   → 0..11 = 上午0:00..上午11:00；12 = 下午12:00；13..23 = 下午1:00..下午11:00；24 = 下午12:00
 */
const TIME_LABELS = Array.from({ length: 25 }, (_, hour) => {
  const period = hour >= 12 ? $t('calendar.pm') : $t('calendar.am');
  const value = hour > 12 ? hour - 12 : hour;
  return `${period}${value}:00`;
});

/**
 * 星期短名（索引 0 = 周日）
 *
 * 与参考页一致：简体中文「日 / 一 / … / 六」，英文环境退化为 Sun / Mon / … / Sat。
 */
const WEEK_SHORT_LABELS = [
  $t('calendar.weekSun'),
  $t('calendar.weekMon'),
  $t('calendar.weekTue'),
  $t('calendar.weekWed'),
  $t('calendar.weekThu'),
  $t('calendar.weekFri'),
  $t('calendar.weekSat')
];

/** 每一列的表头数据 */
const dayHeaders = computed(() =>
  props.days.map(cell => ({
    iso: cell.iso,
    /** 星期名：参考页是「周」+ 星期，即「周日」…「周六」 */
    weekLabel: $t('calendar.weekPrefix', { day: WEEK_SHORT_LABELS[cell.date.getDay()] }),
    day: cell.day,
    lunarText: cell.lunarText,
    isHoliday: cell.isHoliday,
    isToday: cell.isToday,
    isPast: cell.isPast,
    isSelected: cell.iso === props.selectedIso,
    duty: cell.duty
  }))
);

/**
 * 日期数字 span 的 class
 *
 * 与月视图同一套规则，只是「非本月」在周/日视图里指的是「早于今天」（参考页 curDay<0）。
 */
function dayNumClass(head: { isToday: boolean; isSelected: boolean; isPast: boolean }) {
  if (head.isToday) {
    return { today: true, selected: head.isSelected, normal: true };
  }
  return { selected: head.isSelected, 'not-month': head.isPast, normal: true };
}

/** 日期数字文案：今天显示「今」，其余显示数字（参考页：今 只绑定 today） */
const dayNumText = (head: { isToday: boolean; day: number }) =>
  head.isToday ? $t('calendar.todayShort') : `${head.day}`;

/** 休 / 班角标 */
const dutyClass = (duty: string) => (duty === '休' ? 'on' : 'off');

/**
 * 角标文案：休 / 班
 *
 * '休' 同时是 dutyClass 的判别值（取自节假日数据），比较处保持字面量不动，只翻译渲染出来的文案。
 */
const dutyText = (duty: string) => (duty === '休' ? $t('calendar.dutyRest') : $t('calendar.dutyWork'));

/**
 * 统一条目按天切片后的结果：日期 → 该天的片段
 *
 * 时间轴视图里一个色块的高度 = 该条目在这一天占据的时长，
 * 所以跨天条目在每个涉及的日子各画一段；全天条目放到表头的全天区。
 */
const segmentsByDay = computed(() => buildItemSegments(props.items));

/** 某一列上的分时段片段（不含全天，已按重叠关系分列） */
function timedSegmentsOf(iso: string): LaidOutSegment[] {
  return layoutSegments((segmentsByDay.value.get(iso) ?? []).filter(segment => !segment.item.allDay));
}

/**
 * 某一列上的全天条目
 *
 * 跨天全天日程在覆盖到的每一天都显示，否则第 2 天起的列看起来是空的，
 * 读者会误判那天没有任何安排。
 */
function allDayItemsOf(iso: string): CalendarItem[] {
  return (segmentsByDay.value.get(iso) ?? []).filter(segment => segment.item.allDay).map(segment => segment.item);
}

/**
 * 色块的纵向位置、高度与横向列宽（百分比）
 *
 * 时间轴整列是 24 小时，所以「一天内的分钟数 ÷ 1440 × 100%」就是色块的位置；
 * 横向按 layoutSegments 的 col/cols 等分，重叠日程并排而不是互相盖住。
 */
function segmentStyle(segment: LaidOutSegment): {
  top: string;
  height: string;
  left: string;
  width: string;
  '--item-color': string;
} {
  const top = (segment.startMinute / (24 * 60)) * 100;
  const height = ((segment.endMinute - segment.startMinute) / (24 * 60)) * 100;
  const width = 100 / Math.max(1, segment.cols);
  return {
    top: `${top}%`,
    height: `${height}%`,
    left: `calc(${width * segment.col}% + 1px)`,
    width: `calc(${width}% - 3px)`,
    '--item-color': segment.item.color
  };
}

/** 色块上的时间文案 */
function segmentTime(segment: CalendarItemSegment): string {
  return `${formatMinute(segment.startMinute)} - ${formatMinute(segment.endMinute)}`;
}

/** 当前时间红线：每分钟刷新一次，只画在「今天」那一列 */
const nowMinutes = ref<number | null>(null);
const nowTopPercent = computed(() => {
  if (nowMinutes.value === null) return 0;
  return (nowMinutes.value / (24 * 60)) * 100;
});

/** 滚动容器：挂载后自动滚到「当前小时 - 2」（参考页行为），否则打开页面看到的是凌晨 */
const containerRef = ref<HTMLElement | null>(null);
let nowTimer: number | undefined;

function updateNow() {
  const now = new Date();
  nowMinutes.value = now.getHours() * 60 + now.getMinutes();
}

onMounted(() => {
  updateNow();
  nowTimer = window.setInterval(updateNow, 60 * 1000);

  const container = containerRef.value;
  if (!container) return;
  // 每小时 58px（24 × 58px + 18px = 1410px），滚到当前小时前 2 小时处
  const hourHeight = 58;
  const targetHour = Math.max(0, new Date().getHours() - 2);
  container.scrollTop = targetHour * hourHeight;
});

onUnmounted(() => {
  if (nowTimer) window.clearInterval(nowTimer);
});
</script>

<template>
  <div class="wecalendarview-week">
    <!-- 表头：左侧「全天」+ 右侧每列（星期名 / 日期数字 / 农历）+ 下方全天事件区 -->
    <div class="wecalendarview-week-header">
      <div class="wecalendarview-week-header-left">
        <span class="more">
          {{ $t('calendar.allDay') }}
          <!--
            参考页的这个箭头只在「某天的全天事件 > 2 条」时才出现（moreThanTwo）。
            本页是静态页、没有全天事件，所以不渲染。
          -->
        </span>
      </div>
      <div class="wecalendarview-week-header-right">
        <div class="wecalendarview-week-header-right-top">
          <div
            v-for="head in dayHeaders"
            :key="head.iso"
            class="weekday-nums-zone big-calendar-day"
            :class="{ 'is-today': head.isToday }"
            @click="emit('selectDate', head.iso)"
          >
            <div class="week-txt">{{ head.weekLabel }}</div>
            <div class="weekday-nums day-header">
              <div class="big-calendar-day-num">
                <span :class="dayNumClass(head)">{{ dayNumText(head) }}</span>
                <div v-if="head.duty && showDuty" class="duty" :class="dutyClass(head.duty)">
                  <span class="duty-text">{{ dutyText(head.duty) }}</span>
                </div>
              </div>
              <div class="big-calendar-day-lunar" :class="{ holiday: head.isHoliday }">{{ head.lunarText }}</div>
            </div>
          </div>
        </div>
        <div class="wecalendarview-week-header-right-bottom">
          <div class="alldays-num-zone">
            <div
              v-for="head in dayHeaders"
              :key="head.iso"
              class="weekday-nums-zone alldays-num"
              :class="{ 'is-today': head.isToday }"
              @click="emit('selectDate', head.iso)"
            >
              <!-- 全天条目：整格高度的短条，表达「这一天有全天日程」 -->
              <div
                v-for="item in allDayItemsOf(head.iso)"
                :key="item.key"
                class="allday-chip"
                :class="item.source"
                :style="{ '--item-color': item.color }"
                :title="item.title"
                @click.stop="emit('selectItem', item)"
              >
                {{ item.title }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 时间轴 -->
    <div ref="containerRef" class="wecalendarview-week-container">
      <div class="wecalendarview-week-container-bg">
        <div class="wecalendarview-week-container-times">
          <div
            v-for="(label, index) in TIME_LABELS"
            :key="label + index"
            class="times-item"
            :class="{ 'times-item-last': index === 24 }"
          >
            <span class="font-14-11">{{ label }}</span>
          </div>
        </div>
        <div class="wecalendarview-week-container-events">
          <div
            v-for="head in dayHeaders"
            :key="head.iso"
            class="wecalendar-dayevent"
            :class="{ 'is-today': head.isToday }"
          >
            <!--
              25 条小时线（对应左侧 25 个刻度）：前 24 条弹性等分，末位固定 18px，
              与左侧 .times-item-last 的高度一致，两边才会逐格对齐。
            -->
            <div
              v-for="index in 25"
              :key="index"
              class="wecalendar-dayevent-line"
              :class="{ 'wecalendar-dayevent-line-last': index === 25 }"
            >
              <div class="wecalendar-dayevent-line-half" />
              <div class="wecalendar-dayevent-line-half" />
            </div>
            <div
              v-if="head.isToday && nowMinutes !== null"
              class="wecalendar-dayevent-instructions"
              :style="{ top: `${nowTopPercent}%` }"
            >
              <div class="wecalendar-dayevent-instructions-line">
                <div class="wecalendar-dayevent-instructions-arrow" />
              </div>
            </div>
            <!--
              统一条目色块：按「开始时间 → 结束时间」在时间轴上定位。
              进行中的流程没有结束时间，后端返回 null，这里按「延伸到当前时刻」画（effectiveEnd）。
            -->
            <div
              v-for="segment in timedSegmentsOf(head.iso)"
              :key="segment.item.key"
              class="flow-block"
              :class="[segment.item.source, segment.item.state]"
              :style="segmentStyle(segment)"
              :title="`${segment.item.title} ${segmentTime(segment)}`"
              @click.stop="emit('selectItem', segment.item)"
            >
              <span class="flow-block-title">{{ segment.item.title }}</span>
              <span class="flow-block-time">{{ segmentTime(segment) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* 与月视图共用的「日期数字 + 农历」样式 */
@use '../styles/day-cell.scss';

/* ---------- 表头 ---------- */
.wecalendarview-week {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.wecalendarview-week-header {
  display: flex;
  width: 100%;
  border-top: 1px solid var(--rili-line-5);
  border-bottom: 2px solid var(--rili-line-5);
}

.wecalendarview-week-header-left {
  width: 70px;
  line-height: 20px;
  color: var(--rili-text-2);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  font-size: 12px;
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
}

.wecalendarview-week-header-left .more {
  cursor: pointer;
}

.wecalendarview-week-header-right {
  flex: 1;
}

.wecalendarview-week-header-right .week-txt {
  color: var(--rili-text-2);
  font-size: 12px;
  line-height: 1;
  padding: 4px;
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
}

.wecalendarview-week-header-right-top {
  box-shadow: var(--rili-shadow-sm);
  display: flex;
}

.wecalendarview-week-header-right-bottom {
  max-height: 184px;
  overflow-y: auto;
  display: flex;
  overflow-x: hidden;
  /* 全天区给一个独立面，读者才知道它与下面的时间轴是两层 */
  background-color: var(--rili-bg-allday);
}

.wecalendarview-week-header-right .weekday-nums-zone {
  border-left: 1px solid var(--rili-line-5);
  flex: 1;
}

.wecalendarview-week-header-right .alldays-num {
  min-height: 34px;
  padding-top: 4px;
  position: relative;
  flex: 1;
  cursor: pointer;
}

.wecalendarview-week-header-right .alldays-num-zone {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
}

/* 表头列：星期名 + 日期数字 */
.weekday-nums-zone.big-calendar-day {
  box-sizing: border-box;
  cursor: pointer;
  position: relative;
  display: flex;
  flex-direction: column;
}

/*
 * 「今天」列淡蓝底。
 *
 * 为什么：7 列等宽等重，视线找不到今天落在哪一列；
 * 淡蓝底是最轻的提示方式 —— 不抢「今」那个蓝圆的高亮，又能一眼定位今天所在列。
 */
.weekday-nums-zone.is-today,
.wecalendar-dayevent.is-today {
  background-color: var(--rili-today-tint);
}

/* ---------- 时间轴 ---------- */
.wecalendarview-week-container {
  flex: 1;
  overflow-y: auto;
}

.wecalendarview-week-container-bg {
  display: flex;
  height: 206%;
  min-height: 1410px;
}

.wecalendarview-week-container-times {
  width: 70px;
  padding-right: 5px;
  text-align: right;
  color: var(--rili-text-2);
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
  font-style: normal;
  font-weight: 400;
  font-size: 11px;
  line-height: 19px;
  display: flex;
  flex-direction: column;
  padding-top: 7.5px;
}

.wecalendarview-week-container-times .times-item {
  flex: 1;
}

.wecalendarview-week-container-times .times-item .font-14-11 {
  margin-top: -7.5px;
}

.wecalendarview-week-container-times .times-item-last {
  flex: unset;
  height: 18px;
}

/* 14px 字号缩放到 11px 观感（参考页用 transform 缩放，不改布局流） */
.font-14-11 {
  transform: scale(0.79);
  display: block;
}

.wecalendarview-week-container-events {
  display: flex;
  flex: 1;
}

/*
 * 网格线分三级：竖线（列分隔）比横线（行分隔）淡，半点虚线最淡。
 * 三级线放在一起才有"疏密"可读 —— 一样重就糊成一片。
 */
.wecalendar-dayevent {
  flex: 1;
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--rili-line-3);
  position: relative;
}

.wecalendar-dayevent-line {
  flex: 1;
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid var(--rili-line-4);
}

.wecalendar-dayevent-line-last {
  flex: unset;
  height: 18px;
  border-bottom: none;
}

/* 半点分割线 */
.wecalendar-dayevent-line-half {
  flex: 1;
  border-bottom: 1px dashed var(--rili-line-dashed);
}

.wecalendar-dayevent-line-half:last-child {
  border-bottom: none;
}

/* 当前时间红线 */
.wecalendar-dayevent-instructions {
  position: absolute;
  left: 0;
  right: 0;
  height: 1px;
  background-color: var(--rili-badge-work);
  pointer-events: none;
}

.wecalendar-dayevent-instructions-line {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 1px;
  background-color: var(--rili-badge-work);
  /* 纯红 1px 线在白底上有点刺眼：加一圈极淡的同色外扩做柔化。
     仍保留参考页的红色语义 —— 红色是「当前时刻」的通用信号，不宜改成品牌蓝。 */
  box-shadow: 0 0 0 1px var(--rili-danger-glow);
}

.wecalendar-dayevent-instructions-arrow {
  position: absolute;
  left: -3px;
  top: -3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background-color: var(--rili-badge-work);
}

/*
 * 流程实例色块
 *
 * 定位：绝对定位 + 百分比高度（top / height 都按「一天 1440 分钟」折算），
 * 所以色块在时间轴上的位置与实例的真实起止时刻严格对应。
 * 三态配色走 theme.css 令牌（绿=进行中 / 橙=已超时或预警 / 灰=已完成），组件里不写死颜色。
 */
.flow-block {
  box-sizing: border-box;
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 1px;
  /* 极短的事件（几分钟）也要能看见，给一个最小高度 */
  min-height: 18px;
  padding: 2px 6px;
  border-left: 3px solid var(--rili-flow-running);
  border-radius: 2px;
  background-color: var(--rili-flow-running-bg);
  color: var(--rili-flow-running-text);
  font-size: 12px;
  line-height: 16px;
  overflow: hidden;
  cursor: pointer;
}

.flow-block.warning {
  border-left-color: var(--rili-flow-warning);
  background-color: var(--rili-flow-warning-bg);
  color: var(--rili-flow-warning-text);
}

.flow-block.done {
  border-left-color: var(--rili-flow-done);
  background-color: var(--rili-flow-done-bg);
  color: var(--rili-flow-done-text);
}

/* 个人日程：颜色来自日程自身（类型色或用户自选色） */
.flow-block.personal {
  border-left-color: var(--item-color);
  background-color: color-mix(in srgb, var(--item-color) 14%, transparent);
  color: var(--rili-text-1);
}

/* 全天条目：表头全天区里的短条 */
.allday-chip {
  box-sizing: border-box;
  margin: 2px 4px 0;
  padding: 0 4px;
  height: 18px;
  font-size: 11px;
  line-height: 18px;
  color: var(--rili-text-1);
  cursor: pointer;
  border-left: 3px solid var(--item-color);
  border-radius: 2px;
  background-color: color-mix(in srgb, var(--item-color) 12%, transparent);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.flow-block-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flow-block-time {
  font-size: 11px;
  opacity: 0.85;
  font-variant-numeric: tabular-nums;
}

/* 当前时刻红线压在色块之上：它是「现在在哪」的参照，不该被业务色块盖住 */
.wecalendar-dayevent-instructions {
  z-index: 3;
}
</style>
