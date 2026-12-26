<script setup lang="ts">
/**
 * 合同洞察报表
 *
 * 依赖：仓储、统一口径、ContractChart、ContractPage
 * 被依赖：合同中心路由
 * 约束：报表口径与工作台、台账同源；金额统一折算为万元展示，副标题写明分母与区间。
 */
import { computed, ref } from 'vue';
import { NEmpty } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { ContractSnapshot, EngineData } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import ContractChart from '../components/ContractChart.vue';
import { CONTRACT_TYPE_META } from '../model/status-machine';
import { formatAmount, isCounted } from '../model/metrics';
import type { ContractType } from '../model/types';

defineOptions({ name: 'ContractHubInsights' });

const data = ref<ContractSnapshot | null>(null);
const engine = ref<EngineData | null>(null);
contractRepository.load().then(snapshot => {
  data.value = snapshot;
});
contractRepository.loadEngineData().then(d => {
  engine.value = d;
});

const kpis = computed(() => engine.value?.kpis);
const kpiCards = computed(() => [
  {
    label: '平均签约周期',
    value: `${kpis.value?.cycleTimeDays ?? 0} 天`,
    bench: '基准 <14 天',
    good: (kpis.value?.cycleTimeDays ?? 0) < 14
  },
  {
    label: '义务按时完成率',
    value: `${kpis.value?.obligationOnTimeRate ?? 0}%`,
    bench: '基准 ≥95%',
    good: (kpis.value?.obligationOnTimeRate ?? 0) >= 95
  },
  {
    label: '条款偏差率',
    value: `${kpis.value?.deviationPercent ?? 0}%`,
    bench: '越低越好',
    good: (kpis.value?.deviationPercent ?? 0) < 30
  },
  {
    label: '续签窗口处置率',
    value: `${kpis.value?.renewalManagedRate ?? 0}%`,
    bench: '越高越好',
    good: (kpis.value?.renewalManagedRate ?? 0) >= 80
  }
]);

const counted = computed(() => data.value?.contracts.filter(isCounted) ?? []);
const totalAmount = computed(() => formatAmount(counted.value.reduce((sum, c) => sum + c.amount, 0)));
const statusData = computed(() => data.value?.statusFacet.map(s => ({ label: s.label, value: s.count })) ?? []);

const typeCount = computed(() => {
  const map = new Map<ContractType, number>();
  counted.value.forEach(c => map.set(c.type, (map.get(c.type) ?? 0) + 1));
  return [...map.entries()]
    .map(([key, value]) => ({ label: CONTRACT_TYPE_META[key], value }))
    .sort((a, b) => b.value - a.value);
});

const typeAmount = computed(() => {
  const map = new Map<ContractType, number>();
  counted.value.forEach(c => map.set(c.type, (map.get(c.type) ?? 0) + c.amount));
  return [...map.entries()]
    .map(([key, value]) => ({ label: CONTRACT_TYPE_META[key], value: Math.round(value / 10000) }))
    .sort((a, b) => b.value - a.value);
});

const orgCount = computed(() => {
  const map = new Map<string, number>();
  counted.value.forEach(c => map.set(c.orgId, (map.get(c.orgId) ?? 0) + 1));
  const names = new Map(data.value?.organizations.map(o => [o.id, o.shortName]) ?? []);
  return [...map.entries()]
    .map(([key, value]) => ({ label: names.get(key) ?? key, value }))
    .sort((a, b) => b.value - a.value);
});

/** 组织下钻：按组织聚合合同数、金额、风险标记数，口径与工作台同源 */
const orgRows = computed(() => {
  const names = new Map(data.value?.organizations.map(o => [o.id, o.name]) ?? []);
  const map = new Map<string, { count: number; amount: number; risk: number }>();
  counted.value.forEach(c => {
    const row = map.get(c.orgId) ?? { count: 0, amount: 0, risk: 0 };
    row.count += 1;
    row.amount += c.amount;
    if (c.marks.includes('risky') || c.marks.includes('overdue')) row.risk += 1;
    map.set(c.orgId, row);
  });
  return [...map.entries()]
    .map(([id, r]) => ({ id, name: names.get(id) ?? id, ...r }))
    .sort((a, b) => b.amount - a.amount);
});

