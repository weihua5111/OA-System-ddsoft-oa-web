<script setup lang="ts">
// 20261114-chenweihua：门户对账单与返利——月度进销存复用渠道 POS、返利复用统一激励台账，门户只读不另建口径。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type IncentiveAccrual, idb } from '../demo/incentive';
import {
  type StatementMonth,
  incentiveTypeLabel,
  payoutStatusLabel,
  ptdb,
  rebatePending,
  rebateTotal,
  rebatesOf,
  statementMonths
} from '../demo/portal';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const pid = computed(() => ptdb.partnerId);
const months = computed(() => statementMonths(pid.value));
const rebates = computed(() => rebatesOf(pid.value));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => rebates.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function policyOf(a: IncentiveAccrual) {
  return idb.policies.find(p => p.id === a.policyId);
}
const payoutTagType: Record<IncentiveAccrual['payoutStatus'], 'default' | 'info' | 'success' | 'warning'> = {
  accrued: 'warning',
  confirmed: 'info',
  paid: 'success',
  deducted: 'default'
};
const payoutTypeLabel: Record<IncentiveAccrual['payoutType'], string> = {
  deduct: '抵扣货款',
  cash: '现金兑付'
};

const monthColumns: DataTableColumns<StatementMonth> = [
  { title: '月份', key: 'month', width: 100, render: m => h('span', { class: 'num' }, m.month) },
  { title: '进货 sell-in(万)', key: 'sellIn', width: 130, render: m => h('span', { class: 'num' }, m.sellIn) },
  { title: '动销 sell-out(万)', key: 'sellOut', width: 130, render: m => h('span', { class: 'num' }, m.sellOut) },
  { title: '退货(万)', key: 'returns', width: 100, render: m => h('span', { class: 'num' }, m.returns) }
];

const rebateColumns: DataTableColumns<IncentiveAccrual> = [
  { title: '周期', key: 'period', width: 90, render: a => h('span', { class: 'num' }, a.period) },
  {
    title: '激励政策',
    key: 'policyId',
    minWidth: 190,
    render: a => {
      const p = policyOf(a);
      return h('div', { class: 'p-name' }, [
        h('div', p?.name ?? a.policyId),
        h('div', { class: 'p-sub' }, p ? incentiveTypeLabel[p.type] : '')
      ]);
    }
  },
  { title: '计提基数(万)', key: 'baseAmount', width: 105, render: a => h('span', { class: 'num' }, a.baseAmount) },
  {
    title: '计提金额(万)',
    key: 'accrualAmount',
    width: 105,
    render: a => h('span', { class: 'num strong' }, a.accrualAmount)
  },
  {
    title: '兑付状态',
    key: 'payoutStatus',
    width: 105,
    render: a =>
      h(
        NTag,
        { size: 'small', type: payoutTagType[a.payoutStatus], bordered: false },
        () => payoutStatusLabel[a.payoutStatus]
      )
  },
  { title: '兑付方式', key: 'payoutType', width: 95, render: a => payoutTypeLabel[a.payoutType] },
  { title: '计提时间', key: 'calcTime', width: 105, render: a => h('span', { class: 'num' }, a.calcTime) },
  {
    title: '命中说明',
    key: 'hitNote',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: a => h('span', { class: 'muted', title: a.hitNote }, a.hitNote)
  }
];
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">对账单与返利查询</h3>
      <PvHelpTip>
        月度进销存与渠道 POS 同源、返利与统一激励台账同源，门户不另建口径。 累计计提返利
        {{ rebateTotal(pid) }} 万，其中待兑付（已计提 + 已确认）
        {{ rebatePending(pid) }} 万；退货计入当月，兑付状态以台账为准。
      </PvHelpTip>
    </div>
    <NGrid cols="1 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi span="2">
        <div class="sub-head">月度进销存对账（{{ months.length }} 个月）</div>
        <NDataTable
          size="small"
          :bordered="false"
          striped
          :columns="monthColumns"
          :data="months"
          :row-key="(m: StatementMonth) => m.month"
          :pagination="false"
          :scroll-x="460"
          :max-height="360"
        />
      </NGi>
      <NGi span="3">
        <div class="sub-head">返利计提明细（{{ rebates.length }} 笔）</div>
        <NDataTable
          :ref="setTable"
          size="small"
          :bordered="false"
          striped
          :columns="rebateColumns"
          :data="rebates"
          :row-key="(a: IncentiveAccrual) => a.id"
          :pagination="pagination"
          :scroll-x="990"
          :max-height="360"
        />
      </NGi>
    </NGrid>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.sub-head {
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-sub) {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.strong) {
  font-weight: 600;
  color: var(--pv-primary);
}
:deep(.muted) {
  color: var(--pv-faint);
}
</style>
