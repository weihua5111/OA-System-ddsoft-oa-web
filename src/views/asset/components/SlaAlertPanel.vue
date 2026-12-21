<script setup lang="ts">
// 20261220-chenweihua：SLA 超时预警面板，展示后台 /asset/itsm/sla/alerts 返回的计时记录。
// 依赖：naive-ui DataTableColumns、AsPanel、cell、types/api/asset SlaAlertVO（= SlaRecordVO）。被依赖：itsm.vue。
// 约束：演示态不编造预警，只显空态；后台返回空数组时也显空态，不补演示数据。
import { computed } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import type { SlaAlertVO } from '@/types/api/asset';
import AsPanel from './AsPanel.vue';
import { type TagTone, tagCell, toneFrom, twoLineCell } from './cell';

const props = withDefaults(
  defineProps<{
    alerts: SlaAlertVO[];
    backend: boolean;
    policies?: { id: string; policyName?: string }[];
  }>(),
  { policies: () => [] }
);

// 20261220-chenweihua：状态与超时按后端原值给语义色，未命中回落默认。
const STATUS_TONE: Record<string, TagTone> = {
  计时中: 'info',
  已响应: 'warning',
  已超时: 'error',
  已解决: 'success'
};

const policyMap = computed(() => new Map(props.policies.map(p => [p.id, p.policyName ?? p.id])));
const policyLabel = (row: SlaAlertVO): string => {
  if (row.policyName) return row.policyName;
  if (!row.policyId) return '—';
  return policyMap.value.get(row.policyId) ?? row.policyId;
};
const parseTime = (text?: string): number => {
  if (!text) return 0;
  const ms = Date.parse(text.replace(' ', 'T'));
  return Number.isFinite(ms) ? ms : 0;
};
const isBreached = (row: SlaAlertVO): boolean => row.breachFlag === true || Number(row.breachFlag) === 1;
const pendingDeadline = (row: SlaAlertVO): string =>
  row.respondedAt ? (row.resolveDue ?? '') : (row.responseDue ?? '');

const rows = computed<SlaAlertVO[]>(() => {
  if (!props.backend) return [];
  return props.alerts.slice().sort((x, y) => {
    const tx = parseTime(pendingDeadline(x));
    const ty = parseTime(pendingDeadline(y));
    if (tx === ty) return 0;
    if (!tx) return 1;
    if (!ty) return -1;
    return tx - ty;
  });
});
const extraText = computed(() => {
  if (!props.backend) return '仅后台态有数据';
  return `共 ${props.alerts.length} 条 · 按待达成时限升序`;
});
const emptyText = computed(() => {
  if (!props.backend) return '演示态不产出 SLA 超时预警，仅后台态有数据';
  return '当前无 SLA 超时预警';
});

const columns = computed<DataTableColumns<SlaAlertVO>>(() => [
  {
    title: '关联业务',
    key: 'bizId',
    width: 180,
    render: row => twoLineCell(row.bizId || '—', row.bizType || undefined)
  },
  {
    title: '策略',
    key: 'policyId',
    width: 160,
    render: row => policyLabel(row)
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: row => tagCell(row.status || '—', toneFrom(STATUS_TONE, row.status ?? ''))
  },
  {
    title: '响应时限 / 已响应',
    key: 'responseDue',
    width: 220,
    render: row => twoLineCell(row.responseDue || '—', row.respondedAt ? `已响应 ${row.respondedAt}` : '未响应')
  },
  {
    title: '解决时限 / 已解决',
    key: 'resolveDue',
    width: 220,
    render: row => twoLineCell(row.resolveDue || '—', row.resolvedAt ? `已解决 ${row.resolvedAt}` : '未解决')
  },
  {
    title: '超时',
    key: 'breachFlag',
    width: 88,
    render: row => tagCell(isBreached(row) ? '已超时' : '未超时', isBreached(row) ? 'error' : 'success')
  },
  {
    title: '升级',
    key: 'escalateLevel',
    width: 88,
    render: row => (row.escalateLevel ? tagCell(`L${row.escalateLevel}`, 'warning') : '—')
  }
]);
</script>

<template>
  <AsPanel title="SLA 超时预警" :extra="extraText" class="sla-alert-panel">
    <NDataTable
      v-if="rows.length"
      :columns="columns"
      :data="rows"
      :bordered="false"
      size="small"
      :row-key="(row: SlaAlertVO) => row.id"
      :pagination="false"
      :scroll-x="1052"
    />
    <NEmpty v-else size="small" :description="emptyText" class="pad-empty" />
  </AsPanel>
</template>

<style scoped>
.sla-alert-panel {
  margin-bottom: 16px;
}

.pad-empty {
  padding: 20px 0;
}
</style>
