<script setup lang="ts">
// 20261114-chenweihua：价格保护敞口统计（按伙伴汇总已批准+已兑付差额金额）。
// 依赖：demo/incentive(idb)、demo/store(db 伙伴主档)。被依赖：price-protection.vue。
// 约束：敞口只统计已批准与已兑付（已发生/已锁定），待审批与已驳回不计入；占比对照的年贡献为演示参考值。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns } from 'naive-ui';
import { idb } from '../demo/incentive';
import type { PriceProtection } from '../demo/incentive';
import type { Partner } from '../demo/data';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

interface ExposureRow {
  partnerId: string;
  name: string;
  approved: number;
  settled: number;
  total: number;
  annualAmount: number;
  ratio: string;
}

const props = defineProps<{ partners: Partner[] }>();

const rows = computed<ExposureRow[]>(() => {
  const ids = [...new Set(idb.protections.map((p: PriceProtection) => p.partnerId))];
  return ids
    .map(pid => {
      const list = idb.protections.filter((p: PriceProtection) => p.partnerId === pid);
      const approved = list.filter(p => p.status === 'approved').reduce((s, p) => s + p.diffAmount, 0);
      const settled = list.filter(p => p.status === 'settled').reduce((s, p) => s + p.diffAmount, 0);
      const partner = props.partners.find(p => p.id === pid);
      const total = Number((approved + settled).toFixed(2));
      const annualAmount = partner?.annualAmount ?? 0;
      return {
        partnerId: pid,
        name: partner?.name ?? pid,
        approved: Number(approved.toFixed(2)),
        settled: Number(settled.toFixed(2)),
        total,
        annualAmount,
        ratio: annualAmount ? `${((total / annualAmount) * 100).toFixed(2)}%` : '—'
      };
    })
    .sort((a, b) => b.total - a.total);
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const totalExposure = computed(() => Number(rows.value.reduce((s, r) => s + r.total, 0).toFixed(2)));

const columns: DataTableColumns<ExposureRow> = [
  {
    title: '伙伴',
    key: 'name',
    minWidth: 180,
    render: r => h('span', { class: 'e-partner' }, r.name)
  },
  {
    title: '已批准（万）',
    key: 'approved',
    width: 110,
    render: r => h('span', { class: 'e-num' }, r.approved.toFixed(2))
  },
  {
    title: '已兑付（万）',
    key: 'settled',
    width: 110,
    render: r => h('span', { class: 'e-num' }, r.settled.toFixed(2))
  },
  {
    title: '敞口合计（万）',
    key: 'total',
    width: 120,
    render: r => h('span', { class: 'e-total' }, r.total.toFixed(2))
  },
  {
    title: '年贡献（参考）',
    key: 'annualAmount',
    width: 120,
    render: r => h('span', { class: 'e-num' }, r.annualAmount ? r.annualAmount.toFixed(0) : '—')
  },
  {
    title: '敞口占比（参考）',
    key: 'ratio',
    width: 120,
    render: r => h('span', { class: 'e-num' }, r.ratio)
  }
];
</script>

<template>
  <div class="exp">
    <!-- 20261226-chenweihua：敞口口径与合计金额由整块 NAlert 收成标题行的问号悬停提示，不再占版面 -->
    <div class="exp-head">
      <span class="exp-title">价格保护敞口：金额敏感</span>
      <PvHelpTip>
        已批准 + 已兑付的差额合计为 {{ totalExposure.toFixed(2) }} 万元。价格保护直接补钱、不可回退，需按"原型页 → 审批
        → 兑现"全链路留痕（申请单、审批人、兑付单据一一对应），否则事后无法解释钱花在哪。
        年贡献列取伙伴主档年度采购额，仅作演示参考量级。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="(r: ExposureRow) => r.partnerId"
      :pagination="pagination"
      :max-height="320"
    />
  </div>
</template>

<style scoped>
.exp {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* 20261226-chenweihua：标题行——敞口口径标题 + 问号悬停说明同行 */
.exp-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.exp-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
:deep(.e-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.e-num) {
  font-size: 13px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.e-total) {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-warning);
  font-variant-numeric: tabular-nums;
}
</style>
