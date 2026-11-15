<script setup lang="ts">
// 20261115-mavis：采购数据驾驶舱（规模 / 趋势 / 品类 / 效率 / 阶段 / 风险 / 指标字典）。
// 依赖：demo/procurement-metrics.ts（cockpitSnapshot/stageFunnel）、components/Pv*.vue、
//       PqEfficiencyPanel.vue、PqRiskPanel.vue、PqMetricDictionary.vue。
// 被依赖：采购门户内部作业台「采购驾驶舱」路由。
// 约束：① 所有指标值由指标层现算，页面不自算口径、不硬编码目标值；
//       ② 图表统一走 PvChart，分类色取自 chartColors，不引入新图表库；
//       ③ 指标字典抽屉只读，不在页面改口径。
import { computed, ref } from 'vue';
import PvChart from '../../components/PvChart.vue';
import PvPage from '../../components/PvPage.vue';
import PvStatCard from '../../components/PvStatCard.vue';
import type { PvStatItem } from '../../demo/theme';
import { cockpitSnapshot, stageFunnel } from '../../demo/procurement-metrics';
import PqEfficiencyPanel from './PqEfficiencyPanel.vue';
import PqMetricDictionary from './PqMetricDictionary.vue';
import PqRiskPanel from './PqRiskPanel.vue';

defineOptions({ name: 'PqCockpit' });

const dictShow = ref(false);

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
  <PvPage title="采购数据驾驶舱" desc="规模、趋势、品类、效率、阶段与风险的一次性快照，指标口径见指标字典。">
    <template #actions>
      <NButton size="small" @click="dictShow = true">指标字典</NButton>
    </template>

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

    <PqMetricDictionary :show="dictShow" @update:show="(v: boolean) => (dictShow = v)" />
  </PvPage>
</template>

<style scoped>
.chart-row {
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 12px;
  align-items: start;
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
