<script setup lang="ts">
// 20261115-chenweihua：价格变更只读面板（审批在价盘域完成，本域只读复用 pdb.changes，不重建审批）。
// 依赖：demo/change（priceChangeRows 只读派生 + 字典别名）。被依赖：change.vue。
import { type ComponentPublicInstance, type Ref, computed, h, inject, ref } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type PriceChangeRow, changeFieldLabel, priceChangeRows, priceChangeStatusLabel } from '../demo/change';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import PvSearchBar from './PvSearchBar.vue';
import { useFitPageSize } from './useFitPageSize';

/*
  20261226-chenweihua：本面板在「价格变更（只读）」页签内（show:lazy 常驻），检索条通过 Teleport 挂到 PvPage 页头行；
  active=false（切到其他页签）时 disabled 生效，检索条回到隐藏的面板里，不会在页头残留。
*/
withDefaults(defineProps<{ active?: boolean }>(), { active: true });
const navEl = inject<Ref<HTMLElement | null> | null>('pvNavEl', null);

const keyword = ref('');
const fieldFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({ field: null, status: null });

const fieldOptions = Object.entries(changeFieldLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(priceChangeStatusLabel).map(([value, label]) => ({ label, value }));
const filterDefs = [
  { key: 'field', label: '价格字段', options: fieldOptions },
  { key: 'status', label: '状态', options: statusOptions }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'field') fieldFilter.value = value;
  if (key === 'status') statusFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  fieldFilter.value = null;
  statusFilter.value = null;
  searchValues.value = { field: null, status: null };
}

const rows = computed(() => priceChangeRows());
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return rows.value
    .filter(c => {
      if (fieldFilter.value && c.field !== fieldFilter.value) return false;
      if (statusFilter.value && c.status !== statusFilter.value) return false;
      if (!k) return true;
      return (
        c.sku.toLowerCase().includes(k) || c.product.toLowerCase().includes(k) || c.applicant.toLowerCase().includes(k)
      );
    })
    .sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));
});

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const statusTag: Record<string, 'warning' | 'success' | 'error'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error'
};
function renderValue(c: PriceChangeRow) {
  const promo =
    c.field === 'promoPrice' && c.promoStart ? h('div', { class: 't-sub' }, `${c.promoStart} ~ ${c.promoEnd}`) : null;
  return h('div', [h('span', { class: 'num' }, `${c.oldValue} → ${c.newValue} 元`), promo]);
}
const columns: DataTableColumns<PriceChangeRow> = [
  {
    title: 'SKU / 产品',
    key: 'sku',
    minWidth: 180,
    render: c => h('div', [h('div', { class: 't-no' }, c.sku), h('div', { class: 't-sub' }, c.product)])
  },
  { title: '价格字段', key: 'field', width: 90, render: c => changeFieldLabel[c.field] },
  { title: '变更（元）', key: 'value', width: 160, render: renderValue },
  { title: '原因', key: 'reason', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '申请人', key: 'applicant', width: 120 },
  { title: '申请日期', key: 'appliedAt', width: 110, render: c => h('span', { class: 'num' }, c.appliedAt) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: c =>
      h(
        NTag,
        { size: 'small', type: statusTag[c.status] ?? 'default', bordered: false },
        () => priceChangeStatusLabel[c.status]
      )
  },
  { title: '审批人', key: 'approver', width: 120, render: c => c.approver ?? '—' }
];
</script>

<template>
  <section class="panel">
    <!-- 20261226-chenweihua：只读口径由标题下的说明文字收成问号悬停提示，不再占版面 -->
    <div class="p-head">
      <h3 class="p-title">价格变更（只读）</h3>
      <PvHelpTip>
        价格变更的审批在「价盘管理」域完成，此处只读复用，不在本域重复审批。共 {{ rows.length }} 条，按申请日期降序。
      </PvHelpTip>
    </div>
    <Teleport :to="navEl || 'body'" :disabled="!active || !navEl">
      <PvSearchBar
        placeholder="搜索 SKU / 产品 / 申请人"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="220px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </Teleport>
    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="filtered"
      :row-key="(r: PriceChangeRow) => r.id"
      :pagination="pagination"
      :scroll-x="940"
      size="small"
    />
  </section>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块说明文字 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.t-no {
  font-weight: 600;
  font-size: 12px;
  color: var(--pv-muted);
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.num {
  font-variant-numeric: tabular-nums;
}
</style>
