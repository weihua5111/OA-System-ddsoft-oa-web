<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：左侧栏迷你日历
 *
 * 依赖：@/components/custom/svg-icon.vue、../constants、../types
 * 被依赖：components/CalendarSidebar.vue
 * 约束：DOM 层级与 class 命名与参考页保持一一对应，样式按参考页原值 1:1 移植。
 *      从 CalendarSidebar 拆出，因侧栏整体超过编码规范的新增 .vue 500 行上限
 */
import { computed } from 'vue';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import type { CalendarCell } from '../types';

interface Props {
  /** 42 格日历数据 */
  cells: CalendarCell[];
  /** 迷你日历表头：2026年 */
  miniYearLabel: string;
  /** 迷你日历表头：10月 */
  miniMonthLabel: string;
  /** 当前选中的日期 */
  selectedIso: string;
  /** 收起态：只渲染选中日所在的那一行（表头与星期行照常显示） */
  collapsed: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 上一期 / 下一期（周期由主视图模式决定：日=1 天，周=7 天，月=1 个月） */
  shift: [offset: number];
  /** 点击迷你日历某天 */
  selectDate: [iso: string];
}>();

defineOptions({ name: 'RiliCalendarMiniCalendar' });

/**
 * 星期表头文案（索引 0 = 周日）
 *
 * 与参考页一致用短名：简体中文「日 / 一 / … / 六」，英文环境退化为 Sun / Mon / … / Sat。
 */
const weekHeaders = [
  $t('calendar.weekSun'),
  $t('calendar.weekMon'),
  $t('calendar.weekTue'),
  $t('calendar.weekWed'),
  $t('calendar.weekThu'),
  $t('calendar.weekFri'),
  $t('calendar.weekSat')
];

/**
 * 实际渲染的格子：展开态 42 格，收起态只有选中周 7 格
 *
 * 收起态用「只渲染 7 格」而不是「CSS 裁掉多余行」：
 * 42 个 DOM 节点里 35 个是白渲染的，且裁切方案得写死行高，改一处就得跟着改。
 *
 * 行的锚点优先取选中日，取不到（选中日不在本期 42 格里）再退到今天，
 * 都取不到就落到第一行 —— 保证收起态永远有完整的一周可显示。
 * index 保留在原始 42 格里的序号，DOM id `months-mini-N` 不会随收起而漂移。
 */
const visibleCells = computed(() => {
  if (!props.collapsed) return props.cells.map((cell, index) => ({ cell, index }));

  let anchor = props.cells.findIndex(cell => cell.iso === props.selectedIso);
  if (anchor < 0) anchor = props.cells.findIndex(cell => cell.isToday);
  const start = anchor < 0 ? 0 : Math.floor(anchor / 7) * 7;

  return props.cells.slice(start, start + 7).map((cell, offset) => ({ cell, index: start + offset }));
});

/**
 * 迷你日历格子的 class
 *
 * 严格对齐参考页源码：
 *   { "mini-calendar-day body-day": true,
 *     "over-time":       非本月且不是选中日,
 *     "mini-calendar-today": 是今天,
 *     "mini-calendar-select": 是选中日 }
 */
function miniDayClass(cell: CalendarCell) {
  return {
    'mini-calendar-day': true,
    'body-day': true,
    'over-time': !cell.inMonth && cell.iso !== props.selectedIso,
    'mini-calendar-today': cell.isToday,
    'mini-calendar-select': cell.iso === props.selectedIso
  };
}

/**
 * 日号文字：今天显示「今」，其余显示数字
 *
 * 参考页源码是 `date === today ? "今" : day`——「今」只绑定今天，与是否选中无关。
 */
const miniDayText = (cell: CalendarCell) => (cell.isToday ? $t('calendar.todayShort') : `${cell.day}`);
</script>

