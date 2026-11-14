<script setup lang="ts">
// 20261114-chenweihua：联合营销效果回收视图（线索数 / 转化率 / 单线索成本）。
// 依赖：demo/incentive(idb.campaigns)、PvChart。被依赖：marketing.vue。
// 约束：只展示已有活动的效果指标，不在页面里另算「效果」口径；预算已花完但线索为 0 的活动要能被看见。
//       单线索成本取已用金额而非预算，与同页使用率（已用 ÷ 预算）同源，避免同页两个「钱」口径打架。
import { computed } from 'vue';
import { idb } from '../demo/incentive';
import PvChart from './PvChart.vue';

interface EffectRow {
  id: string;
  name: string;
  leads: number;
  conversion: number;
  /** 单线索成本（万元/条）：已用金额 ÷ 线索数，无线索时为 null */
  costPerLead: number | null;
  usedAmount: number;
  budget: number;
}

const rows = computed<EffectRow[]>(() =>
  idb.campaigns.map(c => ({
    id: c.id,
    name: c.name,
    leads: c.leads,
    conversion: c.conversion,
    // 与同页使用率同一套「钱」口径（已用金额），否则成本被系统性高估
    costPerLead: c.leads > 0 ? c.usedAmount / c.leads : null,
    usedAmount: c.usedAmount,
    budget: c.budget
  }))
);

const leadData = computed(() => rows.value.map(r => ({ label: r.name, value: r.leads })));

const maxCost = computed(() => Math.max(1, ...rows.value.map(r => r.costPerLead ?? 0)));
const maxLeads = computed(() => Math.max(1, ...rows.value.map(r => r.leads)));
</script>

<template>
  <div class="effect">
    <div class="p-head">效果回收</div>
    <p class="rule-note">
      <strong>活动要能回收效果，否则只是花钱。</strong>
      线索数与转化率决定活动是否值得续办；单线索成本高于同类活动时，应调整投放或终止活动。
    </p>
    <div class="chart-row">
      <PvChart type="bars" :data="leadData" unit=" 条" :height="180" />
    </div>
    <div class="effect-list">
      <div v-for="r in rows" :key="r.id" class="effect-item">
        <div class="ei-head">
          <span class="ei-name">{{ r.name }}</span>
          <span class="ei-num">{{ r.leads }} 条线索 · 转化率 {{ (r.conversion * 100).toFixed(1) }}%</span>
        </div>
        <div class="meter">
          <span class="meter-label">线索</span>
          <span class="meter-track">
            <span class="meter-fill" :style="{ width: `${Math.min(100, (r.leads / maxLeads) * 100)}%` }" />
          </span>
        </div>
        <div class="meter">
          <span class="meter-label">转化</span>
          <span class="meter-track">
            <span class="meter-fill is-conversion" :style="{ width: `${Math.min(100, r.conversion * 500)}%` }" />
          </span>
        </div>
        <div class="meter">
          <span class="meter-label">单线索成本</span>
          <span class="meter-track">
            <span
              class="meter-fill is-cost"
              :style="{ width: `${r.costPerLead === null ? 0 : Math.min(100, (r.costPerLead / maxCost) * 100)}%` }"
            />
          </span>
          <span class="meter-val">
            {{ r.costPerLead === null ? '—' : `${r.costPerLead.toFixed(3)} 万/条` }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.effect {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.p-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.rule-note {
  margin: 0;
  padding: 8px 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
  background: var(--pv-primary-softer);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.rule-note strong {
  color: var(--pv-primary);
}
.chart-row {
  padding: 10px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.effect-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
}
.effect-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.ei-head {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}
.ei-name {
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ei-num {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.meter {
  display: flex;
  gap: 8px;
  align-items: center;
}
.meter-label {
  flex: 0 0 64px;
  font-size: 11px;
  color: var(--pv-faint);
}
.meter-track {
  display: block;
  flex: 1 1 auto;
  height: 6px;
  overflow: hidden;
  background: var(--pv-fill);
  border-radius: 4px;
}
.meter-fill {
  display: block;
  height: 100%;
  background: var(--pv-primary);
  border-radius: 4px;
}
.meter-fill.is-conversion {
  background: var(--pv-success);
}
.meter-fill.is-cost {
  background: var(--pv-warning);
}
.meter-val {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
</style>
