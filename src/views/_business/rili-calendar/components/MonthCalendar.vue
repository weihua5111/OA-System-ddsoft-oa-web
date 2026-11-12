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
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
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

/**
 * 统一条目按天切片后的结果：日期 → 该天的片段
 *
 * 跨天条目会被切开：起始当天显示「时间 + 标题」，中间与结束当天同样显示标题，
 * 只是用缩进的延续条区分（不再留空标题，否则格子里一片空色条、浮层里却有名字）。
 */
const segmentsByDay = computed(() => buildItemSegments(props.items));

/**
 * 月格条目「折叠 + 更多」的几何常量，必须与 <style> 里的值保持一致。
 * 之前 .flow-chip 没禁 flex 压缩，格子里的几十条延续条被挤成密集细条纹，
 * 标题互相重叠、间距全丢（8/9/10/今天最明显），所以这里显式固定行高。
 *
 * 6 行（5 条 + 「更多」）用 flex 等分日程区高度：最小行高 15px、间距 2px，
 * 容量按 17px/行估算；实际渲染时 .is-overflow 让 6 行一起 grow 铺满，
 * 行高随格子高度自适应（102.5px 日程区约 15.4px/行，125px 约 19px/行）。
 * 不写死像素：缩放 / DPR 让 clientHeight 变化时 flex 依然贴合，不会裁掉「更多」。
 */
const CHIP_HEIGHT = 15;
const CHIP_GAP = 2;
/** 一整行的占位 = 行高 + 行间距 */
const CHIP_ROW = CHIP_HEIGHT + CHIP_GAP;
/** 固定先显示 5 条，第 6 行留给「更多」 */
const VISIBLE_ROWS = 5;

/**
 * 网格容器：42 格等高，量它的高度即可推出每格可容行数。
 * 绑定到容器而不是某个格子 —— 翻月时格子会整体重建，绑格子会让观察目标失效。
 */
const bodyRef = ref<HTMLElement | null>(null);
/** 每格最多能完整显示几行（含预留给「更多」的那一行）；初值按标准 6 行，避免首帧少显示一条 */
const capacity = ref(VISIBLE_ROWS + 1);
let bodyObserver: ResizeObserver | null = null;

/** 量日程区高度 → 可容纳的完整行数 */
function measureCapacity() {
  const list = bodyRef.value?.querySelector('.schedule-list') as HTMLElement | null;
  const height = list?.clientHeight ?? 0;
  if (height <= 0) return;
  capacity.value = Math.max(1, Math.floor((height + CHIP_GAP) / CHIP_ROW));
}

interface DayView {
  /** 格子里显示的行 */
  visible: CalendarItemSegment[];
  /** 当天全部片段（浮层用来完整展开） */
  all: CalendarItemSegment[];
  /** 被折叠的条数 */
  hidden: number;
  total: number;
}

/**
 * 按日期准备好「可见行 / 折叠数」。
 *
 * 首日（带时间）与全天条目信息最完整，优先排前；跨天延续条排后。
 * 延续条现在也显示标题，所以排到后面也不会出现「有颜色没名字」的空条。
 * 格子和「更多」浮层共用同一份 ordered，顺序与标题完全一致。
 */
const dayViews = computed(() => {
  const cap = capacity.value;
  // 目标「5 条 + 1 行更多」共 6 行；格子比这还矮时按实际容量降级，避免溢出被裁
  const maxVisible = Math.min(VISIBLE_ROWS, Math.max(0, cap - 1));
  const views = new Map<string, DayView>();
  for (const cell of props.cells) {
    const all = segmentsByDay.value.get(cell.iso) ?? [];
    const named: CalendarItemSegment[] = [];
    const continuation: CalendarItemSegment[] = [];
    for (const segment of all) {
      // 不用标题判断分组：延续条现在也有标题，否则会全部落进 named、排序失效
      if (segment.isFirstDay || segment.item.allDay) named.push(segment);
      else continuation.push(segment);
    }
    const ordered = [...named, ...continuation];
    // 超过 5 条就把余下的收进「更多」，第 6 行显示折叠入口
    const limit = ordered.length > maxVisible ? maxVisible : ordered.length;
    views.set(cell.iso, {
      visible: ordered.slice(0, limit),
      all: ordered,
      hidden: ordered.length - limit,
      total: ordered.length
    });
  }
  return views;
});

