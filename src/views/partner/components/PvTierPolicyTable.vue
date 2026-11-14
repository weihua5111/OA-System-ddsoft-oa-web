<script setup lang="ts">
// 20261114-chenweihua：分层治理强度策略表（象限 → 治理强度 / 复审周期 / 审批层级 / 账期 / QBR / 返利档位）。
// 依赖：demo/governance（策略字典）。被依赖：tier.vue。
// 约束：只读展示，策略值一律取自 tierPolicySeed，页面不复制也不二次加工。
import { computed, h } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import type { TierPolicy } from '../demo/governance';
import { quadrantLabel } from '../demo/governance';

const props = defineProps<{ policies: TierPolicy[] }>();

const columns = computed<DataTableColumns<TierPolicy>>(() => [
  {
    title: '象限',
    key: 'quadrant',
    width: 110,
    render: p => h('span', { class: 'tp-quad' }, quadrantLabel[p.quadrant])
  },
  {
    title: '分层',
    key: 'tierName',
    width: 110,
    render: p => h('span', { class: 'tp-tier' }, `${p.tierCode} ${p.tierName}`)
  },
  {
    title: '治理强度',
    key: 'governanceLevel',
    width: 100,
    render: p => h('span', { class: 'tp-gov' }, p.governanceLevel)
  },
  { title: '复审周期', key: 'reviewCycle', width: 90, render: p => `${p.reviewCycle} 个月` },
  { title: '审批层级', key: 'approvalLevel', width: 120 },
  { title: '付款账期', key: 'paymentTerm', width: 90, render: p => `${p.paymentTerm} 天` },
  {
    title: 'QBR',
    key: 'qbrEnabled',
    width: 80,
    render: p => h('span', { class: p.qbrEnabled ? 'tp-yes' : 'tp-no' }, p.qbrEnabled ? '纳入' : '不纳入')
  },
  { title: '返利档位', key: 'rebateTier', width: 90 },
  { title: '分层判据与治理说明', key: 'desc', minWidth: 320 }
]);
</script>

<template>
  <NDataTable
    :columns="columns"
    :data="props.policies"
    :row-key="(p: TierPolicy) => p.tierCode"
    :bordered="false"
    size="small"
    :max-height="260"
  />
</template>

<style scoped>
:deep(.tp-quad) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.tp-tier) {
  font-size: 13px;
  color: var(--pv-text-2);
}
:deep(.tp-gov) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-primary);
}
:deep(.tp-yes) {
  font-size: 12px;
  color: var(--pv-success);
}
:deep(.tp-no) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
