<script setup lang="ts">
// 20261114-chenweihua：伙伴激励总成本视图（返利+MDF+SPIF+发货扣款+价格保护 合并成伙伴总成本单一口径）。
// 依赖：demo/incentive(partnerIncentiveCostByType/idb)、demo/store(db 伙伴主档)。被依赖：incentive.vue。
// 约束：分桶列与总计都取 partnerIncentiveCostByType 同一份数据，明细相加必须等于总计；年贡献列取主档 annualAmount，仅作量级参考。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { type DataTableColumns } from 'naive-ui';
import { idb, partnerIncentiveCostByType } from '../demo/incentive';
import type { Partner } from '../demo/data';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

interface CostRow {
  partnerId: string;
  name: string;
  rebate: number;
  mdf: number;
  spif: number;
  shipDebit: number;
  protection: number;
  total: number;
  annualAmount: number;
}

const props = defineProps<{ partners: Partner[] }>();

const rows = computed<CostRow[]>(() => {
  const accrPartners = new Set(idb.accruals.map(a => a.partnerId));
  const protPartners = new Set(
    idb.protections.filter(p => p.status === 'approved' || p.status === 'settled').map(p => p.partnerId)
  );
  const ids = [...new Set([...accrPartners, ...protPartners])];
  return ids
    .map(id => {
      const partner = props.partners.find(p => p.id === id);
      // 20261114-chenweihua：分桶与总计取同一函数同一份数据，
      // 否则政策被删除后计提记录无处归类，明细列会与总计对不上。
      const byType = partnerIncentiveCostByType(id);
      const total = Number(
        (byType.rebate + byType.mdf + byType.spif + byType.ship_debit + byType.price_protection).toFixed(4)
      );
      return {
        partnerId: id,
        name: partner?.name ?? id,
        rebate: byType.rebate,
        mdf: byType.mdf,
        spif: byType.spif,
        shipDebit: byType.ship_debit,
        protection: byType.price_protection,
        total,
        annualAmount: partner?.annualAmount ?? 0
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

function ratio(cost: number, amount: number): string {
  if (!amount) return '—';
  return `${((cost / amount) * 100).toFixed(2)}%`;
}

const columns: DataTableColumns<CostRow> = [
  {
    title: '伙伴',
    key: 'name',
    minWidth: 180,
    render: r => h('span', { class: 'c-partner' }, r.name)
  },
  { title: '返利（万）', key: 'rebate', width: 100, render: r => h('span', { class: 'c-num' }, r.rebate.toFixed(2)) },
  { title: 'MDF（万）', key: 'mdf', width: 100, render: r => h('span', { class: 'c-num' }, r.mdf.toFixed(2)) },
  { title: 'SPIF（万）', key: 'spif', width: 100, render: r => h('span', { class: 'c-num' }, r.spif.toFixed(2)) },
  {
    title: '发货扣款（万）',
    key: 'shipDebit',
    width: 110,
    render: r => h('span', { class: 'c-num' }, r.shipDebit.toFixed(2))
  },
  {
    title: '价格保护（万）',
    key: 'protection',
    width: 110,
    render: r => h('span', { class: 'c-num' }, r.protection.toFixed(2))
  },
  {
    title: '激励总成本（万）',
    key: 'total',
    width: 120,
    render: r => h('span', { class: 'c-total' }, r.total.toFixed(2))
  },
  {
    title: '年贡献（参考）',
    key: 'annualAmount',
    width: 120,
    render: r => h('span', { class: 'c-num' }, r.annualAmount ? r.annualAmount.toFixed(0) : '—')
  },
  {
    title: '成本占比（参考）',
    key: 'ratio',
    width: 120,
    render: r => h('span', { class: 'c-num' }, ratio(r.total, r.annualAmount))
  }
];
</script>

<template>
  <div class="cost">
    <!-- 20261226-chenweihua：单一口径说明由整块 NAlert 收成标题行的问号悬停提示，不再占版面 -->
    <div class="cost-head">
      <span class="cost-title">伙伴总成本单一口径</span>
      <PvHelpTip>
        返利、市场发展基金（MDF）、单笔激励（SPIF）、发货扣款与价格保护全部计入同一"伙伴激励总成本"，避免各项目各算一遍导致口径打架。
        年贡献列取伙伴主档的年度采购额，仅作演示参考量级（真实口径应以财务确认的贡献毛利为准）。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="(r: CostRow) => r.partnerId"
      :pagination="pagination"
      :max-height="360"
    />
  </div>
</template>

<style scoped>
.cost {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* 20261226-chenweihua：标题行——单一口径标题 + 问号悬停说明同行 */
.cost-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.cost-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
:deep(.c-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.c-num) {
  font-size: 13px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
:deep(.c-total) {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
}
</style>