const EMPTY_VIEW: DayView = { visible: [], all: [], hidden: 0, total: 0 };

function viewOf(iso: string): DayView {
  return dayViews.value.get(iso) ?? EMPTY_VIEW;
}

/** 「更多」悬浮列表：独立浮层，不被格子的 overflow:hidden 裁掉 */
interface MorePanel {
  iso: string;
  top: number;
  left: number;
  segments: CalendarItemSegment[];
}

const morePanel = shallowRef<MorePanel | null>(null);

/** 浮层宽度 / 最大高度（加长显示全部条目） */
const PANEL_WIDTH = 320;
const PANEL_MAX_HEIGHT = 380;

function openMore(iso: string, event: MouseEvent) {
  const anchor = event.currentTarget as HTMLElement;
  const rect = anchor.getBoundingClientRect();
  let left = rect.right + 8;
  if (left + PANEL_WIDTH > window.innerWidth - 8) left = rect.left - PANEL_WIDTH - 8;
  left = Math.max(8, left);
  const top = Math.max(8, Math.min(rect.top, window.innerHeight - PANEL_MAX_HEIGHT - 8));
  // 与格子里的可见行保持同一排序（带标题的在前），避免浮层和格子顺序对不上
  morePanel.value = { iso, top, left, segments: viewOf(iso).all };
  window.addEventListener('click', closeMore);
  window.addEventListener('keydown', onMoreKeydown);
  window.addEventListener('resize', closeMore);
}

function closeMore() {
  if (!morePanel.value) return;
  morePanel.value = null;
  window.removeEventListener('click', closeMore);
  window.removeEventListener('keydown', onMoreKeydown);
  window.removeEventListener('resize', closeMore);
}

function onMoreKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeMore();
}

/** 浮层标题：月/日（数字，中英文通用） */
function dateLabel(iso: string) {
  const parts = iso.split('-');
  return parts.length >= 3 ? `${Number(parts[1])}/${Number(parts[2])}` : iso;
}

onMounted(() => {
  measureCapacity();
  if (typeof ResizeObserver !== 'undefined' && bodyRef.value) {
    bodyObserver = new ResizeObserver(measureCapacity);
    bodyObserver.observe(bodyRef.value);
  }
  // 窗口缩放时 ResizeObserver 不一定触发（父容器按百分比变化时会，双保险）
  window.addEventListener('resize', measureCapacity);
});

onBeforeUnmount(() => {
  bodyObserver?.disconnect();
  window.removeEventListener('resize', measureCapacity);
  window.removeEventListener('click', closeMore);
  window.removeEventListener('keydown', onMoreKeydown);
  window.removeEventListener('resize', closeMore);
});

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

/** 片段的起始时刻文案（只有第一天且非全天时显示时间） */
function segmentTime(segment: CalendarItemSegment): string {
  if (segment.item.allDay) return $t('calendar.allDay');
  return segment.isFirstDay ? formatMinute(segment.startMinute) : '';
}

/**
 * 片段的标题：每天都显示完整标题，与「更多」浮层保持一致。
 * 之前只在 isFirstDay 显示、后续天留空，导致格子里一片空色条而浮层里明明有名字；
 * 现在延续条也带标题，首日 / 延续只用时间列与缩进区分。
 */
