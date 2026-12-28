<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 受约人「我的日程」日历（P4-17）：
 * 把工作台四栏里的订单按 slotTime 铺到月历上，让人一眼看到「哪天几点要上门」。
 *
 * 为什么单独抽组件：provider/index.vue 已承载四栏 + 分页 + 改期改人，
 * 再塞一个FullCalendar 会顶破 .vue ≤500 行的硬约束。
 *
 * 为什么用 FullCalendar而不是手写网格：依赖已在 package.json
 * （@fullcalendar/core|daygrid|timegrid|vue3），项目内 calendar / collab-task /
 * meeting 三处都有先例，风格与踩坑都踩过了。
 *
 * 数据源复用工作台同一接口（fetchWorkbenchPending 拉四个 tab），
 * 不额外造接口 —— 受约人可见的订单集合本就等于四栏的并集。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { CalendarOptions, EventInput } from '@fullcalendar/core';
import { fetchWorkbenchPending } from '@/service/api/reservation';

const router = useRouter();

/** 与工作台四栏一致：待确认/待服务/服务中/已完成，已完成不算「将要上门」故不进日历 */
const PENDING_TABS = ['pending_confirm', 'pending_service', 'serving'] as const;

/** 单次拉取上限：受约人一周内的单不会太多，取 100 足够铺满月历且不至于压垮接口 */
const FETCH_SIZE = 100;

const loading = ref(false);
const orders = ref<Api.Reservation.Order[]>([]);

/**
 * 事件配色按状态取。四栏状态各自的语义色与 StatusTag 保持一致，
 * 不用 portal-copy 的色表（那是给文字用的，色值在两处各存一份反而容易漂）。
 * 20261228-chenweihua：改为「浅底 + 左色条 + 深色文字」的色条配色，
 * 与日程管理（rili-calendar）月视图的流程条目保持同一套视觉语言。
 */
