<script setup lang="ts">
/**
 * 20261021-chenweihua-腾讯日历「日程管理」复刻页：时间轴网格（日视图 / 周视图共用）
 *
 * 20261026-chenweihua-新增：在时间轴上渲染流程实例色块（按开始-结束时间定位）。
 *
 * 依赖：@/components/custom/svg-icon.vue、../constants、../styles/day-cell.scss、../types、../utils/flowEvents
 * 被依赖：index.vue
 * 约束：DOM 层级与 class 命名严格对齐参考页源码（React 组件 module 3016 的周视图 X）：
 *  1. 日视图 = 1 列、周视图 = 7 列，同一套网格组件按「传入几天」复用；
 *  2. 表头结构：左「全天」+ 右「每列 = 星期名 + 日期数字 + 农历」+ 下方全天事件区；
 *  3. 时间刻度共 25 格（0:00 ~ 24:00），文案是「上午0:00 / 下午12:00」这种中文 12 小时制；
 *  4. 时间轴高度 24 × 58px + 末位 18px = 1410px，正好等于参考页的 min-height:1410px。
 */
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { $t } from '@/locales';
import type { CalendarCell } from '../types';
import { buildItemSegments, itemUrgencyClass, layoutSegments } from '../utils/calendarItems';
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

/** 一天的总分钟数：色块的 top / height 都按它折算成百分比 */
const MINUTES_PER_DAY = 24 * 60;

/**
 * 并排栏宽下限（px）
 *
 * 一栏至少要有这么宽，标题才有一两个字可见。几十条同时进行中的流程原本会被
 * layoutSegments 拆成几十栏（每栏 4%，标题全被裁掉、只剩细条纹），
 * 所以按列宽反算栏数上限，超出的折叠进「更多 N」。
 */
const MIN_COL_WIDTH = 64;

/** 栏数上限（含「更多」那一栏）：日视图再宽也不超过 4 栏，否则每栏又变窄 */
const MAX_COLS = 4;

/** 时间轴事件区容器，用来量单列实际宽度 */
const eventsRef = ref<HTMLElement | null>(null);
/** 单列实际宽度；0 = 还没量到（首帧），此时按上限兜底 */
const columnWidth = ref(0);
let columnObserver: ResizeObserver | null = null;

function measureColumnWidth() {
  const column = eventsRef.value?.querySelector('.wecalendar-dayevent') as HTMLElement | null;
  columnWidth.value = column?.clientWidth ?? 0;
}

/** 一列最多并排几栏：列越窄栏数越少，保证每栏都够宽显示标题 */
const maxCols = computed(() => {
  if (columnWidth.value <= 0) return MAX_COLS;
  // 下限 2 栏：若只允许 1 栏，「更多」会独占整列、可见条目变成 0
  return Math.min(MAX_COLS, Math.max(2, Math.floor(columnWidth.value / MIN_COL_WIDTH)));
});

/** 一列里被折叠出来的「更多」入口 */
interface OverflowEntry {
  key: string;
  /** 该重叠块的全部片段（含已可见的），点开浮层展示完整列表 */
  segments: CalendarItemSegment[];
  /** 折叠了多少条 */
  hidden: number;
  /** 纵向位置与高度（百分比，按一天 1440 分钟折算） */
  top: number;
  height: number;
  col: number;
  cols: number;
}

interface DayLayout {
  visible: LaidOutSegment[];
  overflow: OverflowEntry[];
}

const EMPTY_LAYOUT: DayLayout = { visible: [], overflow: [] };

/**
 * 某一列的分时段片段：分列 + 超限折叠
 *
 * 同一列里重叠的条目并排显示；重叠数超过 maxCols 时最右侧一栏让给「更多 N」，
 * 其余条目折叠 —— 每栏都保留可读宽度，而不是全部压成细条纹。
 */
const layoutsByDay = computed(() => {
  const limit = maxCols.value;
  const map = new Map<string, DayLayout>();

  for (const head of props.days) {
    const timed = (segmentsByDay.value.get(head.iso) ?? []).filter(segment => !segment.item.allDay);
    const laidOut = layoutSegments(timed, limit);
    const visible = laidOut.filter(segment => !segment.overflow);

    // 折叠条目按重叠块归组：一个块一个「更多」入口，纵向范围取该块的折叠条目区间
    const buckets = new Map<number, LaidOutSegment[]>();
    for (const segment of laidOut) {
      if (!segment.overflow) continue;
      const bucket = buckets.get(segment.cluster);
      if (bucket) bucket.push(segment);
      else buckets.set(segment.cluster, [segment]);
    }

    const overflow: OverflowEntry[] = [];
    for (const [cluster, hiddenSegments] of buckets) {
      const members = laidOut.filter(segment => segment.cluster === cluster);
      const startMinute = Math.min(...hiddenSegments.map(segment => segment.startMinute));
      const endMinute = Math.max(...hiddenSegments.map(segment => segment.endMinute));
      overflow.push({
        key: `${head.iso}-${cluster}`,
        segments: members,
        hidden: hiddenSegments.length,
        top: (startMinute / MINUTES_PER_DAY) * 100,
        height: ((endMinute - startMinute) / MINUTES_PER_DAY) * 100,
        col: limit - 1,
        cols: limit
      });
    }

    map.set(head.iso, { visible, overflow });
  }
  return map;
});

