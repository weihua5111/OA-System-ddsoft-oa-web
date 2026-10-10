<script setup lang="ts">
/**
 * OKR 打卡日历（O8）
 *
 * 20261010-chenweihua:
 * - 日历格与周视图全部手写 CSS Grid，不引任何日历库（同约束：图表不引第三方）；
 * - 圆点色取「该 KR 当周填报的信心度」而非风险状态 —— 打卡日历回答的是
 *   「我当时怎么填的」，不是「系统现在怎么看」，两者语义不能混（架构设计 §4）；
 * - 月份基准用真实 today 计算，不用 mock 里写死的日期，保证「回到本周」永远有效；
 * - 两条数据源都走 useOkrPage（用薄封装对齐签名），这样切周期时不会漏刷新。
 */
import { computed, ref } from 'vue';
import { fetchCheckinCalendar, fetchKeyResults } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { CONFIDENCE_COLOR, CONFIDENCE_LABEL } from '@/types/api/okr';
import { formatDateTime } from '@/views/okr/utils/format';
import type { Confidence, OkrCheckin, OkrKeyResult } from '@/types/api/okr';

const store = useOkrStore();

/** 签名适配：fetchCheckinCalendar 收 cycleId 字符串，useOkrPage 传 query 对象 */
const { data: checkins, loading } = useOkrPage(query => fetchCheckinCalendar(query.cycleId ?? store.cycleId));
const { data: krs, loading: krLoading } = useOkrPage(fetchKeyResults);

/** 视图切换：月 / 周 */
const view = ref<'month' | 'week'>('month');

/** 月份基准（该月 1 号），只算一次并随「‹ ›」切换 */
const today = new Date();
const monthCursor = ref(new Date(today.getFullYear(), today.getMonth(), 1));

const monthLabel = computed(() => `${monthCursor.value.getFullYear()} 年 ${monthCursor.value.getMonth() + 1} 月`);

/** 本月天数与「补齐到整周」需要的尾部空格数（周一为一周起点） */
const daysInMonth = computed(() =>
  new Date(monthCursor.value.getFullYear(), monthCursor.value.getMonth() + 1, 0).getDate()
);
const leadingBlanks = computed(
  () => (new Date(monthCursor.value.getFullYear(), monthCursor.value.getMonth(), 1).getDay() + 6) % 7
);

/** 「YYYY-MM-DD」→ 当日打卡记录 */
function recordsOf(day: string): OkrCheckin[] {
  return (checkins.value ?? []).filter(c => c.createTime.slice(0, 10) === day);
}

function isToday(day: string): boolean {
  return day === today.toISOString().slice(0, 10);
}

function isWeekend(day: string): boolean {
  const weekday = new Date(`${day}T00:00:00`).getDay();
  return weekday === 0 || weekday === 6;
}

function isFuture(day: string): boolean {
  return day > today.toISOString().slice(0, 10);
}

const calendarCells = computed(() => {
  const cells: ({ day: string; date: number } | null)[] = [];
  for (let i = 0; i < leadingBlanks.value; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth.value; d += 1) {
    const mm = String(monthCursor.value.getMonth() + 1).padStart(2, '0');
    cells.push({ day: `${monthCursor.value.getFullYear()}-${mm}-${String(d).padStart(2, '0')}`, date: d });
  }
  return cells;
});

/** 勾选要显示的 KR（默认全选），用于过滤日历圆点 */
const visibleKrIds = ref<string[]>([]);
const effectiveKrIds = computed(() =>
  visibleKrIds.value.length ? visibleKrIds.value : (krs.value ?? []).map(k => k.id)
);

function dotColor(confidence: string): string {
  return CONFIDENCE_COLOR[confidence as Confidence] ?? 'var(--okr-text-tertiary)';
}

/** 当日最多显示 5 个点，超出折叠为「+N」 */
const MAX_DOTS = 5;

function visibleDots(day: string): OkrCheckin[] {
  return recordsOf(day)
    .filter(c => effectiveKrIds.value.includes(c.keyResultId))
    .slice(0, MAX_DOTS);
}

function dotOverflow(day: string): number {
  const all = recordsOf(day).filter(c => effectiveKrIds.value.includes(c.keyResultId));
  return Math.max(all.length - MAX_DOTS, 0);
}

/** 工作日无记录 → 漏打卡（灰色虚线点） */
function isMissed(day: string): boolean {
  return !isWeekend(day) && !isFuture(day) && recordsOf(day).length === 0;
}

/* ---------- 汇总统计 ---------- */

const checkinDays = computed(() => new Set((checkins.value ?? []).map(c => c.createTime.slice(0, 10))).size);