<template>
  <div class="mini-date-picker">
    <div class="calendar-date-header calendar-month-header mini-date-header">
      <div class="calendar-month-header-text">
        <span class="calendar-month-header-year mini-calendar-month-header-txt">{{ miniYearLabel }}</span>
        <span class="calendar-month-header-month mini-calendar-month-header-txt">{{ miniMonthLabel }}</span>
      </div>
      <div class="calendar-date-header-zone">
        <div class="calendar-date-header-zone" @click="emit('shift', -1)">
          <SvgIcon icon="mdi:chevron-left" class="iconfont icon-shanjiantou-zuo" />
        </div>
        <div class="date-time">
          <!-- 参考页此处是 CSS 画的 6px 空心圆点（.icon-rect），不是图标字体 -->
          <i class="iconfont icon-rect" />
        </div>
        <div class="calendar-date-header-zone" @click="emit('shift', 1)">
          <SvgIcon icon="mdi:chevron-right" class="iconfont icon-shanjiantou-you" />
        </div>
      </div>
    </div>
    <div class="calendar-month mini-calendar-month">
      <div class="calendar-month-week">
        <div v-for="(label, index) in weekHeaders" :key="index" class="weekday mini-calendar-week over-time">
          {{ label }}
        </div>
      </div>
      <div class="calendar-month-body">
        <div v-for="item in visibleCells" :id="`months-mini-${item.index}`" :key="item.cell.iso" class="months">
          <div :class="{ 'mini-calendar-curWeek': item.cell.isCurWeek }">
            <div :class="miniDayClass(item.cell)" @click="emit('selectDate', item.cell.iso)">
              <span class="mini-calendar-day-text">{{ miniDayText(item.cell) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* 参考页用 iconfont 字形，本页换成 Iconify 图标：保留同名 class 以复用参考页的字号/间距规则 */
.iconfont {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-style: normal;
  line-height: 1;
  vertical-align: middle;
}

/* ---------- 迷你日历表头 ---------- */
.calendar-date-header {
  display: flex;
  justify-content: space-between;
  line-height: 20px;
  padding: 12px 16px 0;
  font-size: 12px;
  font-weight: 500;
}

/**
 * 参考页的 .calendar-month-header 规则（拆分时漏掉）
 *
 * 注意层叠顺序：参考页里 .calendar-date-header 在 .calendar-month-header 之后，
 * 所以 font-size 被覆盖成 12px、justify-content 两边一致；
 * 但 margin-bottom / justify-items / align-items / color 只在 .calendar-month-header 里，
 * 少了它们迷你日历会整体上移 12px、表头子元素由居中对齐退化成拉伸对齐。
 */
.calendar-month-header {
  justify-items: center;
  margin-bottom: 12px;
  align-items: center;
  color: var(--rili-text-1);
}

.calendar-date-header-zone {
  display: flex;
  justify-content: space-around;
  align-items: center;
}

.calendar-date-header-zone .iconfont {
  color: var(--rili-text-2);
  cursor: pointer;
  /* 16px 盒里的 chevron 字形视觉上只有 10px 上下，偏小 */
  font-size: 18px;
}

/*
 * 翻页箭头的命中区。
 *
 * 图标本身只有十几像素，实际很难点中；
 * 用 padding 撑开热区、再用等量负 margin 抵消，视觉间距完全不变。
 */
.calendar-date-header-zone .calendar-date-header-zone {
  position: relative;
  padding: 4px 6px;
  margin: -4px -6px;
}

.mini-calendar-month-header-txt {
  font-family:
    PingFang SC,
    'Microsoft YaHei',
    sans-serif;
  font-style: normal;
  font-weight: 500;
  font-size: 14px;
  line-height: 18px;
  color: var(--rili-text-1);
}

/**
 * 参考页表头中间的「今天」圆点：纯 CSS 画的 6px 空心圆
 *
 * 为什么不用图标：参考页的 .icon-rect 没有对应的 iconfont 字形，
 * 它就是一个带边框的圆点（iconfont.css 里根本没有 icon-rect 这个字形），
 * 用图标替代会渲染成日历图形，与参考页不符。
 */
.icon-rect {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  border: 1px solid var(--rili-text-2);
  display: block;
  margin: 0 8px;
  position: relative;
}

/* 扩大命中区域，方便鼠标悬停/点击这个圆点 */
.icon-rect:before {
  content: '';
  position: absolute;
  top: -8px;
  right: -6px;
  bottom: -8px;
  left: -6px;
}

/* ---------- 迷你日历网格 ---------- */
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

.mini-calendar-month .calendar-month-body {
  line-height: 20px;
  font-weight: 700;
  font-size: 12px;
  padding: 0 12px;
}

.mini-calendar-month .calendar-month-week {
  box-shadow: none;
  padding: 4px 12px 0;
  margin-bottom: 8px;
  font-size: 11px;
  line-height: 19px;
  color: var(--rili-text-3);
  border: 0;
}

.mini-calendar-week {
  text-align: center;
  width: 32px;
  height: 15px;
  line-height: 15px;
  margin-right: 8px;
}

/*
 * 宽度 30px 而非参考页的 32px：侧栏收窄到 240px 后，
 * 日期列宽 = (240 - 左右内边距 12 * 2) / 7 ≈ 30.86px，32px 的格子会越到邻列上
 * （选中态的蓝底会压住右边一格的边缘）。
 */
.mini-calendar-day {
  text-align: center;
  width: 30px;
  height: 32px;
  position: relative;
  cursor: pointer;
  margin-bottom: 4px;
  display: flex;
  flex-direction: column;
  /*
   * 日号在 32px 高的格子里上下居中（选中态蓝底同样居中）。
   * 参考页只有 line-height: 32px，但这里是 flex column 容器，
   * 行高对 flex 项不生效，日号（20px 高）会顶在格子最上方，蓝底选中时偏上 4px 很明显。
   */
  justify-content: center;
  align-items: center;
}

.mini-calendar-day:hover {
  background-color: var(--rili-bg-subtle);
  color: var(--rili-text-1);
}

.mini-calendar-day:active,
.mini-calendar-day:focus {
  background-color: var(--rili-primary-solid);
  color: var(--rili-on-primary);
  border-radius: 2px;
}

.mini-calendar-curWeek {
  background-color: var(--rili-bg-subtle);
}

.mini-calendar-today {
  color: var(--rili-primary);
}

.mini-calendar-select {
  background-color: var(--rili-primary-solid);
  color: var(--rili-on-primary);
  border-radius: 2px;
}

.mini-calendar-select:hover {
  background-color: var(--rili-primary-solid-hover);
  color: var(--rili-on-primary);
}

.mini-calendar-day-text {
  font-family: DIN-Medium, 'Helvetica Neue', Arial, sans-serif;
  font-size: 12px;
  height: 20px;
  line-height: 20px;
  font-weight: 700;
}

.over-time {
  color: var(--rili-text-3);
}
</style>
