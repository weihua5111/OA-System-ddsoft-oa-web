<script setup lang="ts">
/* eslint-disable prettier/prettier */
// 定修周期时间轴 + 到期倒计时 + 四列闭环看板，按到期日与启用状态归集。
// 依赖：AsChart、chart-theme、f1-types。被依赖：制造效能页点检定修页签。
// 约束：契约没有上次执行日与完成状态字段，窗口起点回推、完成列保留空态，不编造业务事实。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { useAuth } from '@/hooks/business/auth';
import type { PmPlan } from '../demo/f1-types';
import { ASSET_F1_PERMS } from '../perms';
import AsChart from './AsChart.vue';
import { CHART_GRID, baseTooltip, categoryAxis, useChartColors, valueAxis } from './chart-theme';

interface PmCompletedItem {
  id: string;
  planName: string;
  assetName: string;
  executedAt: string;
  executor: string;
}
const props = withDefaults(defineProps<{ plans: PmPlan[]; completed?: PmCompletedItem[] }>(), { completed: () => [] });
const emit = defineEmits<{ (e: 'execute', row: PmPlan): void }>();
// 20261220-chenweihua：执行属写操作，按权限隐藏按钮；父页入口仍保留守卫。
const { hasAuth } = useAuth();
const canExecute = computed(() => hasAuth(ASSET_F1_PERMS.mfgPmExecute.code));
const colors = useChartColors();
const DAY = 86400000;
const PAST = 30;
const FUTURE = 90;
const today = new Date().toISOString().slice(0, 10);

interface TimelineRow {
  id: string; name: string; asset: string; left: number; width: number; cycle: number;
  dueText: string; late: boolean; running: boolean; stopped: boolean;
}
function barLabel(r: TimelineRow): string {
  if (r.width < 8) return r.dueText.slice(5);
  if (r.width < 14) return `${r.dueText.slice(5)} 到期`;
  return `${r.dueText} 到期 · ${r.cycle} 天周期`;
}
function clamp(value: number): number {
  return Math.min(100, Math.max(0, value));
}
function daysTo(date: string): number {
  return date ? Math.ceil((new Date(date).getTime() - new Date(today).getTime()) / DAY) : 0;
}

const rows = computed<TimelineRow[]>(() => {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const from = base - PAST * DAY;
  const span = (PAST + FUTURE) * DAY;
  return props.plans.map(p => {
    const due = new Date(p.nextDueDate).getTime();
    const end = Number.isFinite(due) ? due : base;
    const start = end - Math.max(1, p.cycleDays || 1) * DAY;
    return {
      id: p.id, name: p.planName || p.planNo, asset: p.assetName || p.assetId,
      left: clamp(((start - from) / span) * 100), width: Math.max(2, clamp(((end - start) / span) * 100)),
      cycle: p.cycleDays, dueText: p.nextDueDate || '未设置',
      late: end < base, running: end >= base && end <= base + 7 * DAY, stopped: p.status === '停用'
    };
  });
});

const dueOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const sorted = [...props.plans].sort((a, b) => (a.nextDueDate || '').localeCompare(b.nextDueDate || ''));
  return {
    grid: { ...CHART_GRID, right: 46 }, tooltip: { trigger: 'axis', ...baseTooltip(c) },
    xAxis: valueAxis(c, '剩余天数'), yAxis: { ...categoryAxis(c, sorted.map(p => p.planName)), inverse: true },
    series: [{
      type: 'bar', barWidth: 14,
      data: sorted.map(p => {
        const days = daysTo(p.nextDueDate);
        return { value: days, itemStyle: { color: days < 0 || p.status === '停用' ? c.error : c.primary } };
      })
    }]
  };
});

const board = computed(() => {
  const soon = new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10);
  const result = { 待执行: [] as PmPlan[], 执行中: [] as PmPlan[], 已完成: [] as PmPlan[], 异常: [] as PmPlan[] };
  props.plans.forEach(p => {
    if (p.status === '停用' || (p.nextDueDate && p.nextDueDate < today)) result.异常.push(p);
    else if (p.nextDueDate && p.nextDueDate <= soon) result.执行中.push(p);
    else result.待执行.push(p);
  });
  return result;
});
</script>

