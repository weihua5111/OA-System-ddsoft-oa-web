<script setup lang="ts">
// 20261113-chenweihua：分析驾驶舱演示页（决策 D4 临时演示层）。
// 依赖：demo/business、demo/store、PvChart、partner-shell。被依赖：路由 /partner/cockpit。
// 约束：继承主项目主题（--pv-* 令牌）；指标由演示数据实时计算；后端落地后移除。
import { computed } from 'vue';
import { bdb } from './demo/business';
import { db } from './demo/store';
import PvChart from './components/PvChart.vue';
import type { PvStatItem } from './demo/theme';
import PvStatCard from './components/PvStatCard.vue';
import PartnerFrame from './partner-shell.vue';

const wan = (n: number) => `${(n / 10000).toFixed(1)}万`;
const procTotal = computed(() => bdb.purchaseOrders.reduce((s, p) => s + p.amount, 0));
const topSuppliers = computed(() =>
  [...bdb.performance]
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map(p => ({ label: p.supplier, value: p.total }))
);
const onTime = computed(() =>
  Math.round(
    (bdb.deliveries.filter(d => d.status === 'accepted' || d.status === 'received').length / bdb.deliveries.length) *
      100
  )
);
const passRate = computed(() =>
  Math.round(bdb.qualityChecks.reduce((s, q) => s + q.passRate, 0) / bdb.qualityChecks.length)
);
const termsDist = computed(() => {
  const m: Record<string, number> = {};
  bdb.payments.forEach(p => {
    m[p.terms] = (m[p.terms] ?? 0) + 1;
  });
  return Object.entries(m).map(([label, value]) => ({ label, value }));
});
const dealerRank = computed(() =>
  [...bdb.targets].sort((a, b) => b.achieved - a.achieved).map(t => ({ label: t.dealer, value: t.achieved }))
);
const regionDist = computed(() => {
  const m: Record<string, number> = {};
  bdb.authorizations.forEach(a => {
    m[a.region] = (m[a.region] ?? 0) + 1;
  });
  return Object.entries(m).map(([label, value]) => ({ label, value }));
});
const rebateSpend = computed(() => bdb.rebateSettlements.reduce((s, r) => s + r.amount, 0));
const avgHealth = computed(() =>
  Math.round(bdb.stockReports.reduce((s, r) => s + r.health, 0) / bdb.stockReports.length)
);
const dealCount = bdb.dealRegs.length;
const wonCount = bdb.dealRegs.filter(d => d.status === 'won').length;
const convRate = computed(() => Math.round((wonCount / dealCount) * 100));
const commissionSpend = computed(() => bdb.commissions.reduce((s, c) => s + (c.amount * c.rate) / 100, 0));
const certDist = computed(() => {
  const m: Record<string, number> = {};
  bdb.certifications.forEach(c => {
    m[c.level] = (m[c.level] ?? 0) + 1;
  });
  return Object.entries(m).map(([label, value]) => ({ label, value }));
});
const qualAlert = computed(
  () => db.qualifications.filter(q => q.status === 'expiring' || q.status === 'expired').length
);
const blackActive = computed(() => db.blacklist.filter(b => b.status === 'active').length);
const crossRegion = computed(() => bdb.violations.filter(v => v.type === '跨区窜货').length);
const overdueAp = computed(() => bdb.payments.filter(p => p.status !== 'paid' && p.dueDate < '2026-11-13').length);

/*
  20261113-chenweihua：三块驾驶舱的指标与风险全景统一改用 PvStatCard（图标块 + 数值 + 标签）。
  原先四宫格是一整块面板内的竖分隔线，与列表页的卡片风格不一致；tone 传语义名，
  色值由 PvStatCard 的 --sc 派生，页面里不再手写 var(--pv-warning) 这类内联颜色。
  数组统一标注 PvStatItem[]，让 tone 保持字面量类型而不是被推宽成 string。
*/
const srmKpis = computed<PvStatItem[]>(() => [
  { label: '采购总额', value: wan(procTotal.value), icon: 'mdi:currency-cny', tone: 'primary' },
  { label: '准时交付率', value: `${onTime.value}%`, icon: 'mdi:truck-fast-outline', tone: 'success' },
  { label: '来料合格率', value: `${passRate.value}%`, icon: 'mdi:check-circle-outline', tone: 'info' },
  { label: '订单数', value: bdb.purchaseOrders.length, icon: 'mdi:file-document-outline', tone: 'default' }
]);
const drmKpis = computed<PvStatItem[]>(() => [
  { label: '返利支出', value: wan(rebateSpend.value * 10000), icon: 'mdi:cash', tone: 'primary' },
  { label: '库存健康度', value: avgHealth.value, icon: 'mdi:warehouse', tone: 'success' },
  { label: '报单数', value: bdb.sellOrders.length, icon: 'mdi:file-document-edit-outline', tone: 'info' },
  { label: '授权数', value: bdb.authorizations.length, icon: 'mdi:shield-check-outline', tone: 'default' }
]);
const prmKpis = computed<PvStatItem[]>(() => [
  { label: '报备商机', value: dealCount, icon: 'mdi:lightbulb-on-outline', tone: 'primary' },
  { label: '转化率', value: `${convRate.value}%`, icon: 'mdi:chart-line', tone: 'success' },
  { label: '佣金支出', value: `${commissionSpend.value.toFixed(1)}万`, icon: 'mdi:bank-outline', tone: 'info' },
  { label: '认证伙伴', value: bdb.certifications.length, icon: 'mdi:certificate-outline', tone: 'default' }
]);
const riskList = computed<PvStatItem[]>(() => [
  { label: '资质临期/过期', value: qualAlert.value, icon: 'mdi:certificate-outline', tone: 'warning' },
  { label: '生效黑名单', value: blackActive.value, icon: 'mdi:cancel', tone: 'danger' },
  { label: '跨区窜货预警', value: crossRegion.value, icon: 'mdi:map-marker-radius-outline', tone: 'danger' },
  { label: '逾期应付', value: overdueAp.value, icon: 'mdi:clock-alert-outline', tone: 'warning' },
  {
    label: '信用冻结',
    value: bdb.credits.filter(c => c.status === 'blocked').length,
    icon: 'mdi:lock-outline',
    tone: 'danger'
  },
  {
    label: '三单不匹配',
    value: bdb.invoices.filter(i => i.status === 'mismatched').length,
    icon: 'mdi:file-document-alert-outline',
    tone: 'warning'
  }
]);
</script>