/** 应打卡周数 = 周期已过周数（有打卡记录的周去重后与 currentWeek 取小） */
const expectedWeeks = computed(() => {
  const weeks = new Set((checkins.value ?? []).map(c => c.week));
  return Math.max(weeks.size, 1);
});

const missedWeeks = computed(() => {
  const weeks = new Set((checkins.value ?? []).map(c => c.week));
  const current = Math.max(...Array.from(weeks), 0);
  return Math.max(current - weeks.size, 0);
});

const involvedKrs = computed(() => new Set((checkins.value ?? []).map(c => c.keyResultId)).size);

/* ---------- 周视图 ---------- */

/** 周视图的 7 天：取本月 1 号所在周的周一 */
const weekDays = computed(() => {
  const first = calendarCells.value.find(cell => cell !== null);
  const start = first ? new Date(`${first.day}T00:00:00`) : new Date();
  const monday = new Date(start);
  monday.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
});

const weekdayLabels = ['一', '二', '三', '四', '五', '六', '日'];

/* ---------- 交互 ---------- */

function shiftMonth(delta: number): void {
  monthCursor.value = new Date(monthCursor.value.getFullYear(), monthCursor.value.getMonth() + delta, 1);
}

function backToToday(): void {
  monthCursor.value = new Date(today.getFullYear(), today.getMonth(), 1);
}

/** 抽屉选中的日期 */
const drawerDay = ref('');
const drawerRecords = computed(() => (drawerDay.value ? recordsOf(drawerDay.value) : []));

/**
 * 抽屉开合：关闭时清空选中的日期。
 * 20261010-chenweihua:抽成具名函数而不是模板内联箭头，
 * 因为 NDrawer 的 update:show 回调参数在模板里没有类型上下文，TS 会报隐式 any。
 */
function handleDrawerShow(show: boolean): void {
  if (!show) drawerDay.value = '';
}

function openDrawer(day: string): void {
  drawerDay.value = day;
}

function krTitle(krId: string): string {
  return (krs.value ?? []).find((k: OkrKeyResult) => k.id === krId)?.title ?? krId;
}

function recordsOfWeek(day: string): OkrCheckin[] {
  return recordsOf(day).filter(c => effectiveKrIds.value.includes(c.keyResultId));
}

/** 某 KR 的历史打卡次数（不受当前筛选影响，否则数字会随勾选跳变） */
function checkinCountOf(krId: string): number {
  return (checkins.value ?? []).filter(c => c.keyResultId === krId).length;
}

/**
 * 单条勾选切换。
 * 20261010-chenweihua:空数组代表「全选」这个默认态，切换时必须先展开成完整列表再取反，
 * 否则从默认态点第一个会得到「只剩这一个是选中」的反直觉结果。
 */
function toggleKr(krId: string): void {
  const all = (krs.value ?? []).map(k => k.id);
  const current = visibleKrIds.value.length ? visibleKrIds.value : all;
  visibleKrIds.value = current.includes(krId) ? current.filter(id => id !== krId) : [...current, krId];
}

/**
 * 日期格子的悬停提示：先给「N 条打卡」这个量级，再逐条列KR 与信心度。
 * 20261010-chenweihua:信心度用中文标签而不是原始枚举 code（MEDIUM），
 * 原生 title 里显示枚举值只有开发看得懂。
 */
