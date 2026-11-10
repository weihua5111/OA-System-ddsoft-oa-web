<script setup lang="ts">
/**
 * OKR 打卡日历（O8）
 *
 * 20261106-chenweihua：接线真实契约，五处纠正
 * 1. 🔴 日历格按 `checkinDate` 归位，不再切 `createTime` 前 10 位 ——
 *    createTime 是「什么时候提交的」，checkinDate 才是「打的是哪一天」，跨天补卡两者不同日。
 * 2. 🔴 字段换成后端列名：`cycleWeek`（不是 week）、`progressDesc`（不是 progressNote）、
 *    `ownerName`（不是 reporterName）；信心度是后端 3 档，旧界面那 4 档后端根本不认。
 * 3. 数据源用 `fetchCheckins` 而不是 `fetchCheckinCalendar`：后者按**单个 KR** 返回补齐的空格，
 *    本页要跨 KR 汇总，用它就是 N 次请求；空格与缺卡周数改由本地按周次现算。
 * 4. 「漏打卡」只在周期日期区间内判：周期开始前的工作日和未来的日子都不算漏，
 *    否则日历刚打开就是一片灰点，把真正漏的那几周淹掉了。
 * 5. 周次口径与打卡页同源（`clampedCycleWeek` 按起始日现算，后端没有 current_week 列）。
 *    周期取不到时数字一律显示占位符，不兜成 0 —— 0 周会被读成「一周都没漏」。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchCheckins, fetchCycles, fetchKeyResults } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { CONFIDENCE_OPTIONS, confidenceColor, confidenceLabel } from '@/views/okr/utils/confidence';
import { clampedCycleWeek, toIsoDay } from '@/views/okr/utils/cycle';
import { PLACEHOLDER, formatDateTime, formatMetricValue, formatWeek } from '@/views/okr/utils/format';
import type { OkrCheckin, OkrKeyResult } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: checkinData, loading, error: checkinError } = useOkrPage(fetchCheckins);
const { data: krs, loading: krLoading } = useOkrPage(fetchKeyResults);
const { data: cycles } = useOkrPage(fetchCycles);

/**
 * 打卡数据的同步状态短语，显示在月历/周视图卡片右上角。
 *
 * 20261110-chenweihua：🔴 日历骨架不再等打卡接口。
 * 月历的格子是 `calendarCells` 按 `monthCursor` 纯本地算出来的，一个日期都不依赖后端；
 * 原先用 `:loading="loading"` 把整张月历压在骨架后面，接口一慢（本页拉的是整周期明细）
 * 用户面对的就是「一直加载中、什么都看不见」，只能靠切月/周让卡片重挂载才碰巧画出来。
 * 现在格子先出、圆点后补，进度只用右上角一行小字交代，接口失败也照实说明而不是假装有数据。
 */
const syncHint = computed(() => {
  if (loading.value) return '打卡数据加载中…';
  if (checkinError.value) return '打卡数据加载失败，圆点可能不全';
  return '';
});

/* ---------- 周期与周次 ---------- */

/** 页面主周期：筛选栏选了哪个就是哪个；取不到就只显示占位，不挑「第一个周期」顶上 */
const pageCycle = computed(() => (cycles.value ?? []).find(c => c.id === store.cycleId) ?? null);

/** 周期已过周数（封顶到总周数）；周期缺失为 null */
const pageWeek = computed(() => (pageCycle.value ? clampedCycleWeek(pageCycle.value).cycleWeek : null));

/** 周期日期区间（含首尾）；YYYY-MM-DD 定长串可直接字典序比较 */
const cycleRange = computed(() => {
  const cycle = pageCycle.value;
  if (!cycle) return null;
  return { from: cycle.startDate.slice(0, 10), to: cycle.endDate.slice(0, 10) };
});

const weekSummary = computed(() => {
  const cycle = pageCycle.value;
  const week = pageWeek.value;
  if (!cycle || week === null) return PLACEHOLDER;
  return formatWeek(cycle.cycleName, week);
});

/* ---------- 打卡记录派生 ---------- */

/**
 * 🔴 只取本页周期的打卡：`fetchCheckins` 已按 store.query 过滤，但周次是「每个周期各自从第 1 周
 * 数起」的，混进别的周期的记录会让第 3 周和另一个周期的第 3 周落在同一格里。
 */
