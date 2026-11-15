<script setup lang="ts">
// 20261115-mavis：对外公开数据看板（脱敏版：只展示计数与比例，不披露预算、限价与成交金额）。
// 依赖：demo/procurement-metrics.ts（cockpitSnapshot / stageFunnel）、components/PvChart.vue。
// 被依赖：路由 /procurement/dashboard。
// 约束：指标一律取指标层现算值；金额类字段（onlineAmount/dealAmount/amount/top5）一律不渲染。
import { computed } from 'vue';
import PvChart from '../../components/PvChart.vue';
import { cockpitSnapshot, stageFunnel } from '../../demo/procurement-metrics';
import PqSiteShell from '../components/PqSiteShell.vue';

defineOptions({ name: 'PqSiteDashboard' });

const snapshot = computed(() => cockpitSnapshot());

interface Kpi {
  key: string;
  label: string;
  value: number;
  note: string;
}

const kpis = computed<Kpi[]>(() => {
  const o = snapshot.value.overview;
  return [
    { key: 'online', label: '上线项目', value: o.onlineCount, note: '已发布公告的项目数' },
    { key: 'deal', label: '成交项目', value: o.dealCount, note: '已完成定标的项目数' },
    { key: 'supplier', label: '参与供应商', value: o.supplierCount, note: '有报名记录的供应商数' },
    { key: 'expert', label: '评标专家', value: o.expertCount, note: '在库可用专家数' }
  ];
});

const trendData = computed(() => snapshot.value.trend.map(t => ({ label: t.month, value: t.count })));
const categoryData = computed(() => snapshot.value.categories.map(c => ({ label: c.name, value: c.count })));
const funnelData = computed(() => stageFunnel());

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

interface RateRow {
  key: string;
  label: string;
  value: string;
  note: string;
}

const rates = computed<RateRow[]>(() => {
  const s = snapshot.value;
  return [
    { key: 'coverage', label: '招标覆盖率', value: percent(s.efficiency.tenderCoverage), note: '招标方式项目占比' },
    { key: 'saving', label: '资金节约率', value: percent(s.efficiency.savingRate), note: '相对控制价的节约比例' },
    {
      key: 'participation',
      label: '投标参与率',
      value: percent(s.process.bidParticipation),
      note: '报名后实际投标的比例'
    },
    { key: 'conversion', label: '注册通过率', value: percent(s.identity.conversion), note: '注册申请审核通过的比例' }
  ];
});
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>采购数据看板</h1>
        <p>公开口径：只展示项目计数、参与规模与比例指标，不披露预算、限价与成交金额</p>
      </header>

      <NGrid cols="2 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
        <NGi v-for="k in kpis" :key="k.key">
          <div class="kpi">
            <div class="kpi-label">{{ k.label }}</div>
            <div class="kpi-value">{{ k.value }}</div>
            <div class="kpi-note">{{ k.note }}</div>
          </div>
        </NGi>
      </NGrid>

      <div class="chart-row">
        <section class="panel">
          <h2 class="p-head">成交趋势（按定标月份）</h2>
          <PvChart type="line" :data="trendData" :height="220" unit="笔" />
        </section>
        <section class="panel">
          <h2 class="p-head">品类分布</h2>
          <PvChart type="donut" :data="categoryData" :height="150" unit="个" />
        </section>
      </div>

      <div class="chart-row">
        <section class="panel">
          <h2 class="p-head">阶段漏斗</h2>
          <PvChart type="funnel" :data="funnelData" :height="180" unit="个" />
        </section>
        <section class="panel">
          <h2 class="p-head">比例指标</h2>
          <div class="rate-list">
            <div v-for="r in rates" :key="r.key" class="rate">
              <div class="rate-main">
                <span class="rate-label">{{ r.label }}</span>
                <span class="rate-note">{{ r.note }}</span>
              </div>
              <span class="rate-value">{{ r.value }}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 6px;
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-faint);
}
.chart-row {
  display: grid;
  grid-template-columns: 1.6fr 1fr;
  gap: 12px;
  align-items: start;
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
.rate-list {
  display: flex;
  flex-direction: column;
}
.rate {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rate:last-child {
  border-bottom: 0;
}
.rate-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.rate-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.rate-note {
  font-size: 11px;
  color: var(--pv-faint);
}
.rate-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 1100px) {
  .chart-row {
    grid-template-columns: 1fr;
  }
}
</style>
