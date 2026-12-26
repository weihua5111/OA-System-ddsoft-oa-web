<script setup lang="ts">
// 20261114-chenweihua：统一激励台账·计提台账（检索筛选 + 伙伴确认 + 抵扣/付款兑付）。
// 依赖：demo/incentive(confirmAccrual/settleAccrual/字典)、demo/store(db 伙伴名)、components/PvSearchBar。被依赖：incentive.vue。
// 约束：兑付状态与方式只由数据层动作改写，页面不直接改台账数组；状态筛选值由父级指标卡下发。
import { type ComponentPublicInstance, type Ref, type VNode, computed, h, inject, reactive, ref } from 'vue';
import { type DataTableColumns, NButton, NSpace } from 'naive-ui';
import { confirmAccrual, payoutStatusLabel, settleAccrual } from '../demo/incentive';
import type { IncentiveAccrual, IncentivePolicy } from '../demo/incentive';
import { db } from '../demo/store';
import PvSearchBar from './PvSearchBar.vue';
import { useFitPageSize } from './useFitPageSize';

const props = defineProps<{
  accruals: IncentiveAccrual[];
  policies: IncentivePolicy[];
  statusFilter: 'all' | 'confirmed' | 'settled';
}>();

const emit = defineEmits<{ (e: 'update:statusFilter', value: 'all' | 'confirmed' | 'settled'): void }>();

/*
  20261226-chenweihua：本页只有这一条检索条（计提台账），通过 Teleport 挂到 PvPage 页头行，与页面标题同排；
  拿不到挂载点时 disabled 生效，退化为原地渲染。
*/
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);

const keyword = ref('');
const filters = reactive<Record<string, string | null>>({ partner: null, policy: null });

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.name, value: p.id })));
const policyOptions = computed(() => props.policies.map(p => ({ label: p.name, value: p.id })));
const searchFilters = computed(() => [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'policy', label: '政策', options: policyOptions.value }
]);

function partnerName(id: string): string {
  return db.partners.find(p => p.id === id)?.name ?? id;
}
function policyName(id: string): string {
  return props.policies.find(p => p.id === id)?.name ?? id;
}

const rows = computed(() =>
  props.accruals.filter(a => {
    if (filters.partner && a.partnerId !== filters.partner) return false;
    if (filters.policy && a.policyId !== filters.policy) return false;
    if (props.statusFilter === 'confirmed' && a.payoutStatus !== 'confirmed') return false;
    if (props.statusFilter === 'settled' && a.payoutStatus !== 'paid' && a.payoutStatus !== 'deducted') return false;
    if (keyword.value) {
      const hay = `${partnerName(a.partnerId)} ${policyName(a.policyId)} ${a.hitNote} ${a.period}`.toLowerCase();
      if (!hay.includes(keyword.value.toLowerCase())) return false;
    }
    return true;
  })
);

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function resetAll(): void {
  keyword.value = '';
  filters.partner = null;
  filters.policy = null;
  emit('update:statusFilter', 'all');
}

const columns: DataTableColumns<IncentiveAccrual> = [
  {
    title: '政策',
    key: 'policyId',
    minWidth: 170,
    render: a => h('span', { class: 'l-policy' }, policyName(a.policyId))
  },
  {
    title: '伙伴',
    key: 'partnerId',
    width: 160,
    render: a => h('span', { class: 'l-partner' }, partnerName(a.partnerId))
  },
  { title: '周期', key: 'period', width: 90 },
  {
    title: '计提基数（万）',
    key: 'baseAmount',
    width: 115,
    render: a => h('span', { class: 'l-num' }, a.baseAmount.toFixed(2))
  },
  {
    title: '计提金额（万）',
    key: 'accrualAmount',
    width: 115,
    render: a => h('span', { class: 'l-amount' }, a.accrualAmount.toFixed(4))
  },
  {
    title: '状态',
    key: 'payoutStatus',
    width: 100,
    render: a => h('span', { class: `l-status st-${a.payoutStatus}` }, payoutStatusLabel[a.payoutStatus])
  },
  {
    title: '兑付方式',
    key: 'payoutType',
    width: 90,
    render: a => h('span', {}, a.payoutType === 'deduct' ? '抵扣' : '付款')
  },
  { title: '计提时间', key: 'calcTime', width: 100 },
  {
    title: '命中说明',
    key: 'hitNote',
    minWidth: 220,
    render: a => h('span', { class: 'l-note' }, a.hitNote)
  },
  {
    title: '操作',
    key: 'act',
    width: 190,
    fixed: 'right',
    render: a =>
      h(NSpace, { size: 4 }, () => {
        const acts: VNode[] = [];
        if (a.payoutStatus === 'accrued') {
          acts.push(
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => confirmAccrual(a.id) },
              () => '伙伴确认'
            )
          );
        }
        if (a.payoutStatus === 'confirmed') {
          acts.push(
            h(
              NButton,
              { size: 'tiny', quaternary: true, onClick: () => settleAccrual(a.id, 'deduct') },
              () => '生成抵扣单'
            ),
            h(
              NButton,
              { size: 'tiny', quaternary: true, onClick: () => settleAccrual(a.id, 'cash') },
              () => '生成付款单'
            )
          );
        }
        if (!acts.length) acts.push(h('span', { class: 'l-done' }, '已完结'));
        return acts;
      })
  }
];
</script>

<template>
  <div class="ledger">
    <Teleport :to="navEl || 'body'" :disabled="!navEl">
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / 政策 / 命中说明"
        :filters="searchFilters"
        :values="filters"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="(k: string, v: string | null) => (filters[k] = v)"
        @reset="resetAll"
      >
        <template #actions>
          <NButton v-if="statusFilter !== 'all'" quaternary size="small" @click="emit('update:statusFilter', 'all')">
            清除状态筛选
          </NButton>
        </template>
      </PvSearchBar>
    </Teleport>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="(r: IncentiveAccrual) => r.id"
      :pagination="pagination"
      :max-height="460"
    />
  </div>
</template>

<style scoped>
.ledger {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
:deep(.l-policy) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.l-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.l-num) {
  font-size: 13px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.l-amount) {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
:deep(.l-status) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.l-status.st-confirmed) {
  color: var(--pv-primary);
}
:deep(.l-status.st-paid),
:deep(.l-status.st-deducted) {
  color: var(--pv-success);
}
:deep(.l-note) {
  font-size: 12px;
  color: var(--pv-faint);
}
:deep(.l-done) {
  font-size: 12px;
  color: var(--pv-faint);
}
</style>