const cycleCheckins = computed(() => {
  const cycle = pageCycle.value;
  if (!cycle) return [];
  return (checkinData.value ?? [])
    .filter(c => c.cycleId === cycle.id)
    .slice()
    .sort((a, b) => b.checkinDate.localeCompare(a.checkinDate) || b.createTime.localeCompare(a.createTime));
});

/** 「YYYY-MM-DD」→ 当日打卡（已按日期倒序） */
const recordsByDay = computed(() => {
  const map = new Map<string, OkrCheckin[]>();
  cycleCheckins.value.forEach(c => {
    const list = map.get(c.checkinDate);
    if (list) list.push(c);
    else map.set(c.checkinDate, [c]);
  });
  return map;
});

function recordsOf(day: string): OkrCheckin[] {
  return recordsByDay.value.get(day) ?? [];
}

/** 参与 KR：周期内至少打过一次卡的 KR 数 */
const involvedKrs = computed(() => new Set(cycleCheckins.value.map(c => c.keyResultId)).size);

/** 打卡天数：有记录的日历日去重 */
const checkinDays = computed(() => recordsByDay.value.size);

/** 周期内已有记录的周次集合，缺卡周数由它和已过周数对账得出 */
const checkedWeeks = computed(() => new Set(cycleCheckins.value.map(c => c.cycleWeek)));

/** 已过周次里完全没有打卡的周数；周次取不到为 null（界面上显示占位而不是 0） */
const missedWeeks = computed<number | null>(() => {
  const week = pageWeek.value;
  if (week === null) return null;
  let missed = 0;
  for (let w = 1; w <= week; w += 1) {
    if (!checkedWeeks.value.has(w)) missed += 1;
  }
  return missed;
});

function numberText(value: number | null): string {
  return value === null ? PLACEHOLDER : String(value);
}

/* ---------- 月历 ---------- */

/** 月份基准（该月 1 号），只算一次并随「‹ ›」切换 */
const todayIso = toIsoDay(new Date());

/** 归到当月 1 号：月首空格、周视图起点都以此为基准，避免各处重复拼 Date */
function firstOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

const monthCursor = ref(firstOfMonth(new Date()));

const monthLabel = computed(() => `${monthCursor.value.getFullYear()} 年 ${monthCursor.value.getMonth() + 1} 月`);

const daysInMonth = computed(() =>
  new Date(monthCursor.value.getFullYear(), monthCursor.value.getMonth() + 1, 0).getDate()
);

/** 周一为一周起点，月首前的空格数 */
const leadingBlanks = computed(() => (firstOfMonth(monthCursor.value).getDay() + 6) % 7);

const calendarCells = computed(() => {
  const year = monthCursor.value.getFullYear();
  const month = monthCursor.value.getMonth();
  const cells: ({ day: string; date: number } | null)[] = [];
  for (let i = 0; i < leadingBlanks.value; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth.value; d += 1) {
    cells.push({ day: toIsoDay(new Date(year, month, d)), date: d });
  }
  return cells;
});

function isToday(day: string): boolean {
  return day === todayIso;
}

function isFuture(day: string): boolean {
  return day > todayIso;
}

function isWeekend(day: string): boolean {
  const weekday = new Date(`${day}T00:00:00`).getDay();
  return weekday === 0 || weekday === 6;
}

/** 落在周期区间内才算「该打卡」的日子；区间外（含周期未取到）一律不参与漏打卡判定 */
function dayInCycle(day: string): boolean {
  const range = cycleRange.value;
  if (!range) return false;
  return day >= range.from && day <= range.to;
}

/* ---------- KR 筛选 ---------- */

/** 勾选要显示的 KR；空数组代表默认的全选态 */
const visibleKrIds = ref<string[]>([]);
const effectiveKrIds = computed(() =>
  visibleKrIds.value.length ? visibleKrIds.value : (krs.value ?? []).map(k => k.id)
);

function visibleRecords(day: string): OkrCheckin[] {
  return recordsOf(day).filter(c => effectiveKrIds.value.includes(c.keyResultId));
}

/** 工作日、已过、且在周期内当天却没卡 → 漏打卡 */
function isMissed(day: string): boolean {
  return dayInCycle(day) && !isWeekend(day) && !isFuture(day) && visibleRecords(day).length === 0;
}

