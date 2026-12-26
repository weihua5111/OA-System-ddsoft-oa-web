<script setup lang="ts">
// 20261114-chenweihua：三单视图（发票清单 + 三单匹配矩阵 + 差异处理入口）。
// 依赖：demo/settlement(发票/匹配口径/差异处理动作)、naive-ui。被依赖：reconciliation 演示页。
// 约束：差异判定与差额一律取数据层 matchResult，本组件只负责呈现与高亮；差异处理只走 resolveInvoiceDiff。
import { type ComponentPublicInstance, type VNode, computed, h, reactive, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton } from 'naive-ui';
import {
  diffActionLabel,
  invoiceAmountWithTax,
  invoiceStatusLabel,
  isOverdueInvoice,
  matchInvoice,
  matchResult,
  partnerName,
  resolveInvoiceDiff
} from '../demo/settlement';
import type { DiffAction, Invoice } from '../demo/settlement';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const props = defineProps<{ invoices: Invoice[] }>();
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 10,
  count: () => props.invoices.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 8,
  count: () => props.invoices.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};

// 差异处理

const diffShow = ref(false);
const diffInvoice = ref<Invoice | null>(null);
const diffForm = reactive({ action: 'post' as DiffAction, handler: '当前用户', remark: '' });
const diffActionOptions = Object.keys(diffActionLabel).map(k => ({
  label: diffActionLabel[k as DiffAction],
  value: k
}));

function openDiff(inv: Invoice): void {
  diffInvoice.value = inv;
  diffForm.action = 'post';
  diffForm.handler = '当前用户';
  diffForm.remark = '';
  diffShow.value = true;
}

async function submitDiff(): Promise<void> {
  const inv = diffInvoice.value;
  if (!inv) return;
  const ok = await resolveInvoiceDiff(inv.id, {
    action: diffForm.action,
    handler: diffForm.handler,
    remark: diffForm.remark
  });
  if (ok) diffShow.value = false;
}

// 发票清单

/** 逾期未处理：开票超过阈值仍未匹配，与「差异率」是两回事，必须单独盯 */
const overdueIds = computed(() => new Set(props.invoices.filter(isOverdueInvoice).map(i => i.id)));
/** 重复发票号：重复号必须在入账前拦下 */
const duplicateNos = computed(() => {
  const counter = new Map<string, number>();
  props.invoices.forEach(i => counter.set(i.invoiceNo, (counter.get(i.invoiceNo) || 0) + 1));
  return new Set([...counter.entries()].filter(([, n]) => n > 1).map(([no]) => no));
});

function diffText(i: Invoice): string {
  // 重复发票号不是三单差异，但同样必须拦下，否则会重复入账
  if (duplicateNos.value.has(i.invoiceNo)) return '发票号重复';
  const m = matchResult(i);
  if (!m.hasDiff) return '一致';
  const parts: string[] = [];
  if (m.qtyDiff !== 0) parts.push(`数量 ${m.qtyDiff > 0 ? '+' : ''}${m.qtyDiff}`);
  if (m.priceDiff !== 0) parts.push(`单价 ${m.priceDiff > 0 ? '+' : ''}${m.priceDiff.toFixed(4)}`);
  if (m.taxDiff !== 0) parts.push(`税率 ${(m.taxDiff * 100).toFixed(0)}%`);
  return parts.join(' / ');
}

function traceText(i: Invoice): string {
  if (i.handledAt) return `${i.handledBy || '—'} ${i.handledAt}`;
  return overdueIds.value.has(i.id) ? '超期未处理' : '—';
}

function actionCell(i: Invoice): VNode {
  if (i.status === 'pending') {
    return h(
      NButton,
      { size: 'tiny', quaternary: true, type: 'primary', onClick: () => matchInvoice(i.id) },
      () => '三单匹配'
    );
  }
  if (i.status === 'diff') {
    return h(
      NButton,
      { size: 'tiny', quaternary: true, type: 'warning', onClick: () => openDiff(i) },
      () => '差异处理'
    );
  }
  return h('span', { class: 'tm-none' }, '—');
}