function dotTitle(day: string): string {
  const records = recordsOfWeek(day);
  if (!records.length) return isMissed(day) ? '漏打卡：工作日无打卡记录' : '当天无打卡';
  const detail = records
    .map(r => `${krTitle(r.keyResultId)} · ${CONFIDENCE_LABEL[r.confidence] ?? r.confidence}`)
    .join('\n');
  return `${day} 共 ${records.length} 条打卡\n${detail}`;
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">打卡日历</h1>
        <p class="okr-page__desc">{{ monthLabel }} · 打卡点颜色为当日填报的信心度</p>
      </div>
      <NSpace align="center">
        <NButton size="small" @click="shiftMonth(-1)">‹</NButton>
        <NButton size="small" @click="backToToday">回到本月</NButton>
        <NButton size="small" @click="shiftMonth(1)">›</NButton>
        <NRadioGroup v-model:value="view" size="small">
          <NRadioButton value="month">月</NRadioButton>
          <NRadioButton value="week">周</NRadioButton>
        </NRadioGroup>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="打卡天数" :value="String(checkinDays)" hint="当前周期内有打卡记录的日期数" />
      <StatCard label="应打卡周数" :value="String(expectedWeeks)" />
      <StatCard label="漏打卡周数" :value="String(missedWeeks)" accent="var(--okr-warning)" />
      <StatCard label="参与 KR" :value="String(involvedKrs)" />
    </section>

    <div class="okr-page__grid">
      <SectionCard v-if="view === 'month'" title="月历" :subtitle="monthLabel" :loading="loading || krLoading">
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
              'okr-page__cell--hit': cell !== null && recordsOfWeek(cell.day).length > 0
            }"
            @click="cell && openDrawer(cell.day)"
          >
            <template v-if="cell">
              <span class="okr-page__cell-date" :class="{ 'okr-page__cell-date--today': isToday(cell.day) }">
                {{ cell.date }}
              </span>
              <!--
                20261010-chenweihua:悬停提示带上「当天 N 条打卡」——
                圆点本身只有 8px，5 个点挤在一起没法判断是 1 条还是 5 条，
                数量是这个日历最该被一眼读到但又最容易读不出来的信息。
              -->
              <div class="okr-page__dots" :title="dotTitle(cell.day)">
                <i
                  v-for="dot in visibleDots(cell.day)"
                  :key="dot.id"
                  class="okr-page__dot"
                  :style="{ background: dotColor(dot.confidence) }"
                />
                <span v-if="dotOverflow(cell.day)" class="okr-page__dot-more">+{{ dotOverflow(cell.day) }}</span>
                <i v-else-if="isMissed(cell.day)" class="okr-page__dot-missed" />
              </div>
              <!-- 打卡条数常驻显示：不依赖悬停也能读出「这天打了 3 条」 -->
              <span v-if="recordsOfWeek(cell.day).length" class="okr-page__cell-count" :title="dotTitle(cell.day)">
                {{ recordsOfWeek(cell.day).length }} 条
              </span>
            </template>
          </div>
        </div>
      </SectionCard>

      <SectionCard v-else title="周视图" subtitle="本周各 KR 的打卡条目" :loading="loading">
        <div class="okr-page__week-list">
          <div v-for="(day, index) in weekDays" :key="day" class="okr-page__week-col">
            <p class="okr-page__week-head">周{{ weekdayLabels[index] }} · {{ day.slice(5) }}</p>
            <ul class="okr-page__week-items">
              <li v-for="record in recordsOfWeek(day)" :key="record.id" class="okr-page__week-item">
                <span class="okr-page__week-kr">{{ krTitle(record.keyResultId) }}</span>
                <span class="okr-page__week-value">{{ record.currentValue }}</span>
                <ConfidenceTag :confidence="record.confidence" size="tiny" :show-hint="false" />
              </li>
              <li v-if="!recordsOfWeek(day).length" class="okr-page__week-empty">无打卡</li>
            </ul>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="参与 KR 与筛选" subtitle="取消勾选可过滤日历圆点与打卡条数">
        <div class="okr-page__legend">
          <ConfidenceTag
            v-for="level in ['HIGH', 'MEDIUM', 'LOW', 'AT_RISK'] as Confidence[]"
            :key="level"
            :confidence="level"
            size="tiny"
            :show-hint="false"
          />
        </div>
        <p class="okr-page__legend-note">
          <i class="okr-page__dot-missed" />
          灰色虚线点 = 工作日无打卡记录（漏打卡）
        </p>
        <NDivider />
        <div class="okr-page__filter-head">
          <p class="okr-page__legend-title">KR 集合</p>
          <NSpace :size="6">
            <NButton size="tiny" text @click="visibleKrIds = []">全选</NButton>
            <NButton size="tiny" text @click="visibleKrIds = (krs ?? []).map((k: OkrKeyResult) => k.id)">
              仅看有打卡的
            </NButton>
          </NSpace>
        </div>
        <!-- 20261010-chenweihua:每条 KR 一个带边框的小卡，长标题不再挤成一行看不清归属 -->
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
            <span class="okr-page__filter-count">{{ checkinCountOf(kr.id) }} 次</span>
          </li>
        </ul>
        <NEmpty v-if="!krs?.length && !krLoading" description="当前周期没有 KR" size="small" />
      </SectionCard>
    </div>

    <NDrawer :show="drawerDay !== ''" :width="420" @update:show="handleDrawerShow">
      <NDrawerContent :title="`${drawerDay} 打卡明细`" closable>
        <ul class="okr-page__drawer-list">
          <li v-for="record in drawerRecords" :key="record.id" class="okr-page__drawer-item">
            <p class="okr-page__drawer-title">{{ krTitle(record.keyResultId) }}</p>
            <p class="okr-page__drawer-meta">
              上报值 {{ record.currentValue }} · {{ formatDateTime(record.createTime) }} · 填报人
              {{ record.reporterName }}
            </p>
            <p v-if="record.progressNote" class="okr-page__drawer-note">{{ record.progressNote }}</p>
            <ConfidenceTag :confidence="record.confidence" size="tiny" :show-hint="false" />
          </li>
          <NEmpty v-if="!drawerRecords.length" description="当天没有打卡记录" size="small" />
        </ul>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<!-- 20261010-chenweihua:页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/calendar.css"></style>
