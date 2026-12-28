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
 * 事件色按状态取。四栏状态各自的语义色与 StatusTag 保持一致，
 * 不用 portal-copy 的色表（那是给文字用的，色值在两处各存一份反而容易漂）。
 */
const STATUS_COLOR: Record<string, string> = {
  assigned: '#3a6df0',
  provider_confirmed: '#52c41a',
  confirmed: '#52c41a',
  pending_service_form: '#f59e0b',
  ready: '#f59e0b',
  servicing: '#f59e0b'
};

/**
 * 20261009-audit：用类型谓词收窄，而不是在 map 里写 `o.slotTime?.slice()` / `?? ''`。
 * 前者 filter 已经保证 slotTime 有值，可选链与空值合并在语义上是不可达分支——
 * 留着只会让分支覆盖率永远到不了 100%（规范 §4.7），也掩盖「这里确实不会为空」的事实。
 */
type DatedOrder = Api.Reservation.Order & { slotTime: string };

const events = computed<EventInput[]>(() =>
  orders.value
    .filter((o): o is DatedOrder => Boolean(o.slotTime))
    .map(o => ({
      id: o.id,
      title: `${o.serviceName} ${o.slotTime.slice(11, 16)}`.trim(),
      start: o.slotTime,
      end: o.endTime ?? o.slotTime,
      backgroundColor: STATUS_COLOR[o.status] ?? '#94a3b8',
      borderColor: STATUS_COLOR[o.status] ?? '#94a3b8',
      extendedProps: { status: o.status, orderNo: o.orderNo }
    }))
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
  height: 420,
  fixedWeekCount: false,
  dayMaxEventRows: 3,
  expandRows: true,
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
</style>