const listColumns: DataTableColumns<Invoice> = [
  {
    title: '发票号',
    key: 'invoiceNo',
    minWidth: 150,
    render: i => h('span', { class: duplicateNos.value.has(i.invoiceNo) ? 'tm-dup' : 'tm-inv' }, i.invoiceNo)
  },
  { title: '伙伴', key: 'partnerId', width: 110, render: i => partnerName(i.partnerId) },
  { title: 'PO 号', key: 'poNo', width: 130 },
  { title: '收货单', key: 'receiptNo', width: 120 },
  { title: '数量', key: 'qty', width: 80 },
  { title: '单价（万/件）', key: 'unitPrice', width: 110, render: i => i.unitPrice.toFixed(4) },
  { title: '税率', key: 'taxRate', width: 80, render: i => `${(i.taxRate * 100).toFixed(0)}%` },
  {
    title: '含税金额（万）',
    key: 'amount',
    width: 120,
    sorter: (a, b) => invoiceAmountWithTax(a) - invoiceAmountWithTax(b),
    render: i => invoiceAmountWithTax(i).toFixed(2)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: i => h('span', { class: `tm-status st-${i.status}` }, invoiceStatusLabel[i.status])
  },
  {
    title: '差异',
    key: 'diff',
    width: 150,
    render: i =>
      h(
        'span',
        { class: duplicateNos.value.has(i.invoiceNo) || matchResult(i).hasDiff ? 'tm-diff' : 'tm-ok' },
        diffText(i)
      )
  },
  { title: '开票日期', key: 'invoiceDate', width: 110 },
  { title: '账期（天）', key: 'termDays', width: 90 },
  { title: '处理留痕', key: 'handled', minWidth: 170, render: i => h('span', { class: 'tm-trace' }, traceText(i)) },
  { title: '操作', key: 'act', width: 150, fixed: 'right', render: i => actionCell(i) }
];

// 三单匹配矩阵

/** 差异单元格：数量/单价/税率任一不一致即红字，差额列同规则 */
function diffCell(value: number, text: string): VNode {
  return h('span', { class: value !== 0 ? 'tm-diff' : 'tm-num' }, text);
}

function rateText(v: number): string {
  return `${(v * 100).toFixed(0)}%`;
}

const matrixColumns: DataTableColumns<Invoice> = [
  { title: '发票号', key: 'invoiceNo', minWidth: 140, render: i => h('span', { class: 'tm-inv' }, i.invoiceNo) },
  {
    title: '伙伴',
    key: 'partnerId',
    width: 110,
    render: i => h('span', { class: 'tm-partner' }, partnerName(i.partnerId))
  },
  { title: 'PO 数量', key: 'poQty', width: 90, render: i => matchResult(i).poQty },
  { title: '收货数量', key: 'receiptQty', width: 90, render: i => matchResult(i).receiptQty },
  { title: '发票数量', key: 'invoiceQty', width: 90, render: i => matchResult(i).invoiceQty },
  {
    title: '数量差异',
    key: 'qtyDiff',
    width: 90,
    render: i => {
      const m = matchResult(i);
      return diffCell(m.qtyDiff, m.qtyDiff > 0 ? `+${m.qtyDiff}` : String(m.qtyDiff));
    }
  },
  {
    title: 'PO 单价',
    key: 'poUnitPrice',
    width: 100,
    render: i => h('span', { class: 'tm-num' }, matchResult(i).poUnitPrice.toFixed(4))
  },
  {
    title: '发票单价',
    key: 'invoiceUnitPrice',
    width: 100,
    render: i => h('span', { class: 'tm-num' }, matchResult(i).invoiceUnitPrice.toFixed(4))
  },
  {
    title: '单价差异',
    key: 'priceDiff',
    width: 100,
    render: i => {
      const m = matchResult(i);
      return diffCell(m.priceDiff, m.priceDiff > 0 ? `+${m.priceDiff.toFixed(4)}` : m.priceDiff.toFixed(4));
    }
  },
  { title: 'PO 税率', key: 'poTaxRate', width: 90, render: i => rateText(matchResult(i).poTaxRate) },
  { title: '发票税率', key: 'invoiceTaxRate', width: 90, render: i => rateText(matchResult(i).invoiceTaxRate) },
  {
    title: '税率差异',
    key: 'taxDiff',
    width: 90,
    render: i => {
      const m = matchResult(i);
      return diffCell(
        m.taxDiff,
        m.taxDiff === 0 ? '一致' : `${m.taxDiff > 0 ? '+' : ''}${(m.taxDiff * 100).toFixed(0)}%`
      );
    }
  },
  {
    title: '应计含税（万）',
    key: 'expectedAmount',
    width: 120,
    render: i => h('span', { class: 'tm-num' }, matchResult(i).expectedAmount.toFixed(2))
  },
  {
    title: '发票含税（万）',
    key: 'invoiceAmount',
    width: 120,
    render: i => h('span', { class: 'tm-num' }, invoiceAmountWithTax(i).toFixed(2))
  },
  {
    title: '差额（万）',
    key: 'diffAmount',
    width: 110,
    fixed: 'right',
    render: i => {
      const m = matchResult(i);
      return diffCell(m.diffAmount, m.diffAmount > 0 ? `+${m.diffAmount.toFixed(2)}` : m.diffAmount.toFixed(2));
    }
  }
];

