<script setup lang="ts">
// 20261114-chenweihua：付款计划（账期到期日、抵扣项、净额、付款状态）。
// 依赖：demo/settlement(付款计划口径与抵扣动作)、demo/store(伙伴主档)、naive-ui。被依赖：reconciliation 演示页。
// 约束：到期日、抵扣合计、净额一律取数据层 paymentPlanOf，组件不重算账期；抵扣调整只走 updateDeductions。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NInputNumber, NModal, NSpace } from 'naive-ui';
import { deductionTypeLabel, partnerName, paymentPlanOf, planStatusLabel, updateDeductions } from '../demo/settlement';
import type { Deduction, Invoice } from '../demo/settlement';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const props = defineProps<{ invoices: Invoice[] }>();

const editShow = ref(false);
const editInvoice = ref<Invoice | null>(null);
const editForm = ref<Record<Deduction['type'], number>>({ rebate: 0, warranty: 0, tax: 0 });

/** 付款计划行：口径取自数据层，页面只做呈现 */
const rows = computed(() => props.invoices.filter(i => paymentPlanOf(i).status !== 'none'));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => rows.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const deductionTypes = Object.keys(deductionTypeLabel) as Deduction['type'][];

function deductionText(inv: Invoice): string {
  if (!inv.deductions.length) return '无';
  return inv.deductions.map(d => `${deductionTypeLabel[d.type]} ${d.amount.toFixed(2)}`).join(' / ');
}

const columns: DataTableColumns<Invoice> = [
  {
    title: '发票号',
    key: 'invoiceNo',
    minWidth: 140,
    render: i => h('span', { class: 'pp-inv' }, i.invoiceNo)
  },
  {
    title: '伙伴',
    key: 'partnerId',
    width: 110,
    render: i => h('span', { class: 'pp-partner' }, partnerName(i.partnerId))
  },
  { title: '账期（天）', key: 'termDays', width: 90, render: i => paymentPlanOf(i).termDays },
  { title: '到期日', key: 'dueDate', width: 110, render: i => paymentPlanOf(i).dueDate },
  {
    title: '距到期（天）',
    key: 'daysToDue',
    width: 100,
    render: i => {
      const p = paymentPlanOf(i);
      const text = p.daysToDue < 0 ? `逾期 ${Math.abs(p.daysToDue)} 天` : `${p.daysToDue} 天`;
      return h('span', { class: p.overdue ? 'pp-overdue' : 'pp-num' }, text);
    }
  },
  {
    title: '含税应付（万）',
    key: 'grossAmount',
    width: 115,
    render: i => h('span', { class: 'pp-num' }, paymentPlanOf(i).grossAmount.toFixed(2))
  },
  {
    title: '抵扣项',
    key: 'deductions',
    minWidth: 180,
    render: i => h('span', { class: 'pp-note' }, deductionText(i))
  },
  {
    title: '抵扣合计（万）',
    key: 'deductionTotal',
    width: 115,
    render: i => h('span', { class: 'pp-num' }, paymentPlanOf(i).deductionTotal.toFixed(2))
  },
  {
    title: '净额（万）',
    key: 'netAmount',
    width: 110,
    render: i => h('span', { class: 'pp-net' }, paymentPlanOf(i).netAmount.toFixed(2))
  },
  {
    title: '付款状态',
    key: 'status',
    width: 100,
    render: i => {
      const p = paymentPlanOf(i);
      return h('span', { class: `pp-status st-${p.status}` }, planStatusLabel[p.status]);
    }
  },
  {
    title: '操作',
    key: 'act',
    width: 110,
    fixed: 'right',
    render: i =>
      h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(i) }, () => '调整抵扣')
  }
];

function openEdit(inv: Invoice): void {
  editInvoice.value = inv;
  const form: Record<Deduction['type'], number> = { rebate: 0, warranty: 0, tax: 0 };
  inv.deductions.forEach(d => {
    form[d.type] = d.amount;
  });
  editForm.value = form;
  editShow.value = true;
}

function setDeduction(type: Deduction['type'], value: number | null): void {
  editForm.value = { ...editForm.value, [type]: value ?? 0 };
}

async function saveDeduction(): Promise<void> {
  const inv = editInvoice.value;
  if (!inv) return;
  const form = editForm.value;
  const list: Deduction[] = [];
  (Object.keys(form) as Deduction['type'][]).forEach(type => {
    const amount = Number(form[type] || 0);
    if (amount > 0) list.push({ type, amount, note: deductionTypeLabel[type] });
  });
  const ok = await updateDeductions(inv.id, list);
  if (ok) editShow.value = false;
}
</script>

<template>
  <div class="pp-wrap">
    <!-- 20261226-chenweihua：付款计划口径由整块说明文字收成问号悬停提示，不再占版面 -->
    <div class="pp-head">
      <PvHelpTip>
        到期日 = 开票日 + 账期天数；净额 = 含税应付 − 抵扣合计（返利抵扣 / 质保金 /
        代扣税费）。只有已挂账的发票进入付款计划。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :row-key="(r: Invoice) => r.id"
      :pagination="pagination"
      :scroll-x="1500"
    />

    <NModal
      :show="editShow"
      preset="card"
      class="pp-modal"
      :title="`调整抵扣项 · ${editInvoice?.invoiceNo ?? ''}`"
      @update:show="(v: boolean) => (editShow = v)"
    >
      <NSpace vertical :size="12">
        <div v-for="type in deductionTypes" :key="type" class="pp-edit-row">
          <span class="pp-edit-label">{{ deductionTypeLabel[type] }}（万元）</span>
          <NInputNumber
            :value="editForm[type]"
            :min="0"
            :step="0.1"
            size="small"
            class="pp-edit-input"
            @update:value="(v: number | null) => setDeduction(type, v)"
          />
        </div>
      </NSpace>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="editShow = false">取消</NButton>
          <NButton type="primary" @click="saveDeduction">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.pp-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* 20261226-chenweihua：付款计划口径问号靠右，单行占位 */
.pp-head {
  display: flex;
  justify-content: flex-end;
  align-items: center;
}
:deep(.pp-inv) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.pp-partner) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.pp-num) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.pp-note) {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.pp-net) {
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--pv-primary);
}
:deep(.pp-overdue) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-error);
}
:deep(.pp-status) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
}
:deep(.pp-status.st-paid) {
  color: var(--pv-success);
}
:deep(.pp-status.st-approving) {
  color: var(--pv-primary);
}
:deep(.pp-status.st-suspended) {
  color: var(--pv-warning);
}
.pp-edit-row {
  display: flex;
  gap: 12px;
  align-items: center;
}
.pp-edit-label {
  width: 110px;
  font-size: 13px;
  color: var(--pv-text-2);
}
.pp-edit-input {
  width: 180px;
}
.pp-modal {
  width: 460px;
}
</style>
