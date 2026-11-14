<script setup lang="ts">
// 20261114-chenweihua：授信额度占用面板——占用只认未结清订单，结清即释放；≥预警线预警、>100% 超额。
// 依赖：demo/authorization（adb / occupancyOf / authorizationMetrics / LIMIT_WARN_RATIO）。被依赖：authorization.vue。
// 约束：占用口径一律取 occupancyOf，本组件不另行汇总订单；NProgress 形状用 line，语义色走 status。
import { computed } from 'vue';
import { NProgress } from 'naive-ui';
import { LIMIT_WARN_RATIO, adb, authorizationMetrics, occupancyOf, partnerName } from '../demo/authorization';

const rows = computed(() =>
  adb.auths
    .filter(a => a.status === 'active' && a.creditLimit > 0)
    .map(a => ({ auth: a, occ: occupancyOf(a) }))
    .sort((x, y) => y.occ.ratio - x.occ.ratio)
);

function tone(ratio: number): 'success' | 'warning' | 'error' {
  if (ratio > 1) return 'error';
  if (ratio >= LIMIT_WARN_RATIO) return 'warning';
  return 'success';
}

const avg = computed(() => authorizationMetrics().avgOccupancy);
</script>

<template>
  <section class="panel">
    <h3 class="p-title">授信额度占用（生效授权平均占用 {{ (avg * 100).toFixed(1) }}%）</h3>
    <p class="p-desc">
      占用只认「未结清」渠道订单，结清即释放对应额度；占用率 ≥ {{ LIMIT_WARN_RATIO * 100 }}% 预警、&gt; 100%
      超额。超额授权应优先催结清或走额度调整审批，而不是继续放单。
    </p>
    <div v-for="x in rows" :key="x.auth.id" class="occ-row">
      <div class="occ-name">
        <strong>{{ partnerName(x.auth.partnerId) }}</strong>
        <span class="occ-no">{{ x.auth.authNo }}</span>
      </div>
      <NProgress
        class="occ-bar"
        type="line"
        :percentage="Math.min(Math.round(x.occ.ratio * 100), 100)"
        :status="tone(x.occ.ratio)"
        :show-indicator="false"
      />
      <div class="occ-num" :class="tone(x.occ.ratio)">
        {{ x.occ.used }} / {{ x.auth.creditLimit }} 万（{{ (x.occ.ratio * 100).toFixed(0) }}%）
      </div>
    </div>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.p-title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-desc {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.occ-row {
  display: grid;
  grid-template-columns: 230px 1fr 190px;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
}
.occ-row:last-child {
  border-bottom: 0;
}
.occ-name {
  display: flex;
  flex-direction: column;
  font-size: 13px;
  color: var(--pv-text);
}
.occ-no {
  font-size: 11px;
  color: var(--pv-muted);
}
.occ-num {
  font-size: 12px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.occ-num.warning {
  color: var(--pv-warning);
}
.occ-num.error {
  color: var(--pv-error);
  font-weight: 600;
}
</style>