<template>
  <PartnerFrame>
    <div class="cockpit">
      <header class="cp-hero">
        <h1>分析驾驶舱</h1>
        <p title="采购 · 渠道 · 伙伴生态 · 风险全景 —— 指标由演示数据实时计算">
          采购 · 渠道 · 伙伴生态 · 风险全景 —— 指标由演示数据实时计算
        </p>
      </header>

      <section class="board">
        <div class="board-head">
          <h2>采购驾驶舱</h2>
          <span class="tag">SRM</span>
        </div>
        <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
          <NGi v-for="k in srmKpis" :key="k.label">
            <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
          </NGi>
        </NGrid>
        <div class="chart-row">
          <div class="panel">
            <div class="p-head">供应商 QCDS TOP5</div>
            <PvChart type="bars" :data="topSuppliers" :height="180" />
          </div>
          <div class="panel">
            <div class="p-head">账期结构</div>
            <PvChart type="donut" :data="termsDist" :height="180" unit="单" />
          </div>
        </div>
      </section>

      <section class="board">
        <div class="board-head">
          <h2>渠道驾驶舱</h2>
          <span class="tag">DRM</span>
        </div>
        <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
          <NGi v-for="k in drmKpis" :key="k.label">
            <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
          </NGi>
        </NGrid>
        <div class="chart-row">
          <div class="panel">
            <div class="p-head">经销商进货排行</div>
            <PvChart type="bars" :data="dealerRank" :height="180" unit="万" />
          </div>
          <div class="panel">
            <div class="p-head">授权区域分布</div>
            <PvChart type="donut" :data="regionDist" :height="180" unit="个" />
          </div>
        </div>
      </section>

      <section class="board">
        <div class="board-head">
          <h2>伙伴生态</h2>
          <span class="tag">PRM</span>
        </div>
        <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
          <NGi v-for="k in prmKpis" :key="k.label">
            <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
          </NGi>
        </NGrid>
        <div class="chart-row">
          <div class="panel">
            <div class="p-head">认证级别分布</div>
            <PvChart type="donut" :data="certDist" :height="180" unit="家" />
          </div>
          <div class="panel">
            <div class="p-head">商机状态</div>
            <PvChart
              type="funnel"
              :data="[
                { label: '报备', value: dealCount },
                { label: '保护中', value: bdb.dealRegs.filter(d => d.status === 'protected').length },
                { label: '成交', value: wonCount }
              ]"
              :height="180"
            />
          </div>
        </div>
      </section>

      <section class="board">
        <div class="board-head">
          <h2>风险全景</h2>
          <span class="tag risk">RISK</span>
        </div>
        <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
          <NGi v-for="r in riskList" :key="r.label">
            <PvStatCard :label="r.label" :value="r.value" :icon="r.icon" :tone="r.tone" />
          </NGi>
        </NGrid>
      </section>
    </div>
  </PartnerFrame>
</template>

<style scoped>
.cockpit {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/*
  20261113-chenweihua：驾驶舱页头压成一行（标题 + 描述同行、描述超长省略），
  与各伙伴子页的 PvPage 页头一致，少占一行首屏高度。
*/
.cp-hero {
  display: flex;
  gap: 12px;
  align-items: baseline;
  padding: 0;
  background: transparent;
  border: 0;
}
.cp-hero h1 {
  flex: 0 0 auto;
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--pv-text);
}
.cp-hero p {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.board {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.board-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.board-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  padding: 1px 7px;
  border-radius: 4px;
}
.tag.risk {
  color: var(--pv-error);
  background: rgb(var(--error-color) / 0.12);
}
.chart-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 20px;
}
.panel {
  background: transparent;
  padding: 0;
  border: 0;
}
.p-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
  margin-bottom: 10px;
}
@media (max-width: 900px) {
  .chart-row {
    grid-template-columns: 1fr;
  }
}
</style>