/** 矩阵红字数：按「字段存在不一致」计（含已处理的历史差异），与顶部「差异率」只数待处理状态是两套口径，文案必须写明 */
const diffCount = computed(() => props.invoices.filter(i => matchResult(i).hasDiff).length);
</script>

<template>
  <div class="tm-wrap">
    <NDataTable
      :ref="setTableA"
      size="small"
      :bordered="false"
      :columns="listColumns"
      :data="props.invoices"
      :row-key="(r: Invoice) => r.id"
      :pagination="paginationA"
      :scroll-x="1900"
    />

    <!-- 20261226-chenweihua：比对口径由整块说明文字收成矩阵上方的问号悬停提示，不再占版面 -->
    <div class="tm-head">
      <PvHelpTip>
        比对口径：数量对「收货单」，单价与税率对「PO」；应计含税 = 收货数量 × PO 单价 × (1 + PO 税率)， 差额 =
        发票含税金额 − 应计含税金额（万元）。三处任一不一致即判差异，存在差异（含已处理）的发票共 {{ diffCount }} /
        {{ invoices.length }} 张；当前待处理差异数以顶部「差异率」指标为准。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTableB"
      size="small"
      :bordered="false"
      :columns="matrixColumns"
      :data="props.invoices"
      :row-key="(r: Invoice) => r.id"
      :pagination="paginationB"
      :scroll-x="1800"
    />

    <NModal
      :show="diffShow"
      preset="card"
      class="tm-modal"
      :title="`差异处理 · ${diffInvoice?.invoiceNo ?? ''}`"
      @update:show="(v: boolean) => (diffShow = v)"
    >
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="处理动作">
          <NSelect
            :value="diffForm.action"
            :options="diffActionOptions"
            @update:value="(v: string | number | null) => (diffForm.action = (v as DiffAction) ?? 'post')"
          />
        </NFormItem>
        <NFormItem label="处理人">
          <NInput
            :value="diffForm.handler"
            placeholder="请填写处理人"
            @update:value="(v: string) => (diffForm.handler = v)"
          />
        </NFormItem>
        <NFormItem label="处理说明">
          <NInput
            :value="diffForm.remark"
            type="textarea"
            :rows="2"
            placeholder="说明差异原因与后续动作，会随处理人、处理时间一起留痕"
            @update:value="(v: string) => (diffForm.remark = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="diffShow = false">取消</NButton>
          <NButton type="primary" @click="submitDiff">提交处理</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.tm-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* 20261226-chenweihua：比对口径问号靠右，单行占位 */
.tm-head {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}
:deep(.tm-inv) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.tm-dup) {
  font-size: 13px;
  font-weight: 700;
  color: var(--pv-error);
}
:deep(.tm-partner) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.tm-num) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.tm-diff) {
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--pv-error);
}
:deep(.tm-ok) {
  font-size: 12px;
  color: var(--pv-success);
}
:deep(.tm-none),
:deep(.tm-trace) {
  font-size: 12px;
  color: var(--pv-faint);
}
:deep(.tm-status) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
}
:deep(.tm-status.st-pending) {
  color: var(--pv-warning);
}
:deep(.tm-status.st-diff) {
  color: var(--pv-error);
}
:deep(.tm-status.st-paid) {
  color: var(--pv-success);
}
.tm-modal {
  width: 520px;
}
</style>
