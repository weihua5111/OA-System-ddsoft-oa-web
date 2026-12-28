<script setup lang="ts">
// 20261227：投资后评价 L1 —— 投后里程碑时间线 / 甘特（计划 vs 实际，滞后高亮，可点击查看）。
import { computed, ref } from 'vue';
import { NModal, NTag } from 'naive-ui';
import { type InvMilestone, type MilestoneState, milestoneStatus } from '../inv-bench-data';

const props = defineProps<{ items: InvMilestone[] }>();

const DAY = 86400000;
function parseDay(s: string): number {
  return new Date(`${s}T00:00:00`).getTime();
}
function fmtDate(s: string | null): string {
  return s || '—';
}

const domain = computed(() => {
  if (!props.items.length) return { min: 0, max: 1, span: 1, ticks: [] as Array<{ pos: number; label: string }> };
  const dates = props.items
    .flatMap(m => [m.planDate, m.actualDate].filter((v): v is string => v !== null))
    .map(parseDay);
  const now = Date.now();
  const min = Math.min(...dates) - 45 * DAY;
  const max = Math.max(...dates, now) + 60 * DAY;
  const span = max - min;
  const ticks = Array.from({ length: 7 }, (_, i) => {
    const t = min + (span * i) / 6;
    const d = new Date(t);
    return { pos: ((t - min) / span) * 100, label: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` };
  });
  return { min, max, span, ticks };
});

function pos(date: string): number {
  return ((parseDay(date) - domain.value.min) / domain.value.span) * 100;
}

const stateType: Record<MilestoneState, 'success' | 'warning' | 'error' | 'default'> = {
  DONE_ON_TIME: 'success',
  DONE_LATE: 'warning',
  OVERDUE: 'error',
  PENDING: 'default'
};

const rows = computed(() => props.items.map(m => ({ m, st: milestoneStatus(m) })));

const selected = ref<InvMilestone | null>(null);
const show = ref(false);
function open(m: InvMilestone): void {
  selected.value = m;
  show.value = true;
}
const selectedStatus = computed(() => (selected.value ? milestoneStatus(selected.value) : null));
</script>

<template>
  <section id="ib-milestone" class="ib-card">
    <div class="ib-card-hd">
      <div>
        <h3 class="ib-card-title">③ 投后里程碑时间线 / 甘特</h3>
        <div class="ib-card-sub">
          菱形为计划时点，圆点为实际完成；红色虚线连接计划与实际滞后区间，逾期未完成以红色菱形高亮。点击任意行查看证据与责任人。
        </div>
      </div>
      <div class="ib-card-actions">
        <span class="ib-tag ib-tag-info">◆ 计划</span>
        <span class="ib-tag ib-tag-success">● 按期</span>
        <span class="ib-tag ib-tag-warning">● 滞后</span>
        <span class="ib-tag ib-tag-error">◆ 逾期</span>
      </div>
    </div>

    <div v-if="rows.length" class="ib-table-scroll">
      <div class="ib-gantt ib-minw-760">
        <div class="ib-gantt-head">
          <span>里程碑</span>
          <div class="ib-gantt-track ib-cursor-default">
            <span v-for="t in domain.ticks" :key="t.label" class="ib-gantt-tick" :style="{ left: `${t.pos}%` }">
              {{ t.label }}
            </span>
          </div>
          <span class="ib-ta-right">状态</span>
        </div>

        <div v-for="row in rows" :key="row.m.id" class="ib-gantt-row" @click="open(row.m)">
          <div class="ib-gantt-name" :title="row.m.name">{{ row.m.name }}</div>
          <div class="ib-gantt-track">
            <div
              v-if="row.m.actualDate"
              class="ib-gantt-lag"
              :style="{
                left: `${pos(row.m.planDate)}%`,
                width: `${Math.max(0, pos(row.m.actualDate) - pos(row.m.planDate))}%`
              }"
            />
            <div
              class="ib-gantt-plan"
              :class="{ 'ib-bar-actual ib-v-error': row.st.state === 'OVERDUE' }"
              :style="{
                left: `${pos(row.m.planDate)}%`,
                background: row.st.state === 'OVERDUE' ? 'var(--pv-error, #d03050)' : undefined
              }"
            />
            <div
              v-if="row.m.actualDate"
              class="ib-gantt-actual"
              :style="{
                left: `${pos(row.m.actualDate)}%`,
                background:
                  row.st.state === 'DONE_ON_TIME' ? 'var(--pv-success, #18a058)' : 'var(--pv-warning, #f0a020)'
              }"
            />
          </div>
          <div class="ib-gantt-meta">
            <NTag size="tiny" :bordered="false" :type="stateType[row.st.state]">{{ row.st.label }}</NTag>
            <div class="ib-muted ib-mt-2">{{ row.m.planDate }} → {{ fmtDate(row.m.actualDate) }}</div>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="ib-empty">当前筛选范围内暂无里程碑数据</div>

    <NModal v-model:show="show" preset="card" title="里程碑详情" class="ib-modal-w-560">
      <div v-if="selected" class="ib-modal-detail">
        <div class="ib-kv">
          <label>里程碑</label>
          <span class="ib-strong">{{ selected.name }}（{{ selected.phase }}）</span>
          <label>计划日期</label>
          <span>{{ selected.planDate }}</span>
          <label>实际日期</label>
          <span>{{ fmtDate(selected.actualDate) }}</span>
          <label>状态</label>
          <span>
            <NTag size="small" :bordered="false" :type="selectedStatus ? stateType[selectedStatus.state] : 'default'">
              {{ selectedStatus?.label }}
            </NTag>
          </span>
          <label>责任人</label>
          <span>{{ selected.owner }}</span>
          <label>说明</label>
          <span>{{ selected.note }}</span>
        </div>
      </div>
    </NModal>
  </section>
</template>
