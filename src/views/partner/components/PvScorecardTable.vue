<script setup lang="ts">
// 20261114-chenweihua：绩效记分卡列表表（五维得分与权重、加权总分、等级、环比趋势、分层建议）。
// 依赖：demo/performance（视图模型与字典，只读）、demo/store（伙伴主档简称）。被依赖：scorecard.vue。
// 约束：表内不重算任何口径，全部取自数据层 scorecardView 的派生结果；页面通过 select 事件切换右侧详情。
import { type ComponentPublicInstance, computed, h } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import type { ScorecardView, TrendDirection } from '../demo/performance';
import { dimensionLabel, partnerNameOf, scorecardStatusLabel as statusLabel, trendLabel } from '../demo/performance';
import { useFitPageSize } from './useFitPageSize';

const props = defineProps<{ rows: ScorecardView[]; selectedId?: string }>();
const emit = defineEmits<{ (e: 'select', id: string): void }>();
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => props.rows.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};
/** 环比方向箭头 */
const TREND_ARROW: Record<TrendDirection, string> = { up: '↑', flat: '→', down: '↓' };

const columns = computed<DataTableColumns<ScorecardView>>(() => [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 120,
    fixed: 'left',
    render: r => h('span', { class: 'sc-partner' }, partnerNameOf(r.card.partnerId))
  },
  { title: '周期', key: 'period', width: 90, render: r => r.card.period },
  ...(['quality', 'delivery', 'cost', 'service', 'compliance'] as const).map(d => ({
    title: `${dimensionLabel[d]}(权重)`,
    key: d,
    width: 104,
    render: (r: ScorecardView) =>
      h('div', { class: 'sc-dim' }, [
        h('span', { class: 'sc-dim-score' }, String(r.card.scores[d] ?? 0)),
        h('span', { class: 'sc-dim-weight' }, `${((r.card.weights[d] ?? 0) * 100).toFixed(0)}%`)
      ])
  })),
  {
    title: '加权总分',
    key: 'total',
    width: 118,
    sorter: (a, b) => a.total - b.total,
    render: r =>
      h('div', { class: 'sc-total' }, [
        h('span', { class: 'sc-total-num' }, r.scored ? r.total.toFixed(1) : '—'),
        r.weightIssue ? h('span', { class: 'sc-total-warn', title: r.weightIssue }, '权重异常') : null
      ])
  },
  {
    title: '等级',
    key: 'grade',
    width: 96,
    render: r =>
      r.scored ? h('span', { class: ['sc-grade', `grade-${r.grade}`] }, r.grade) : h('span', { class: 'sc-faint' }, '—')
  },
  {
    title: '环比',
    key: 'trend',
    width: 104,
    render: r =>
      r.scored
        ? h('span', { class: ['sc-trend', `trend-${r.trend.direction}`] }, [
            h('span', { class: 'sc-trend-arrow' }, TREND_ARROW[r.trend.direction]),
            h('span', {}, `${trendLabel[r.trend.direction]} ${r.trend.delta > 0 ? '+' : ''}${r.trend.delta}`)
          ])
        : h('span', { class: 'sc-faint' }, '未评分')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: r => h('span', { class: ['sc-status', `status-${r.card.status}`] }, statusLabel[r.card.status])
  },
  {
    title: '分层建议',
    key: 'suggestion',
    minWidth: 220,
    render: r =>
      h('span', { class: ['sc-suggestion', `sug-${r.suggestion.type}`], title: r.suggestion.text }, r.suggestion.text)
  }
]);

/** 行点击：选中该记分卡，右侧展示雷达与评估流程 */
function rowProps(row: ScorecardView): { onClick: () => void; class: string } {
  return {
    onClick: () => emit('select', row.card.id),
    class: row.card.id === props.selectedId ? 'is-selected' : ''
  };
}
</script>

<template>
  <NDataTable
    :ref="setTable"
    :columns="columns"
    :data="rows"
    :row-key="(r: ScorecardView) => r.card.id"
    :row-props="rowProps"
    :bordered="false"
    size="small"
    :pagination="pagination"
    :scroll-x="1500"
  />
</template>

<style scoped>
:deep(.sc-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.sc-dim) {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}
:deep(.sc-dim-score) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
:deep(.sc-dim-weight) {
  font-size: 11px;
  color: var(--pv-faint);
}
:deep(.sc-total) {
  display: flex;
  gap: 6px;
  align-items: center;
}
:deep(.sc-total-num) {
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
:deep(.sc-total-warn) {
  padding: 0 5px;
  font-size: 11px;
  color: var(--pv-error);
  border: 1px solid color-mix(in srgb, var(--pv-error) 40%, transparent);
  border-radius: 4px;
}
:deep(.sc-grade) {
  display: inline-flex;
  padding: 1px 8px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid;
  border-radius: 4px;
}
:deep(.grade-A) {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 40%, transparent);
  background: color-mix(in srgb, var(--pv-success) 12%, transparent);
}
:deep(.grade-B) {
  color: var(--pv-primary);
  border-color: color-mix(in srgb, var(--pv-primary) 40%, transparent);
  background: var(--pv-primary-soft);
}
:deep(.grade-C) {
  color: var(--pv-text-2);
  border-color: var(--pv-border);
  background: var(--pv-fill);
}
:deep(.grade-D) {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 40%, transparent);
  background: color-mix(in srgb, var(--pv-warning) 12%, transparent);
}
:deep(.grade-E) {
  color: var(--pv-error);
  border-color: color-mix(in srgb, var(--pv-error) 40%, transparent);
  background: color-mix(in srgb, var(--pv-error) 12%, transparent);
}
:deep(.sc-trend) {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
:deep(.sc-trend-arrow) {
  font-weight: 700;
}
:deep(.trend-up) {
  color: var(--pv-success);
}
:deep(.trend-down) {
  color: var(--pv-error);
}
:deep(.trend-flat) {
  color: var(--pv-faint);
}
:deep(.sc-faint) {
  font-size: 12px;
  color: var(--pv-faint);
}
:deep(.sc-status) {
  display: inline-flex;
  padding: 1px 7px;
  font-size: 12px;
  border: 1px solid;
  border-radius: 4px;
}
:deep(.status-scoring) {
  color: var(--pv-text-2);
  border-color: var(--pv-border);
  background: var(--pv-fill);
}
:deep(.status-reviewing) {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 40%, transparent);
  background: color-mix(in srgb, var(--pv-warning) 12%, transparent);
}
:deep(.status-published) {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 40%, transparent);
  background: color-mix(in srgb, var(--pv-success) 12%, transparent);
}
:deep(.sc-suggestion) {
  font-size: 12px;
  line-height: 1.5;
}
:deep(.sug-relax) {
  color: var(--pv-success);
}
:deep(.sug-tighten) {
  color: var(--pv-error);
}
:deep(.sug-keep) {
  color: var(--pv-muted);
}
:deep(.is-selected td) {
  background: var(--pv-primary-soft);
}
</style>