/** 当日最多 5 个点，超出折叠成「+N」：8px 的点挤成一排本来就读不出数量 */
const MAX_DOTS = 5;

function visibleDots(day: string): OkrCheckin[] {
  return visibleRecords(day).slice(0, MAX_DOTS);
}

function dotOverflow(day: string): number {
  return Math.max(visibleRecords(day).length - MAX_DOTS, 0);
}

function krById(krId: string): OkrKeyResult | undefined {
  return (krs.value ?? []).find(k => k.id === krId);
}

function krTitle(krId: string): string {
  return krById(krId)?.title ?? krId;
}

function krUnit(krId: string): string | null {
  return krById(krId)?.unit ?? null;
}

/** 单 KR 在周期内缺卡的周数；周次取不到为 null */
function krMissingWeeks(krId: string): number | null {
  const week = pageWeek.value;
  if (week === null) return null;
  const present = new Set(cycleCheckins.value.filter(c => c.keyResultId === krId).map(c => c.cycleWeek));
  let missed = 0;
  for (let w = 1; w <= week; w += 1) {
    if (!present.has(w)) missed += 1;
  }
  return missed;
}

/**
 * KR 筛选行的统计。
 * 20261106-chenweihua:「打卡次数」不受勾选影响（它描述的是记录本身），
 * 「缺 N 周」按周期已过周数算 —— 只写次数的话，一次没打和每周一跳看不出区别。
 */
function krStatText(krId: string): string {
  const count = cycleCheckins.value.filter(c => c.keyResultId === krId).length;
  const missed = krMissingWeeks(krId);
  return missed === null ? `${count} 次 · 缺卡周数 ${PLACEHOLDER}` : `${count} 次 · 缺 ${missed} 周`;
}

/**
 * 单条勾选切换。
 * 空数组代表「全选」这个默认态，切换时必须先展开成完整列表再取反，
 * 否则从默认态点第一个会得到「只剩这一个是选中」的反直觉结果。
 */
function toggleKr(krId: string): void {
  const all = (krs.value ?? []).map(k => k.id);
  const current = visibleKrIds.value.length ? visibleKrIds.value : all;
  visibleKrIds.value = current.includes(krId) ? current.filter(id => id !== krId) : [...current, krId];
}

function selectAllKrs(): void {
  visibleKrIds.value = [];
}

function selectCheckedKrs(): void {
  visibleKrIds.value = [...new Set(cycleCheckins.value.map(c => c.keyResultId))];
}

/* ---------- 周视图 ---------- */

/** 周视图 7 天：取游标所在月 1 号那一周（周一为起点） */
const weekDays = computed(() => {
  const first = firstOfMonth(monthCursor.value);
  const monday = new Date(first);
  monday.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return toIsoDay(d);
  });
});

const weekdayLabels = ['一', '二', '三', '四', '五', '六', '日'];

/* ---------- 交互 ---------- */

const view = ref<'month' | 'week'>('month');

/** 本仓 ESLint 禁 v-model:value，视图切换用显式 setter */
function setView(value: string | number | boolean): void {
  view.value = value === 'week' ? 'week' : 'month';
}

function shiftMonth(delta: number): void {
  monthCursor.value = new Date(monthCursor.value.getFullYear(), monthCursor.value.getMonth() + delta, 1);
}

function backToToday(): void {
  monthCursor.value = firstOfMonth(new Date());
}

/* ---------- 当日明细抽屉 ---------- */

const drawerDay = ref('');
const drawerRecords = computed(() => (drawerDay.value ? recordsOf(drawerDay.value) : []));

/**
 * 抽屉关闭时清空选中的日期。
 * 抽成具名函数而不是模板内联箭头，因为 NDrawer 的 update:show 回调参数在模板里没有类型上下文。
 */
function handleDrawerShow(show: boolean): void {
  if (!show) drawerDay.value = '';
}

function openDrawer(day: string): void {
  drawerDay.value = day;
}