interface EventTone {
  bg: string;
  border: string;
  text: string;
}
const STATUS_TONE: Record<string, EventTone> = {
  assigned: { border: '#3a6df0', bg: 'rgba(58, 109, 240, 0.12)', text: '#1d4ed8' },
  provider_confirmed: { border: '#52c41a', bg: 'rgba(82, 196, 26, 0.14)', text: '#15803d' },
  confirmed: { border: '#52c41a', bg: 'rgba(82, 196, 26, 0.14)', text: '#15803d' },
  pending_service_form: { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', text: '#b45309' },
  ready: { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', text: '#b45309' },
  servicing: { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)', text: '#b45309' }
};
/** 未命中状态色时的兜底中性色条 */
const DEFAULT_TONE: EventTone = { border: '#94a3b8', bg: 'rgba(148, 163, 184, 0.16)', text: '#64748b' };

/**
 * 20261009-audit：用类型谓词收窄，而不是在 map 里写 `o.slotTime?.slice()` / `?? ''`。
 * 前者 filter 已经保证 slotTime 有值，可选链与空值合并在语义上是不可达分支——
 * 留着只会让分支覆盖率永远到不了 100%（规范 §4.7），也掩盖「这里确实不会为空」的事实。
 */
type DatedOrder = Api.Reservation.Order & { slotTime: string };

const events = computed<EventInput[]>(() =>
  orders.value
    .filter((o): o is DatedOrder => Boolean(o.slotTime))
    .map(o => {
      const tone = STATUS_TONE[o.status] ?? DEFAULT_TONE;
      return {
        id: o.id,
        title: `${o.serviceName} ${o.slotTime.slice(11, 16)}`.trim(),
        start: o.slotTime,
        end: o.endTime ?? o.slotTime,
        backgroundColor: tone.bg,
        borderColor: tone.border,
        textColor: tone.text,
        extendedProps: { status: o.status, orderNo: o.orderNo }
      };
    })
);

const options = computed<CalendarOptions>(() => ({
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  initialView: 'dayGridMonth',
  locale: 'zh-cn',
  firstDay: 1,
  // 受约人的单量按天看更实用，月视图一屏能看完当月所有上门
  headerToolbar: { left: 'prev,next today', center: 'title', right: '' },
  // 20261228-chenweihua：显式指定按钮文案，避免 FullCalendar 语言包未加载时露出 today/prev/next
  buttonText: { today: '今天', prev: '上一月', next: '下一月' },
  // 20261228-chenweihua：高度自适应 + 不折叠超出行数，让整月日程完整展示不出现滚动截断
  height: 'auto',
  fixedWeekCount: false,
  dayMaxEventRows: false,
  expandRows: true,
  // 20261228-chenweihua：月视图用块状色条展示，与日程管理月视图条目一致
  eventDisplay: 'block',
  events: events.value,
  eventClick(info) {
    // 点日程直达详情，比让人回四栏里找单更快
    const id = info.event.id;
    if (id) router.push(`/reservation/order-detail?id=${id}`);
  }
}));

/**
 * 20261007-chenweihua：四个 tab 分四次取，而不是一次取全量。
 * 后端 workbench/pending 的 tab 是互斥状态区间（已在上轮修过受约人越权），
 * 并集才等于「我接下来要上门的所有单」；只取一个 tab 会漏。
 */
async function load() {
  loading.value = true;
  try {
    // 四个 tab 分四次取，彼此独立，并行请求比串行 await 更快也更省后端连接。
    // 后端 workbench/pending 的 tab 是互斥状态区间（已在上轮修过受约人越权），
    // 并集才等于「我接下来要上门的所有单」；只取一个 tab 会漏。
    const results = await Promise.all(
      PENDING_TABS.map(tab => fetchWorkbenchPending({ pageNum: 1, pageSize: FETCH_SIZE, tab }))
    );
    const collected = results.flatMap(
      (r: { data?: Api.Reservation.PageListResult<Api.Reservation.Order> | null; error?: unknown }) =>
        r.data?.rows ?? []
    );
    // 同一单可能命中多个 tab 的状态区间兜底分支，按 id 去重
    const seen = new Set<string>();
    orders.value = collected.filter((o: Api.Reservation.Order) => (seen.has(o.id) ? false : (seen.add(o.id), true)));
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[ScheduleCalendar] load failed:', e);
    orders.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <NCard size="small" class="rsv-sched">
    <NSpin :show="loading">
      <FullCalendar :options="options" />
      <NEmpty v-if="!loading && !events.length" size="small" class="rsv-sched__empty" />
    </NSpin>
  </NCard>
</template>

<style scoped>
.rsv-sched__empty {
  padding: 24px 0;
}

/*
 * 20261228-chenweihua：复用日程管理（rili-calendar）的视觉令牌与组件风格
 * 卡片内边距去掉让日历铺满；工具栏改为白底细线 + 分段按钮；
 * 网格线、今天列、日期圆圈、色条条目全部对齐日程管理月视图。
 */
.rsv-sched {
  overflow: hidden;
}
.rsv-sched :deep(.n-card__content) {
  padding: 0;
}
.rsv-sched :deep(.fc) {
  --fc-border-color: var(--rili-line-4, rgba(0, 20, 92, 0.07));
  --fc-today-bg-color: var(--rili-today-tint, rgba(14, 98, 255, 0.035));
  --fc-neutral-bg-color: var(--rili-bg-fill, #f7f8fb);
  --fc-page-bg-color: transparent;
  font-family: var(--font-sans);
  color: var(--rili-text-1, #1f2233);
}

/* 工具栏：与日程管理页头一致的白底带底边 + 左侧分段翻页组 */
.rsv-sched :deep(.fc .fc-toolbar.fc-header-toolbar) {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 10px;
  margin: 0;
  padding: 10px 14px;
  background: var(--rili-bg-page, transparent);
  border-bottom: 1px solid var(--rili-line-3, rgba(0, 20, 92, 0.06));
}
.rsv-sched :deep(.fc .fc-toolbar-chunk) {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rsv-sched :deep(.fc .fc-toolbar-title) {
  margin: 0 0 0 4px;
  font-size: 16px;
  font-weight: 500;
  color: var(--rili-text-1, #1f2233);
}
.rsv-sched :deep(.fc .fc-button-group) {
  border: 1px solid var(--rili-line-5, rgba(0, 20, 92, 0.08));
  border-radius: 4px;
  overflow: hidden;
}
.rsv-sched :deep(.fc .fc-button) {
  height: 30px;
  margin: 0;
  padding: 0 11px;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  font-size: 13px;
  font-weight: 400;
  color: var(--rili-text-1, #1f2233);
  background: transparent;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.rsv-sched :deep(.fc .fc-button-group > .fc-button + .fc-button) {
  border-left: 1px solid var(--rili-line-5, rgba(0, 20, 92, 0.08));
}
.rsv-sched :deep(.fc .fc-button:hover) {
  color: var(--rili-primary, #0e62ff);
  background: var(--rili-bg-fill, #f7f8fb);
}
.rsv-sched :deep(.fc .fc-button:focus),
.rsv-sched :deep(.fc .fc-button:active) {
  box-shadow: none;
  color: var(--rili-primary, #0e62ff);
  background: var(--rili-bg-fill, #f7f8fb);
}
.rsv-sched :deep(.fc .fc-today-button) {
  border: 1px solid var(--rili-line-5, rgba(0, 20, 92, 0.08));
  border-radius: 4px;
}
.rsv-sched :deep(.fc .fc-today-button:disabled) {
  opacity: 1;
  color: var(--rili-text-3, #999da8);
  background: var(--rili-bg-fill, #f7f8fb);
}

/* 网格：去外框、细分割线，表头低对比居中 */
.rsv-sched :deep(.fc .fc-scrollgrid) {
  border: 0;
}
.rsv-sched :deep(.fc .fc-col-header-cell) {
  padding: 8px 0;
  border-color: var(--rili-line-3, rgba(0, 20, 92, 0.06));
  background: transparent;
  font-size: 12px;
  font-weight: 500;
  color: var(--rili-text-2, #525564);
}
.rsv-sched :deep(.fc .fc-col-header-cell.fc-day-today) {
  color: var(--rili-primary, #0e62ff);
}
.rsv-sched :deep(.fc .fc-col-header-cell-cushion) {
  padding: 0;
  color: inherit;
  text-decoration: none;
}
.rsv-sched :deep(.fc .fc-daygrid-day) {
  background: transparent;
  transition: background-color 0.15s ease;
}
.rsv-sched :deep(.fc .fc-daygrid-day:hover) {
  background: var(--rili-bg-cell-hover, #fbfcff);
}
.rsv-sched :deep(.fc .fc-daygrid-day.fc-day-today) {
  background: var(--rili-today-tint, rgba(14, 98, 255, 0.035));
}
.rsv-sched :deep(.fc .fc-daygrid-day-top) {
  flex-direction: row;
  justify-content: flex-start;
  padding: 4px 0 2px 6px;
}
.rsv-sched :deep(.fc .fc-daygrid-day-number) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 24px;
  height: 24px;
  padding: 0 4px;
  border-radius: 50%;
  font-size: 13px;
  color: var(--rili-text-1, #1f2233);
  text-decoration: none;
  font-variant-numeric: tabular-nums;
}
.rsv-sched :deep(.fc .fc-day-other .fc-daygrid-day-number) {
  color: var(--rili-text-4, #cbccd2);
}
.rsv-sched :deep(.fc .fc-daygrid-day.fc-day-today .fc-daygrid-day-number) {
  color: var(--rili-on-primary, #fff);
  background: var(--rili-primary, #0e62ff);
  font-weight: 500;
}

/* 条目：浅底色块 + 左侧状态色条，圆角细字，与月视图流程条目一致 */
.rsv-sched :deep(.fc .fc-daygrid-event) {
  margin: 1px 4px;
  padding: 1px 6px;
  border-top: 0;
  border-right: 0;
  border-bottom: 0;
  border-left-width: 3px;
  border-left-style: solid;
  border-radius: 3px;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  transition: filter 0.15s ease;
}
.rsv-sched :deep(.fc .fc-daygrid-event:hover) {
  filter: brightness(0.97);
}
.rsv-sched :deep(.fc .fc-event-time) {
  margin-right: 4px;
  font-variant-numeric: tabular-nums;
  opacity: 0.85;
}
.rsv-sched :deep(.fc .fc-event-title) {
  font-weight: 400;
  /* 20261228-chenweihua：标题过长时省略号收尾，避免文字被硬截断 */
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rsv-sched :deep(.fc .fc-daygrid-more-link) {
  padding: 0 4px;
  font-size: 12px;
  font-weight: 400;
  color: var(--rili-primary-hover, #3683ff);
}
.rsv-sched :deep(.fc .fc-popover) {
  border-color: var(--rili-line-5, rgba(0, 20, 92, 0.08));
  border-radius: 8px;
  box-shadow: var(--rili-shadow-menu, 0 4px 30px rgba(0, 20, 92, 0.16));
}
</style>
