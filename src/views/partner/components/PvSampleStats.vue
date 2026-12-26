<script setup lang="ts">
// 20261115-chenweihua：样品合格率统计面板（X1：合格率关联伙伴档案与准入终审）。
// 依赖：demo/sample（partnerSampleStats / samplePartnerRank 口径单一来源）；被依赖：samples.vue。
// 约束：比率数据层返回 0–1，本面板负责 ×100 展示；无已出结论记录显示 — 而非 0%。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns, NProgress, NTag } from 'naive-ui';
import {
  type PartnerSampleStats,
  SAMPLE_RATE_GOOD,
  SAMPLE_RATE_WARN,
  partnerName,
  samplePartnerRank,
  sampleStatusLabel,
  sampleStatusTagType
} from '../demo/sample';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

defineOptions({ name: 'PvSampleStats' });

interface RankRow {
  partnerId: string;
  stats: PartnerSampleStats;
}
const rows = computed<RankRow[]>(() => samplePartnerRank());
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function rateText(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}
function rateStatus(rate: number | null): 'default' | 'success' | 'warning' | 'error' {
  if (rate === null) return 'default';
  if (rate >= SAMPLE_RATE_GOOD) return 'success';
  if (rate >= SAMPLE_RATE_WARN) return 'warning';
  return 'error';
}

const columns: DataTableColumns<RankRow> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 150,
    render: r => h('div', [h('div', partnerName(r.partnerId)), h('div', { class: 't-sub' }, r.partnerId)])
  },
  { title: '送检总数', key: 'total', width: 90, render: r => r.stats.total },
  { title: '已出结论', key: 'concluded', width: 90, render: r => r.stats.concluded },
  {
    title: '合格 / 不合格',
    key: 'pf',
    width: 120,
    render: r => h('span', { class: 'num' }, `${r.stats.passed} / ${r.stats.failed}`)
  },
  {
    title: '合格率',
    key: 'passRate',
    width: 180,
    render: r =>
      h('div', { class: 'rate-cell' }, [
        h(NProgress, {
          type: 'line',
          percentage: r.stats.passRate === null ? 0 : Math.round(r.stats.passRate * 100),
          status: rateStatus(r.stats.passRate),
          height: 8,
          class: 'rate-bar'
        }),
        h('span', { class: 'num rate-text' }, rateText(r.stats.passRate))
      ])
  },
  {
    title: '平均评分',
    key: 'avgScore',
    width: 90,
    render: r => (r.stats.avgScore === null ? '—' : r.stats.avgScore.toFixed(1))
  },
  {
    title: '最新一轮',
    key: 'latest',
    minWidth: 170,
    render: r => {
      const s = r.stats.latest;
      if (!s) return '—';
      return h('div', [
        h(
          NTag,
          { size: 'small', type: sampleStatusTagType[s.status], bordered: false },
          () => `${sampleStatusLabel[s.status]} · 第${s.round}轮`
        ),
        h('div', { class: 't-sub' }, `${s.name} · ${s.submittedAt}`)
      ]);
    }
  }
];
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">伙伴样品合格率</h3>
      <PvHelpTip>
        合格率 = 合格 / (合格 +
        不合格)，只统计已出结论记录；按合格率升序排列（风险在前）。准入终审与绩效取数引用同一口径。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="rows"
      :row-key="(r: RankRow) => r.partnerId"
      :pagination="pagination"
      :scroll-x="900"
      size="small"
    />
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 12px;
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.p-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.rate-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.rate-bar {
  flex: 1;
}
.rate-text {
  width: 40px;
  text-align: right;
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.num {
  font-variant-numeric: tabular-nums;
}
</style>