/** 悬停提示：先给「N 条打卡」的量级，再逐条列 KR 与信心度（点本身读不出这些） */
function dotTitle(day: string): string {
  const records = visibleRecords(day);
  if (!records.length) return isMissed(day) ? `${day} 漏打卡：工作日无打卡记录` : `${day} 无打卡`;
  const detail = records.map(r => `${krTitle(r.keyResultId)} · ${confidenceLabel(r.confidence)}`).join('\n');
  return `${day} 共 ${records.length} 条打卡\n${detail}`;
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">打卡日历</h1>
        <p class="okr-page__desc">{{ monthLabel }} · {{ weekSummary }} · 圆点颜色是当次填报的信心度</p>
      </div>
      <NSpace align="center">
        <NButton size="small" @click="shiftMonth(-1)">‹</NButton>
        <NButton size="small" @click="backToToday">回到本月</NButton>
        <NButton size="small" @click="shiftMonth(1)">›</NButton>
        <NRadioGroup :value="view" size="small" @update:value="setView">
          <NRadioButton value="month">月</NRadioButton>
          <NRadioButton value="week">周</NRadioButton>
        </NRadioGroup>
        <NButton size="small" type="primary" @click="router.push('/okr/checkin')">本周打卡</NButton>
      </NSpace>
    </header>

    <NAlert v-if="!pageCycle" type="warning" :bordered="false">
      未取到当前周期，日历上的圆点仍可看，周数统计（应打卡 / 漏打卡 / 缺卡周数）显示
      {{ PLACEHOLDER }}，等周期接口返回后自动补齐。
    </NAlert>

    <section class="okr-page__stats">
      <StatCard label="打卡天数" :value="String(checkinDays)" hint="当前周期内有打卡记录的日历日" />
      <StatCard label="应打卡周数" :value="numberText(pageWeek)" hint="按周期起始日现算，封顶到总周数" />
      <StatCard
        label="漏打卡周数"
        :value="numberText(missedWeeks)"
        :accent="missedWeeks ? 'var(--okr-warning)' : ''"
        hint="已过周次里一条卡都没打的周"
      />
      <StatCard label="参与 KR" :value="String(involvedKrs)" hint="周期内至少打过一次卡的 KR" />
    </section>

    <div class="okr-page__grid">
      <!--
        20261110-chenweihua：格子先画、圆点后补，不再用骨架挡住整张月历（详见 syncHint 注释）。
        加载/失败态挪到卡片右上角一行小字，位置与「‹ ›」「回到本月」同级，不抢日历本身的视线。
      -->
      <SectionCard v-if="view === 'month'" title="月历" :subtitle="monthLabel">
        <template #extra>
          <span v-if="syncHint" class="okr-page__sync">{{ syncHint }}</span>
        </template>
        <div class="okr-page__weekdays">
          <span v-for="label in weekdayLabels" :key="label">{{ label }}</span>
        </div>
        <div class="okr-page__grid-days">
          <div
            v-for="(cell, index) in calendarCells"
            :key="index"
            class="okr-page__cell"
            :class="{
              'okr-page__cell--blank': cell === null,
              'okr-page__cell--weekend': cell !== null && isWeekend(cell.day),
              'okr-page__cell--today': cell !== null && isToday(cell.day),
              'okr-page__cell--hit': cell !== null && visibleRecords(cell.day).length > 0
            }"
            @click="cell && openDrawer(cell.day)"
          >
            <template v-if="cell">
              <span class="okr-page__cell-date" :class="{ 'okr-page__cell-date--today': isToday(cell.day) }">
                {{ cell.date }}
              </span>
              <div class="okr-page__dots" :title="dotTitle(cell.day)">
                <i
                  v-for="dot in visibleDots(cell.day)"
                  :key="dot.id"
                  class="okr-page__dot"
                  :style="{ background: confidenceColor(dot.confidence) }"
                />
                <span v-if="dotOverflow(cell.day)" class="okr-page__dot-more">+{{ dotOverflow(cell.day) }}</span>
                <i v-else-if="isMissed(cell.day)" class="okr-page__dot-missed" />
              </div>
              <!-- 打卡条数常驻显示：不依赖悬停也能读出「这天打了 3 条」 -->
              <span v-if="visibleRecords(cell.day).length" class="okr-page__cell-count" :title="dotTitle(cell.day)">
                {{ visibleRecords(cell.day).length }} 条
              </span>
            </template>
          </div>
        </div>
      </SectionCard>

      <SectionCard v-else title="周视图" :subtitle="`${monthLabel} 首周各 KR 的打卡条目`">
        <template #extra>
          <span v-if="syncHint" class="okr-page__sync">{{ syncHint }}</span>
        </template>
        <!-- 同月历：周次的排列是本地算出来的，不被打卡接口的快慢卡住 -->
        <div class="okr-page__week-list">
          <div v-for="(day, index) in weekDays" :key="day" class="okr-page__week-col">
            <p class="okr-page__week-head">周{{ weekdayLabels[index] }} · {{ day.slice(5) }}</p>
            <ul class="okr-page__week-items">
              <li v-for="record in visibleRecords(day)" :key="record.id" class="okr-page__week-item">
                <span class="okr-page__week-kr">{{ krTitle(record.keyResultId) }}</span>
                <span class="okr-page__week-value">
                  {{ formatMetricValue(record.currentValue, krUnit(record.keyResultId)) }}
                </span>
                <ConfidenceTag :confidence="record.confidence" size="tiny" :show-hint="false" />
              </li>
              <li v-if="!visibleRecords(day).length" class="okr-page__week-empty">
                {{ isMissed(day) ? '漏打卡' : '无打卡' }}
              </li>
            </ul>
          </div>
        </div>
      </SectionCard>

      <!-- KR 集合的加载态由它自己承担：慢的时候显示骨架，而不是显示一份空列表 -->
      <SectionCard title="参与 KR 与筛选" subtitle="取消勾选可过滤日历圆点与打卡条数" :loading="krLoading">
        <div class="okr-page__legend">
          <ConfidenceTag
            v-for="level in CONFIDENCE_OPTIONS"
            :key="level"
            :confidence="level"
            size="tiny"
            :show-hint="false"
          />
        </div>
        <p class="okr-page__legend-note">
          <i class="okr-page__dot-missed" />
          灰色虚线点 = 周期内的工作日且已过当天却没打卡（漏打卡）
        </p>
        <NDivider />
        <div class="okr-page__filter-head">
          <p class="okr-page__legend-title">KR 集合</p>
          <NSpace :size="6">
            <NButton size="tiny" text @click="selectAllKrs">全选</NButton>
            <NButton size="tiny" text @click="selectCheckedKrs">仅看有打卡的</NButton>
          </NSpace>
        </div>
        <ul class="okr-page__filter-list">
          <li
            v-for="kr in krs ?? []"
            :key="kr.id"
            class="okr-page__filter-item"
            :class="{ 'okr-page__filter-item--off': visibleKrIds.length && !visibleKrIds.includes(kr.id) }"
          >
            <NCheckbox
              :value="kr.id"
              :checked="visibleKrIds.length === 0 || visibleKrIds.includes(kr.id)"
              @update:checked="toggleKr(kr.id)"
            />
            <OkrTitleLink :id="kr.id" :label="kr.title" type="kr" link-class="okr-page__filter-title" />
            <span class="okr-page__filter-count">{{ krStatText(kr.id) }}</span>
          </li>
        </ul>
        <EmptyState v-if="!krs?.length && !krLoading" description="当前周期没有 KR" size="small" />
      </SectionCard>
    </div>

    <NDrawer :show="drawerDay !== ''" :width="420" @update:show="handleDrawerShow">
      <NDrawerContent :title="`${drawerDay} 打卡明细`" closable>
        <ul class="okr-page__drawer-list">
          <li v-for="record in drawerRecords" :key="record.id" class="okr-page__drawer-item">
            <p class="okr-page__drawer-title">{{ krTitle(record.keyResultId) }}</p>
            <p class="okr-page__drawer-meta">
              第 {{ record.cycleWeek }} 周 · 上报值
              {{ formatMetricValue(record.currentValue, krUnit(record.keyResultId)) }} · 填报人
              {{ record.ownerName ?? PLACEHOLDER }}
            </p>
            <p class="okr-page__drawer-meta">
              提交于 {{ formatDateTime(record.createTime) }}
              <em v-if="record.blockerFlag === '1'">· 本次登记了阻塞</em>
            </p>
            <p class="okr-page__drawer-note">{{ record.progressDesc || PLACEHOLDER }}</p>
            <ConfidenceTag :confidence="record.confidence" size="tiny" />
          </li>
        </ul>
        <EmptyState v-if="!drawerRecords.length" description="当天没有打卡记录" size="small" />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<!-- 页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/calendar.css"></style>
