<script setup lang="ts">
// 20261115-mavis：采购数据驾驶舱（规模 / 趋势 / 品类 / 效率 / 阶段 / 风险 / 指标字典）。
// 20261226-chenweihua：原独立页面改为「采购总览」合并页里的驾驶舱视图内容（页头/分段器/指标字典按钮由
//   procurement/dashboard/index.vue 承载）；原 /partner/procurement/cockpit 路由重定向到 dashboard?tab=cockpit。
// 依赖：demo/procurement-metrics.ts（cockpitSnapshot/stageFunnel）、components/Pv*.vue、
//       PqEfficiencyPanel.vue、PqRiskPanel.vue。
// 被依赖：procurement/dashboard/index.vue。
// 约束：① 所有指标值由指标层现算，页面不自算口径、不硬编码目标值；
//       ② 图表统一走 PvChart，分类色取自 chartColors，不引入新图表库。
import { computed } from 'vue';
import PvChart from '../../components/PvChart.vue';
import PvStatCard from '../../components/PvStatCard.vue';
import type { PvStatItem } from '../../demo/theme';
import { cockpitSnapshot, stageFunnel } from '../../demo/procurement-metrics';
import PqEfficiencyPanel from './PqEfficiencyPanel.vue';
import PqRiskPanel from './PqRiskPanel.vue';

defineOptions({ name: 'PqCockpitView' });

const snapshot = computed(() => cockpitSnapshot());

/** 金额单位：数据层 budget / awardAmount 均以万元计，万元再除以 10000 得亿元 */
function yi(value: number): string {
  return `${(value / 10000).toFixed(2)}亿元`;
}

const kpis = computed<PvStatItem[]>(() => [
  {
    label: '上线项目数',
    value: snapshot.value.overview.onlineCount,
    icon: 'mdi:file-document-outline',
    tone: 'primary'
  },
  {
    label: '上线项目金额',
    value: yi(snapshot.value.overview.onlineAmount),
    icon: 'mdi:currency-cny',
    tone: 'info'
  },
  { label: '成交项目数', value: snapshot.value.overview.dealCount, icon: 'mdi:check-circle-outline', tone: 'success' },
  {
    label: '成交金额',
    value: yi(snapshot.value.overview.dealAmount),
    icon: 'mdi:bank-outline',
    tone: 'default'
  }
]);

/** 成交趋势：按定标月份聚合的成交笔数 */
const trendData = computed(() => snapshot.value.trend.map(t => ({ label: t.month, value: t.count })));

/** 品类分布：五类项目的成交笔数 */
const categoryData = computed(() => snapshot.value.categories.map(c => ({ label: c.name, value: c.count })));

const funnelData = computed(() => stageFunnel());
</script>

<template>
  <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
    <NGi v-for="k in kpis" :key="k.label">
      <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
    </NGi>
  </NGrid>

  <div class="chart-row">
    <section class="panel">
      <h3 class="p-head">成交趋势（按定标月份）</h3>
      <PvChart type="line" :data="trendData" :height="220" unit="笔" />
    </section>
    <section class="panel">
      <h3 class="p-head">品类分布</h3>
      <PvChart type="donut" :data="categoryData" :height="150" unit="个" />
    </section>
  </div>

  <div class="chart-row three">
    <PqEfficiencyPanel />
    <section class="panel">
      <h3 class="p-head">阶段漏斗</h3>
      <PvChart type="funnel" :data="funnelData" :height="180" unit="个" />
    </section>
    <PqRiskPanel />
  </div>
</template>

<style scoped>
/*
  20261226-chenweihua：同一行内各面板等高——去掉 align-items: start，
  grid 默认 stretch 让每个 section 撑满行高（与原 div 等高），行内高度一致。
*/
.chart-row {
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 12px;
}
.chart-row.three {
  grid-template-columns: 1fr 1fr 1fr;
}
.panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.p-head {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text-2);
}
@media (max-width: 1100px) {
  .chart-row,
  .chart-row.three {
    grid-template-columns: 1fr;
  }
}
</style>