function segmentTitle(segment: CalendarItemSegment): string {
  return segment.item.title;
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
    <div ref="bodyRef" class="calendar-month-body">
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
          <!--
            is-overflow：当天条目超过可见条数（会出现「更多」）时，让 5 条 + 更多共 6 行
            等分日程区高度，做到「刚好铺满」；条目少的格子不加这个类，保持固定行高不拉伸。
          -->
          <div :id="`months-${cell.iso}`" class="schedule-list" :class="{ 'is-overflow': viewOf(cell.iso).hidden > 0 }">
            <!--
              统一条目色条：跨天条目在每一天各一段，每天都显示标题；
              起始当天额外显示时间，后续天用缩进的延续条表示「这件事还没结束」。
              只渲染 viewOf(...) 里的可见行（5 条），超出的收进第 6 行「更多」。
            -->
            <div
              v-for="segment in viewOf(cell.iso).visible"
              :key="segment.item.key"
              class="flow-chip"
              :class="[segment.item.source, segment.item.state, { 'is-continuation': !segment.isFirstDay }]"
              :style="segmentStyle(segment)"
              :title="`${segmentTime(segment)}${segmentTime(segment) ? ' ' : ''}${segment.item.title}`"
              @click.stop="emit('selectItem', segment.item)"
            >
              <span v-if="segmentTime(segment)" class="flow-chip-time">{{ segmentTime(segment) }}</span>
              <span class="flow-chip-title">{{ segmentTitle(segment) }}</span>
            </div>
            <!--
              折叠入口：占最后一行，点了弹出独立悬浮列表加长显示当天全部标题。
              用 click.stop 避免冒泡到格子触发选中日期。
            -->
            <button
              v-if="viewOf(cell.iso).hidden > 0"
              type="button"
              class="schedule-more"
              @click.stop="openMore(cell.iso, $event)"
            >
              {{ $t('calendar.more') }} {{ viewOf(cell.iso).hidden }}
            </button>
            <!--
              「+ 添加日程」占位条：只在当天没有流程实例时出现。
              有实例时再显示会压在色条上面，两者叠在一起谁也看不清。
            -->
            <div v-if="!viewOf(cell.iso).total" class="schedule-add" :data-add-schedule="$t('calendar.addSchedule')" />
          </div>
          <div class="schedule-list-other" />
        </div>
      </div>
    </div>

    <!--
      「更多」悬浮列表：Teleport 到 body，脱离月格 overflow:hidden，
      加长 + 可滚动地完整显示当天所有条目的标题，不会被格子裁掉。
    -->
    <Teleport to="body">
      <div
        v-if="morePanel"
        class="rili-more-popover"
        :style="{
          top: morePanel.top + 'px',
          left: morePanel.left + 'px',
          width: PANEL_WIDTH + 'px',
          maxHeight: PANEL_MAX_HEIGHT + 'px'
        }"
        @click.stop
      >
        <div class="rili-more-header">
          <span class="rili-more-date">{{ dateLabel(morePanel.iso) }}</span>
          <span class="rili-more-count">{{ morePanel.segments.length }}</span>
          <button type="button" class="rili-more-close" aria-label="close" @click.stop="closeMore">×</button>
        </div>
        <div class="rili-more-list">
          <button
            v-for="segment in morePanel.segments"
            :key="segment.item.key"
            type="button"
            class="rili-more-item"
            :class="[segment.item.source, segment.item.state]"
            :style="segmentStyle(segment)"
            @click.stop="
              emit('selectItem', segment.item);
              closeMore();
            "
          >
            <span class="rili-more-time">
              {{ segmentTime(segment) || (segment.item.allDay ? $t('calendar.allDay') : '—') }}
            </span>
            <span class="rili-more-title">{{ segment.item.title }}</span>
          </button>
        </div>
      </div>
    </Teleport>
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
  /*
   * 条目已禁止 flex 压缩，2px 足够把独立色块分开；
   * 6 行（5 条 + 更多）一起等分剩余高度，铺满整格。
   */
  gap: 2px;
  /*
   * 占满格子除日期头之外的剩余高度：这样 clientHeight 是稳定的可测值，
   * 容量计算才有意义；同时条目不会被兄弟节点挤压。
   */
  flex: 1 1 auto;
  /* 事件多时不撑破格子：超出部分裁掉，格子高度保持不变 */
  min-height: 0;
  overflow: hidden;
  padding: 0 3px;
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
  height: 15px;
  line-height: 15px;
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
  /*
   * 禁止被 flex 压缩：月格是 flex column，默认 flex-shrink:1 会把几十条
   * 条目压成 2~3px 的细条纹，标题互相重叠、间距全丢。
   * 默认固定 15px；出现「更多」的格子由 .is-overflow 覆盖成可增长，
   * 6 行等分日程区高度，既铺满又不会把某一行拉成畸形色块。
   */
  flex: 0 0 15px;
  min-height: 15px;
  min-width: 0;
  padding: 0 6px;
  border-left: 3px solid var(--rili-flow-running);
  border-radius: 2px;
  background-color: var(--rili-flow-running-bg);
  color: var(--rili-flow-running-text);
  font-size: 12px;
  line-height: 15px;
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