/** 相对方排行：TOP N 合同金额与合作次数 */
const partyRows = computed(() => {
  const map = new Map<string, { count: number; amount: number }>();
  counted.value.forEach(c => {
    const row = map.get(c.partyName) ?? { count: 0, amount: 0 };
    row.count += 1;
    row.amount += c.amount;
    map.set(c.partyName, row);
  });
  return [...map.entries()]
    .map(([name, r]) => ({ name, ...r }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 6);
});

function amountText(amount: number): string {
  const a = formatAmount(amount);
  return `${a.value}${a.unit}`;
}
</script>

<template>
  <ContractPage title="洞察报表" desc="结构、金额与趋势三张视图，全部从同一份合同快照计算">
    <NEmpty v-if="!data" description="正在加载合同数据" />

    <template v-else>
      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">统计口径</h3>
          <span class="ch-panel-extra">口径定义集中维护，工作台与报表不各算一套</span>
        </div>
        <div class="scope-grid">
          <div>
            <span>纳入统计</span>
            <strong class="ch-num">{{ data.stats.total }} 份</strong>
            <em>排除草稿与作废</em>
          </div>
          <div>
            <span>合同总额</span>
            <strong class="ch-num">{{ totalAmount.value }}{{ totalAmount.unit }}</strong>
            <em>按纳入统计合同求和</em>
          </div>
          <div>
            <span>平均金额</span>
            <strong class="ch-num">{{ formatAmount(data.stats.avgAmount).value }} 元</strong>
            <em>总额 / 纳入统计份数</em>
          </div>
          <div>
            <span>趋势区间</span>
            <strong>近 12 个月</strong>
            <em>按签订日期归月</em>
          </div>
        </div>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">专业 KPI</h3>
          <span class="ch-panel-extra">对标行业基准 · 每项可下钻到来源合同</span>
        </div>
        <div class="kpi-grid">
          <div v-for="card in kpiCards" :key="card.label" class="kpi-card">
            <span class="kpi-label">{{ card.label }}</span>
            <strong class="kpi-value ch-num">{{ card.value }}</strong>
            <span class="kpi-bench" :class="card.good ? 'kpi-good' : 'kpi-warn'">{{ card.bench }}</span>
          </div>
        </div>
        <div v-if="engine" class="kpi-leakage">
          <span>价值流失（逾期合同金额）</span>
          <strong class="ch-num">
            {{ formatAmount(engine.kpis.overdueAmount).value }} {{ formatAmount(engine.kpis.overdueAmount).unit }}
          </strong>
          <span class="kpi-leakage-note">可下钻到逾期合同</span>
        </div>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">签约金额趋势</h3>
          <span class="ch-panel-extra">单位：万元 · 按签订日期归月</span>
        </div>
        <ContractChart type="line" :data="data.trend" :height="260" unit=" 万" />
      </div>

      <div class="insight-pair">
        <div class="ch-panel">
          <div class="ch-panel-head">
            <h3 class="ch-panel-title">状态分布</h3>
            <span class="ch-panel-extra">含全部状态</span>
          </div>
          <ContractChart type="donut" :data="statusData" :height="220" unit="份" />
        </div>
        <div class="ch-panel">
          <div class="ch-panel-head">
            <h3 class="ch-panel-title">合同类型分布</h3>
            <span class="ch-panel-extra">仅纳入统计合同</span>
          </div>
          <ContractChart type="bars" :data="typeCount" :height="220" unit=" 份" />
        </div>
      </div>

      <div class="insight-pair">
        <div class="ch-panel">
          <div class="ch-panel-head">
            <h3 class="ch-panel-title">签约金额结构</h3>
            <span class="ch-panel-extra">单位：万元 · 仅纳入统计合同</span>
          </div>
          <ContractChart type="bars" :data="typeAmount" :height="220" unit=" 万" />
        </div>
        <div class="ch-panel">
          <div class="ch-panel-head">
            <h3 class="ch-panel-title">组织分布</h3>
            <span class="ch-panel-extra">按签约主体归属组织</span>
          </div>
          <ContractChart type="bars" :data="orgCount" :height="220" unit=" 份" />
        </div>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">组织下钻</h3>
          <span class="ch-panel-extra">金额、份数与风险同口径 · 可按金额排序</span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>组织</th>
              <th>合同数</th>
              <th>合同金额</th>
              <th>风险/逾期</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in orgRows" :key="row.id">
              <td>{{ row.name }}</td>
              <td class="ch-num">{{ row.count }}</td>
              <td class="ch-num">{{ amountText(row.amount) }}</td>
              <td class="ch-num">{{ row.risk }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">相对方 TOP 6</h3>
          <span class="ch-panel-extra">按合同金额排序 · 合作次数可核对</span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>相对方</th>
              <th>合作次数</th>
              <th>合同金额</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in partyRows" :key="row.name">
              <td>{{ row.name }}</td>
              <td class="ch-num">{{ row.count }}</td>
              <td class="ch-num">{{ amountText(row.amount) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </ContractPage>
</template>

<style scoped>
.scope-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.scope-grid > div {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.scope-grid span,
.scope-grid em {
  color: var(--ch-muted);
  font-size: 11px;
  font-style: normal;
}
.scope-grid strong {
  color: var(--ch-text);
  font-size: 18px;
  font-weight: 600;
}
.insight-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.data-table th,
.data-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
  white-space: nowrap;
}
.data-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.data-table td {
  color: var(--ch-text-2);
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
}
.kpi-label {
  color: var(--ch-muted);
  font-size: 12px;
}
.kpi-value {
  color: var(--ch-text);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
}
.kpi-bench {
  font-size: 11px;
}
.kpi-good {
  color: var(--ch-success);
}
.kpi-warn {
  color: var(--ch-warning);
}
.kpi-leakage {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--ch-border-soft);
  color: var(--ch-muted);
  font-size: 12px;
}
.kpi-leakage strong {
  color: var(--ch-error);
  font-size: 18px;
}
.kpi-leakage-note {
  margin-left: auto;
  color: var(--ch-faint);
  font-size: 11px;
}
@media (max-width: 1100px) {
  .scope-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 820px) {
  .insight-pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
