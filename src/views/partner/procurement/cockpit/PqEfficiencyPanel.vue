<script setup lang="ts">
// 20261115-mavis：采购效率指标面板（招标覆盖率 / 节约率 / 投标参与率 / 废标率 / 评标周期 / 公示时长 + 目标值对比）。
// 依赖：demo/procurement-metrics.ts（efficiencyMetrics/processMetrics/METRIC_TARGETS）。
// 被依赖：procurement/cockpit/index.vue。
// 约束：指标值与目标值一律取自指标层，页面不自算口径；未设目标值的指标显式标注「未设目标值」，
//       不用臆造阈值；状态语义只分达标 / 未达标 / 超区间三类。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { METRIC_TARGETS, efficiencyMetrics, processMetrics } from '../../demo/procurement-metrics';

type RowState = 'success' | 'warning' | 'info';

interface MetricRow {
  key: string;
  label: string;
  valueText: string;
  targetText: string;
  state: RowState;
  stateText: string;
}

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

/** 节约率落在目标区间 / 高于上沿 / 低于下沿 */
function savingJudgement(rate: number): { state: RowState; text: string } {
  if (rate >= METRIC_TARGETS.savingRateHigh) {
    return { state: 'info', text: '超目标区间上沿' };
  }
  if (rate >= METRIC_TARGETS.savingRateLow) {
    return { state: 'success', text: '在目标区间' };
  }
  return { state: 'warning', text: '低于目标下限' };
}

const rows = computed<MetricRow[]>(() => {
  const efficiency = efficiencyMetrics();
  const process = processMetrics();
  const list: MetricRow[] = [];

  list.push({
    key: 'tender_coverage',
    label: '招标覆盖率',
    valueText: percent(efficiency.tenderCoverage),
    targetText: `≥ ${percent(METRIC_TARGETS.tenderCoverageHigh)}`,
    state: efficiency.tenderCoverage >= METRIC_TARGETS.tenderCoverageHigh ? 'success' : 'warning',
    stateText: efficiency.tenderCoverage >= METRIC_TARGETS.tenderCoverageHigh ? '达标' : '未达标'
  });

  const saving = savingJudgement(efficiency.savingRate);
  list.push({
    key: 'saving_rate',
    label: '节约率',
    valueText: percent(efficiency.savingRate),
    targetText: `${percent(METRIC_TARGETS.savingRateLow)} ~ ${percent(METRIC_TARGETS.savingRateHigh)}`,
    state: saving.state,
    stateText: saving.text
  });

  list.push({
    key: 'bid_participation',
    label: '投标参与率',
    valueText: percent(process.bidParticipation),
    targetText: '未设目标值',
    state: 'info',
    stateText: '监控中'
  });

  list.push({
    key: 'discard_rate',
    label: '废标率',
    valueText: percent(process.discardRate),
    targetText: '未设目标值',
    state: 'info',
    stateText: '监控中'
  });

  list.push({
    key: 'eval_duration',
    label: '平均评标周期',
    valueText: `${process.avgEvalDays} 日`,
    targetText: '未设目标值',
    state: 'info',
    stateText: '监控中'
  });

  list.push({
    key: 'publicity_days',
    label: '平均公示时长',
    valueText: `${process.avgPublicityDays} 日`,
    targetText: `≥ ${METRIC_TARGETS.publicityMinDays} 日`,
    state: process.avgPublicityDays >= METRIC_TARGETS.publicityMinDays ? 'success' : 'warning',
    stateText: process.avgPublicityDays >= METRIC_TARGETS.publicityMinDays ? '达标' : '低于法定下限'
  });

  return list;
});
</script>

<template>
  <section class="eff-panel">
    <h3 class="panel-title">效率与竞争指标</h3>
    <div class="list">
      <div v-for="row in rows" :key="row.key" class="list-row">
        <div class="row-main">
          <span class="row-label">{{ row.label }}</span>
          <span class="row-target">目标值 {{ row.targetText }}</span>
        </div>
        <div class="row-right">
          <span class="row-value">{{ row.valueText }}</span>
          <NTag size="small" :bordered="false" :type="row.state">{{ row.stateText }}</NTag>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.eff-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.list {
  display: flex;
  flex-direction: column;
}
.list-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  transition: background-color 0.15s ease;
}
.list-row:hover {
  background: var(--pv-fill);
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.row-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.row-target {
  font-size: 12px;
  color: var(--pv-faint);
}
.row-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.row-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
</style>