/* 跨天实例的后续天：缩进一点表示延续，标题照常显示（不再留空） */
.flow-chip.is-continuation {
  padding-left: 8px;
}

.flow-chip-time {
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

/*
 * 标题要能收缩才会出现省略号：flex 子项默认 min-width:auto，
 * 不设 min-width:0 的话文字会直接被父级 overflow:hidden 硬裁断，连「…」都没有。
 */
.flow-chip-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/*
 * 出现「更多」的格子：5 条 + 更多共 6 行等分日程区高度。
 * 用 flex-grow 而不是算死像素，格子高度随屏幕 / 缩放变化时依然精确铺满；
 * 也不让「更多」一个人吃掉剩余空间（上一版加了 max-height，结果在更高的
 * 真实格子里底部留白约 20px，看起来就没铺满）。
 */
.schedule-list.is-overflow .flow-chip {
  flex: 1 1 15px;
}

/*
 * 「更多」折叠入口：第 6 行，与其它 5 行一起等分高度，文字垂直居中。
 */
.schedule-more {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  flex: 1 1 15px;
  min-height: 15px;
  width: 100%;
  padding: 0 6px;
  border: 0;
  border-radius: 2px;
  background-color: var(--rili-bg-fill);
  color: var(--rili-primary-hover);
  font-size: 12px;
  line-height: 15px;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.schedule-more:hover {
  background-color: var(--rili-primary-tint);
  color: var(--rili-primary-active);
}

/* 原来的占位区不再抢高度，日程区自己撑满剩余空间 */
.schedule-list-other {
  flex: 0 0 0;
}
</style>

<!--
  「更多」浮层 Teleport 到 body，不属于本组件的 scoped 作用域，
  所以样式单独放在全局块里；类名统一 rili-more- 前缀，避免污染其它页面。
-->
<style lang="scss">
.rili-more-popover {
  position: fixed;
  z-index: 3000;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  background-color: var(--rili-bg-elevated);
  border: 1px solid var(--rili-line-5);
  border-radius: 6px;
  box-shadow: var(--rili-shadow-menu);
}

.rili-more-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 36px;
  padding: 0 8px 0 12px;
  border-bottom: 1px solid var(--rili-line-5);
  color: var(--rili-text-1);
  font-size: 13px;
  font-weight: 500;
}

.rili-more-date {
  font-variant-numeric: tabular-nums;
}

.rili-more-count {
  padding: 0 6px;
  border-radius: 8px;
  background-color: var(--rili-bg-fill);
  color: var(--rili-text-2);
  font-size: 12px;
  line-height: 18px;
}

.rili-more-close {
  margin-left: auto;
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--rili-text-3);
  font-size: 18px;
  line-height: 24px;
  cursor: pointer;
}

.rili-more-close:hover {
  color: var(--rili-text-1);
}

.rili-more-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/*
 * 浮层里标题完整显示：允许换行、不省略，
 * 这就是「列表单独悬浮加长显示全部」——格子里放不下的长标题在这里读全。
 */
.rili-more-item {
  box-sizing: border-box;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-left: 3px solid var(--rili-flow-running);
  border-radius: 2px;
  background-color: var(--rili-flow-running-bg);
  color: var(--rili-flow-running-text);
  font-size: 12px;
  line-height: 18px;
  text-align: left;
  cursor: pointer;
}

.rili-more-item:hover {
  filter: brightness(0.97);
}

.rili-more-item.warning {
  border-left-color: var(--rili-flow-warning);
  background-color: var(--rili-flow-warning-bg);
  color: var(--rili-flow-warning-text);
}

.rili-more-item.done {
  border-left-color: var(--rili-flow-done);
  background-color: var(--rili-flow-done-bg);
  color: var(--rili-flow-done-text);
}

.rili-more-item.personal {
  border-left-color: var(--item-color);
  background-color: color-mix(in srgb, var(--item-color) 12%, transparent);
  color: var(--rili-text-1);
}

.rili-more-time {
  flex: 0 0 34px;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}

.rili-more-title {
  flex: 1 1 auto;
  min-width: 0;
  white-space: normal;
  word-break: break-word;
}
</style>