<template>
  <!-- eslint-disable prettier/prettier -->
  <div class="pm-view">
    <div class="timeline">
      <div class="axis">
        <span class="axis-title">计划 / 设备</span>
        <div class="axis-track"><span class="axis-side">-30 天</span><span class="axis-mark m-today">今天</span><span class="axis-mark m-soon">+30 天</span><span class="axis-side axis-side-end">+90 天</span></div>
      </div>
      <div v-for="r in rows" :key="r.id" class="row">
        <div class="row-label"><strong :title="r.name">{{ r.name }}</strong><small :title="r.asset">{{ r.asset }}</small></div>
        <div class="row-track">
          <span class="today-line" />
          <div class="bar" :class="{ 'is-alert': r.late || r.stopped, 'is-running': r.running && !r.late && !r.stopped }" :style="{ left: `${r.left}%`, width: `${r.width}%` }">
            <span class="bar-text" :title="`${r.dueText} 到期 · ${r.cycle} 天周期`">{{ barLabel(r) }}</span>
          </div>
        </div>
      </div>
      <NEmpty v-if="!rows.length" description="暂无定修计划" size="small" />
    </div>
    <div class="bottom">
      <div class="chart-box"><h4>到期倒计时</h4><AsChart :option="dueOption" :height="260" /><p>负值为逾期，按到期先后排序。</p></div>
      <div class="board">
        <div v-for="(list, name) in board" v-show="name !== '已完成'" :key="name" class="board-col">
          <div class="board-head">{{ name }} <b>{{ list.length }}</b></div>
          <div v-for="p in list" :key="p.id" class="board-card">
            <strong :title="p.planName">{{ p.planName }}</strong>
            <small>{{ p.assetName }} · {{ p.nextDueDate }}</small>
            <NButton v-if="canExecute" size="tiny" @click="emit('execute', p)">执行</NButton>
          </div>
          <div v-if="!list.length" class="board-empty">暂无</div>
        </div>
        <div class="board-col">
          <div class="board-head">已完成 <b>{{ completed.length }}</b></div>
          <div v-for="c in completed.slice(0, 4)" :key="c.id" class="board-card">
            <strong :title="c.planName">{{ c.planName }}</strong>
            <small class="board-card-sub" :title="c.assetName">{{ c.assetName }} · {{ c.executedAt.slice(5, 10) }} · {{ c.executor }}</small>
          </div>
          <div v-if="completed.length > 4" class="board-more">另有 {{ completed.length - 4 }} 条见执行记录</div>
          <div v-if="!completed.length" class="board-empty">暂无</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* eslint-disable prettier/prettier */
.timeline { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.axis, .row { display: grid; grid-template-columns: 180px minmax(0, 1fr); gap: 12px; align-items: center; }
.axis-title { font-size: 12px; color: var(--text-3); }
.axis-track { position: relative; height: 18px; border-bottom: 1px solid var(--line-color); }
.axis-side { position: absolute; bottom: 2px; left: 0; font-size: 11px; color: var(--text-3); }
.axis-side-end { right: 0; left: auto; }
.axis-mark { position: absolute; bottom: 2px; font-size: 11px; color: var(--text-3); transform: translateX(-50%); }
.m-today { left: 25%; }
.m-soon { left: 50%; }
.row-label { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.row-label strong, .row-label small { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.row-label strong { font-size: 13px; font-weight: 500; color: var(--text-1); }
.row-label small { font-size: 11px; color: var(--text-3); }
.row-track { position: relative; height: 26px; background: var(--hover-bg-color); border-radius: 4px; }
.today-line { position: absolute; top: -3px; bottom: -3px; left: 25%; width: 1px; background: var(--text-3); }
.bar { position: absolute; top: 3px; height: 20px; overflow: hidden; background: rgb(var(--primary-color)); border-radius: 4px; }
.bar.is-running { background: rgb(var(--info-color)); }
.bar.is-alert { background: rgb(var(--error-color)); }
.bar-text { display: block; padding: 0 6px; overflow: hidden; font-size: 11px; line-height: 20px; color: var(--surface-bg-color); white-space: nowrap; text-overflow: ellipsis; }
.bottom { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); gap: 16px; margin-top: 16px; }
.chart-box { min-width: 0; padding: 8px 12px; border: 1px solid var(--line-color); border-radius: 6px; }
.chart-box h4 { margin: 0 0 4px; font-size: 13px; font-weight: 600; color: var(--text-2); }
.chart-box p { margin: 0; font-size: 11px; color: var(--text-3); }
.board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.board-col { min-width: 0; padding: 8px; background: var(--hover-bg-color); border-radius: 6px; }
.board-head { margin-bottom: 8px; font-size: 12px; color: var(--text-2); }
.board-head b { color: var(--text-1); }
.board-card { display: flex; flex-direction: column; gap: 4px; margin-bottom: 8px; padding: 8px; background: var(--surface-bg-color); border: 1px solid var(--line-color); border-radius: 6px; }
.board-card strong, .board-card small { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.board-card strong { font-size: 12px; font-weight: 500; color: var(--text-1); }
.board-card small { font-size: 11px; color: var(--text-3); }
.board-card .board-card-sub { line-height: 1.35; white-space: normal; }
.board-empty { padding: 12px 0; font-size: 11px; text-align: center; color: var(--text-3); }
.board-more { padding: 2px 0; font-size: 11px; color: var(--text-3); }
@media (max-width: 1100px) { .axis, .row { grid-template-columns: 120px minmax(0, 1fr); } .bottom { grid-template-columns: minmax(0, 1fr); } }
</style>
