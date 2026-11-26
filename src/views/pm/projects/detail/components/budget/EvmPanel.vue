<script setup lang="ts">
// 20261127-chenweihua：EVM 面板——BAC/PV/EV/AC 四 KPI + SPI/CPI 仪表 + EAC 预测（口径可切换）；
// 挣值图占 2/3、行动栏 1/3（规范 §8.2）；副指标全部可核对（SV/CV/承诺成本），不写无来源环比。
import { computed } from 'vue';
import EvmChart from './EvmChart.vue';
import { fmtMoney } from './budgetShared';
import type { EvmSummaryExt } from './budgetShared';

const props = defineProps<{ summary: EvmSummaryExt; eacMode: string; projectId?: string }>();
const emit = defineEmits<{ (e: 'update:eacMode', v: string): void }>();

const bac = computed(() => Number(props.summary.bac ?? 0));
const eac = computed(() =>
  props.summary.eac === null || props.summary.eac === undefined ? null : Number(props.summary.eac)
);
const spi = computed(() =>
  props.summary.spi === null || props.summary.spi === undefined ? null : Number(props.summary.spi)
);
const cpi = computed(() =>
  props.summary.cpi === null || props.summary.cpi === undefined ? null : Number(props.summary.cpi)
);

/** EAC 超 BAC 10% 即超支阈值（FR-11.3） */
const eacOver = computed(() => eac.value !== null && bac.value > 0 && eac.value > bac.value * 1.1);

/** 仪表填充按 1.0 为满格（SPI/CPI 通常 0–1.x），中心显示真实值 */
function gaugePct(v: number | null): number {
  if (v === null) return 0;
  return Math.max(0, Math.min(100, Math.round(v * 100)));
}

function gaugeStatus(v: number | null): 'success' | 'warning' | 'default' {
  if (v === null) return 'default';
  return v >= 1 ? 'success' : 'warning';
}

function gaugeText(v: number | null): string {
  return v === null ? '—' : v.toFixed(2);
}

function onModeChange(v: string) {
  emit('update:eacMode', v);
}
</script>

<template>
  <div class="evm-panel">
    <div class="kpi-row">
      <div class="pv-panel kpi-card">
        <span class="kpi-label">BAC 完工预算</span>
        <span class="kpi-value">{{ fmtMoney(summary.bac) }}</span>
        <span class="kpi-sub">承诺成本（已签未付）{{ fmtMoney(summary.committed) }}</span>
      </div>
      <div class="pv-panel kpi-card">
        <span class="kpi-label">PV 计划价值</span>
        <span class="kpi-value">{{ fmtMoney(summary.pv) }}</span>
        <span class="kpi-sub">截至今日基线排期应完成工作的预算摊布</span>
      </div>
      <div class="pv-panel kpi-card">
        <span class="kpi-label">EV 挣值</span>
        <span class="kpi-value">{{ fmtMoney(summary.ev) }}</span>
        <span class="kpi-sub">进度偏差 SV {{ fmtMoney(summary.sv) }}</span>
      </div>
      <div class="pv-panel kpi-card">
        <span class="kpi-label">AC 实际成本</span>
        <span class="kpi-value">{{ fmtMoney(summary.ac) }}</span>
        <span class="kpi-sub">成本偏差 CV {{ fmtMoney(summary.cv) }}</span>
      </div>
    </div>

    <div class="evm-grid">
      <div class="pv-panel evm-chart-block">
        <div class="block-head">
          <h3 class="block-title">挣值对比</h3>
          <span class="block-extra">当前快照 · 历史序列接口未提供</span>
        </div>
        <EvmChart :pv="summary.pv" :ev="summary.ev" :ac="summary.ac" :project-id="props.projectId" />
      </div>

      <div class="pv-panel evm-side">
        <h3 class="block-title">绩效与预测</h3>
        <div class="gauges">
          <div class="gauge-item">
            <NProgress
              type="dashboard"
              :percentage="gaugePct(spi)"
              :status="gaugeStatus(spi)"
              :stroke-width="8"
              gap-position="bottom"
              class="gauge"
            >
              <span class="gauge-value">{{ gaugeText(spi) }}</span>
            </NProgress>
            <span class="gauge-label">SPI 进度绩效</span>
          </div>
          <div class="gauge-item">
            <NProgress
              type="dashboard"
              :percentage="gaugePct(cpi)"
              :status="gaugeStatus(cpi)"
              :stroke-width="8"
              gap-position="bottom"
              class="gauge"
            >
              <span class="gauge-value">{{ gaugeText(cpi) }}</span>
            </NProgress>
            <span class="gauge-label">CPI 成本绩效</span>
          </div>
        </div>

        <div class="eac-block">
          <div class="eac-head">
            <span class="eac-label">EAC 完工估算</span>
            <NTag v-if="eacOver" size="small" type="error" :bordered="false">超预算 10%</NTag>
          </div>
          <span class="eac-value">{{ eac === null ? '—' : fmtMoney(eac) }}</span>
          <NRadioGroup :value="eacMode" size="small" class="eac-mode" @update:value="onModeChange">
            <NRadioButton value="typical">典型 BAC/CPI</NRadioButton>
            <NRadioButton value="atypical">非典型 AC+(BAC−EV)</NRadioButton>
          </NRadioGroup>
          <p class="eac-hint">典型：偏差延续当前绩效；非典型：剩余工作按预算执行。</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.evm-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* 20261127-chenweihua：兜底面板外观——.pv-panel 实际作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.evm-panel .pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  min-width: 0;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
}
.kpi-label {
  font-size: 12px;
  color: var(--text-2);
}
.kpi-value {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-1);
}
.kpi-sub {
  font-size: 12px;
  color: var(--text-3);
}
.evm-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 12px;
}
.evm-chart-block,
.evm-side {
  padding: 14px 16px;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.block-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.block-head .block-title {
  margin-bottom: 0;
}
.block-extra {
  font-size: 12px;
  color: var(--text-3);
}
.gauges {
  display: flex;
  justify-content: space-around;
  gap: 12px;
  padding: 4px 0 12px;
  border-bottom: 1px solid var(--line-color);
}
.gauge-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.gauge {
  width: 96px;
}
.gauge-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}
.gauge-label {
  font-size: 12px;
  color: var(--text-2);
}
.eac-block {
  padding-top: 12px;
}
.eac-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.eac-label {
  font-size: 12px;
  color: var(--text-2);
}
.eac-value {
  display: block;
  margin: 4px 0 10px;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}
.eac-mode {
  display: flex;
  flex-wrap: wrap;
}
.eac-hint {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--text-3);
}
@media (max-width: 1000px) {
  .evm-grid {
    grid-template-columns: 1fr;
  }
}
</style>