function layoutOf(iso: string): DayLayout {
  return layoutsByDay.value.get(iso) ?? EMPTY_LAYOUT;
}

/** 「更多」入口的位置与尺寸：占最右侧那一栏，纵向覆盖被折叠条目的时间区间 */
function overflowStyle(entry: OverflowEntry): { top: string; height: string; left: string; width: string } {
  const width = 100 / Math.max(1, entry.cols);
  return {
    top: `${entry.top}%`,
    height: `${entry.height}%`,
    left: `calc(${width * entry.col}% + 1px)`,
    width: `calc(${width}% - 3px)`
  };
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

/**
 * 「更多」浮层
 *
 * 折叠进「更多」的条目在格子里只剩一个计数，完整标题必须另开一块地方读，
 * 所以浮层 Teleport 到 body —— 否则会被 .wecalendar-dayevent 的定位与滚动容器裁掉。
 */
interface MorePanel {
  iso: string;
  top: number;
  left: number;
  segments: CalendarItemSegment[];
}

const morePanel = shallowRef<MorePanel | null>(null);
const PANEL_WIDTH = 320;
const PANEL_MAX_HEIGHT = 360;

function openMore(iso: string, entry: OverflowEntry, event: Event) {
  const anchor = event.currentTarget as HTMLElement;
  const rect = anchor.getBoundingClientRect();
  let left = rect.right + 8;
  if (left + PANEL_WIDTH > window.innerWidth - 8) left = rect.left - PANEL_WIDTH - 8;
  left = Math.max(8, left);
  const top = Math.max(8, Math.min(rect.top, window.innerHeight - PANEL_MAX_HEIGHT - 8));
  // 与格子里的顺序一致：同一重叠块的全部条目，可见的在前、折叠的在后
  morePanel.value = { iso, top, left, segments: entry.segments };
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

/** 浮层标题里的日期：2026-11-12 → 11/12 */
function dateLabel(iso: string) {
  const parts = iso.split('-');
  return parts.length >= 3 ? `${Number(parts[1])}/${Number(parts[2])}` : iso;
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

  /*
   * 量单列宽度：栏数上限取决于列宽（日视图宽、周视图窄），
   * 窗口缩放 / 侧栏折叠都会改变它，所以要跟着 ResizeObserver 更新。
   */
  measureColumnWidth();
  if (typeof ResizeObserver !== 'undefined' && eventsRef.value) {
    columnObserver = new ResizeObserver(measureColumnWidth);
    columnObserver.observe(eventsRef.value);
  }
  window.addEventListener('resize', measureColumnWidth);

  const container = containerRef.value;
  if (!container) return;
  // 每小时 58px（24 × 58px + 18px = 1410px），滚到当前小时前 2 小时处
  const hourHeight = 58;
  const targetHour = Math.max(0, new Date().getHours() - 2);
  container.scrollTop = targetHour * hourHeight;
});

onUnmounted(() => {
  if (nowTimer) window.clearInterval(nowTimer);
  columnObserver?.disconnect();
  window.removeEventListener('resize', measureColumnWidth);
  window.removeEventListener('click', closeMore);
  window.removeEventListener('keydown', onMoreKeydown);
  window.removeEventListener('resize', closeMore);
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
        <div ref="eventsRef" class="wecalendarview-week-container-events">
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
              只渲染没被折叠的片段：重叠太多时最右侧一栏让给「更多 N」，
              否则几十条会被压成几像素宽的细条纹，标题全被裁掉。
            -->
            <div
              v-for="segment in layoutOf(head.iso).visible"
              :key="segment.item.key"
              class="flow-block"
              :class="[segment.item.source, segment.item.state, itemUrgencyClass(segment.item)]"
              :style="segmentStyle(segment)"
              :title="`${segment.item.title} ${segmentTime(segment)}`"
              @click.stop="emit('selectItem', segment.item)"
            >
              <div class="flow-block-inner">
                <span class="flow-block-title">{{ segment.item.title }}</span>
                <span class="flow-block-time">{{ segmentTime(segment) }}</span>
              </div>
            </div>
            <!--
              折叠入口：占最右侧一栏，点开浮层读完整列表。
              用 div 而不是 button —— 浏览器给 button 的内容加了垂直居中的匿名盒，
              会把里面吸附（sticky）的文字顶到整块中间，滚到上午就看不见了。
              所以这里自己补 role / tabindex / 键盘事件来保住可访问性。
            -->
            <div
              v-for="entry in layoutOf(head.iso).overflow"
              :key="entry.key"
              class="flow-more"
              role="button"
              tabindex="0"
              :style="overflowStyle(entry)"
              :title="`${$t('calendar.more')} ${entry.hidden}`"
              @click.stop="openMore(head.iso, entry, $event)"
              @keydown.enter.prevent="openMore(head.iso, entry, $event)"
              @keydown.space.prevent="openMore(head.iso, entry, $event)"
            >
              <span class="flow-more-text">{{ $t('calendar.more') }} {{ entry.hidden }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!--
      折叠条目的完整列表：Teleport 到 body。
      时间轴每一列都是 position:relative 且外层有 overflow-y:auto，
      浮层留在原地会被裁成一条缝，只有挂到 body 才能完整展开。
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
            :class="[segment.item.source, segment.item.state, itemUrgencyClass(segment.item)]"
            :style="{ '--item-color': segment.item.color }"
            @click.stop="
              emit('selectItem', segment.item);
              closeMore();
            "
          >
            <span class="rili-more-time rili-more-time-range">{{ segmentTime(segment) }}</span>
            <span class="rili-more-title">{{ segment.item.title }}</span>
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped lang="scss">
/* 与月视图共用的「日期数字 + 农历」样式 */
@use '../styles/day-cell.scss';

/* 表头 */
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
  font-family: var(--font-sans);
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
  font-family: var(--font-sans);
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

/* 时间轴 */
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
  font-family: var(--font-sans);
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
  /* 极短的事件（几分钟）也要能看见，给一个最小高度 */
  min-height: 18px;
  padding: 2px 6px;
  border-left: 3px solid var(--rili-flow-running);
  border-radius: 2px;
  background-color: var(--rili-flow-running-bg);
  color: var(--rili-flow-running-text);
  font-size: 12px;
  line-height: 16px;
  /*
   * 这里不能 overflow:hidden。
   *
   * 跨天流程的一段往往长达十几小时（00:00~当前时刻），标题原本贴在块顶，
   * 一旦滚到上午，整块只剩一片没有文字的底色 —— 用户看到的就是「标题没显示」。
   * 改成让内容吸附（sticky，见 .flow-block-inner）后，标题始终贴在可视区顶部；
   * 而 overflow:hidden 会把 sticky 的参照系钉死在这个块自己身上，吸附就失效了。
   * 标题的省略号由 .flow-block-title 自己的 overflow 负责，不依赖父级裁剪。
   */
  overflow: visible;
  cursor: pointer;
}

/*
 * 块内容吸附在滚动容器顶部
 *
 * 最近的滚动祖先是 .wecalendarview-week-container，sticky 以它的视口为参照，
 * 且被 .flow-block 的高度范围约束 —— 块滚出视野后标题自然跟着离开。
 */
.flow-block-inner {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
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

/*
 * 20261127-chenweihua：流程块底色与标题色按紧急程度着色，与流程详情页顶栏同口径
 * （紧急=--warn-soft/--warn-text，非常紧急=--danger-soft/--danger-text）。
 * 状态（进行中 / 即将超时 / 已办结）只保留在左侧色条上，因此这三条必须写在
 * .flow-block.warning/.done 之后，才能覆盖它们的状态底色与文字色。
 * 一般档位用中性浅底 --rili-bg-fill，与详情页「一般档位不着色」一致，
 * 同时保住时间轴上色块的形状（不铺底色会退化成一条细线）。
 */
.flow-block.flow {
  background-color: var(--rili-bg-fill);
  color: var(--rili-text-1);
}

.flow-block.flow.is-urgent {
  background-color: var(--warn-soft);
  color: var(--warn-text);
}

.flow-block.flow.is-very-urgent {
  background-color: var(--danger-soft);
  color: var(--danger-text);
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

/*
 * 「更多」折叠入口
 *
 * 与月视图同一套语义：重叠条目过多时不再继续压窄每一栏，而是把溢出的收进这里。
 * 虚线边框 + 浅底是为了和实心色块区分开 —— 它是入口，不是一条日程。
 */
.flow-more {
  box-sizing: border-box;
  position: absolute;
  z-index: 2;
  display: block;
  min-height: 18px;
  padding: 0;
  border: 1px dashed var(--rili-line-3);
  border-radius: 2px;
  background-color: var(--rili-bg-fill);
  color: var(--rili-primary-hover);
  font-size: 11px;
  text-align: left;
  /* 同 .flow-block：不裁剪，才能让里面的文字吸附在滚动容器顶部 */
  overflow: visible;
  cursor: pointer;
}

.flow-more:hover {
  border-color: var(--rili-primary-hover);
}

/* 入口纵向覆盖整个重叠块，文字吸附在可视区顶部，滚到哪都看得到「更多 N」 */
.flow-more-text {
  position: sticky;
  top: 0;
  display: block;
  min-height: 18px;
  padding: 0 4px;
  line-height: 18px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 当前时刻红线压在色块之上：它是「现在在哪」的参照，不该被业务色块盖住 */
.wecalendar-dayevent-instructions {
  z-index: 3;
}
</style>
