<script setup lang="ts">
// 20261114-chenweihua：付款申请与审批轨迹（提交 → 财务复核 → 付款确认）。
// 依赖：demo/settlement(付款申请/复核/确认动作与状态字典)、naive-ui。被依赖：reconciliation 演示页。
// 约束：审批轨迹只由数据层动作追加，组件不手工改状态；未批准的申请不允许付款（按钮与数据层双重拦截）。
import { type ComponentPublicInstance, type VNode, computed, h, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NInput, NSelect, NSpace } from 'naive-ui';
import {
  applyPayment,
  approvePayment,
  confirmPayment,
  partnerName,
  paymentMethodLabel,
  paymentPlanOf,
  paymentStatusLabel,
  sdb
} from '../demo/settlement';
import type { Invoice, PaymentMethod, PaymentRequest } from '../demo/settlement';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import { useFitPageSize } from './useFitPageSize';

const props = defineProps<{ invoices: Invoice[] }>();

const modalShow = ref(false);
const modalKind = ref<'apply' | 'review' | 'confirm'>('apply');
const currentInvoice = ref<Invoice | null>(null);
const currentRequest = ref<PaymentRequest | null>(null);
const method = ref<PaymentMethod>('cash');
const opinion = ref('');

const methodOptions = Object.entries(paymentMethodLabel).map(([value, label]) => ({ label, value }));

/** 可申请付款的发票：已挂账、未被补票挂起、无在途申请（口径取自数据层付款计划） */
const applicable = computed(() => props.invoices.filter(i => paymentPlanOf(i).status === 'unpaid'));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 5 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 5,
  count: () => applicable.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};

const requestRows = computed(() => {
  const ids = new Set(props.invoices.map(i => i.id));
  return sdb.payments.filter(p => ids.has(p.invoiceId));
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 8,
  count: () => requestRows.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};

function invoiceNoOf(id: string): string {
  return props.invoices.find(i => i.id === id)?.invoiceNo ?? id;
}

function openApply(inv: Invoice): void {
  currentInvoice.value = inv;
  currentRequest.value = null;
  method.value = 'cash';
  opinion.value = '';
  modalKind.value = 'apply';
  modalShow.value = true;
}

function openReview(req: PaymentRequest): void {
  currentRequest.value = req;
  currentInvoice.value = null;
  opinion.value = '';
  modalKind.value = 'review';
  modalShow.value = true;
}

function openConfirm(req: PaymentRequest): void {
  currentRequest.value = req;
  currentInvoice.value = null;
  opinion.value = '';
  modalKind.value = 'confirm';
  modalShow.value = true;
}

const modalTitle = computed(() => {
  if (modalKind.value === 'apply') return `申请付款 · ${currentInvoice.value?.invoiceNo ?? ''}`;
  if (modalKind.value === 'review')
    return `财务复核 · ${currentRequest.value ? invoiceNoOf(currentRequest.value.invoiceId) : ''}`;
  return `付款确认 · ${currentRequest.value ? invoiceNoOf(currentRequest.value.invoiceId) : ''}`;
});

async function submitModal(): Promise<void> {
  if (modalKind.value === 'apply') {
    const inv = currentInvoice.value;
    if (!inv) return;
    const ok = await applyPayment(inv.id, { method: method.value, remark: opinion.value });
    if (ok) modalShow.value = false;
    return;
  }
  const req = currentRequest.value;
  if (!req) return;
  const ok =
    modalKind.value === 'review'
      ? await approvePayment(req.id, opinion.value)
      : await confirmPayment(req.id, opinion.value);
  if (ok) modalShow.value = false;
}

/** 审批轨迹：申请 → 财务复核 → 付款确认，每步留人、留时间、留意见 */
function trailNode(req: PaymentRequest): VNode {
  return h(
    'div',
    { class: 'pa-trail' },
    req.trail.map(t =>
      h('div', { class: 'pa-step', key: `${req.id}-${t.stage}` }, [
        h('span', { class: 'pa-stage' }, t.stage),
        h('span', { class: 'pa-op' }, t.operator),
        h('span', { class: 'pa-at' }, t.at),
        h('span', { class: 'pa-opinion' }, t.opinion)
      ])
    )
  );
}

/** 可申请付款的发票列：口径同样取自数据层付款计划 */
const applicableColumns: DataTableColumns<Invoice> = [
  {
    title: '发票号',
    key: 'invoiceNo',
    minWidth: 140,
    render: i => h('span', { class: 'pa-inv' }, i.invoiceNo)
  },
  {
    title: '伙伴',
    key: 'partnerId',
    width: 110,
    render: i => h('span', { class: 'pa-partner' }, partnerName(i.partnerId))
  },
  {
    title: '净额（万）',
    key: 'net',
    width: 110,
    render: i => h('span', { class: 'pa-amount' }, paymentPlanOf(i).netAmount.toFixed(2))
  },
  { title: '到期日', key: 'dueDate', width: 110, render: i => paymentPlanOf(i).dueDate },
  {
    title: '操作',
    key: 'act',
    width: 110,
    render: i =>
      h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openApply(i) }, () => '申请付款')
  }
];

/** 展开行渲染配置放在脚本里，模板只做绑定 */
const expandable = {
  type: 'expand' as const,
  renderRow: (p: PaymentRequest) => trailNode(p)
};

const columns: DataTableColumns<PaymentRequest> = [
  {
    title: '发票号',
    key: 'invoiceId',
    minWidth: 140,
    render: p => h('span', { class: 'pa-inv' }, invoiceNoOf(p.invoiceId))
  },
  {
    title: '伙伴',
    key: 'partnerId',
    width: 110,
    render: p => h('span', { class: 'pa-partner' }, partnerName(p.partnerId))
  },
  {
    title: '付款金额（万）',
    key: 'amount',
    width: 120,
    render: p => h('span', { class: 'pa-amount' }, p.amount.toFixed(2))
  },
  {
    title: '付款方式',
    key: 'method',
    width: 110,
    render: p => h('span', { class: 'pa-num' }, paymentMethodLabel[p.method])
  },
  {
    title: '申请状态',
    key: 'status',
    width: 100,
    render: p => h('span', { class: `pa-status st-${p.status}` }, paymentStatusLabel[p.status])
  },
  { title: '申请人', key: 'appliedBy', width: 110 },
  { title: '申请时间', key: 'appliedAt', width: 110 },
  {
    title: '操作',
    key: 'act',
    width: 190,
    fixed: 'right',
    render: p =>
      h(NSpace, { size: 4 }, () => {
        const acts: VNode[] = [];
        if (p.status === 'approving') {
          acts.push(
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openReview(p) },
              () => '财务复核'
            )
          );
          acts.push(h(NButton, { size: 'tiny', quaternary: true, disabled: true }, () => '付款确认'));
        } else if (p.status === 'approved') {
          acts.push(
            h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openConfirm(p) },
              () => '付款确认'
            )
          );
        } else {
          acts.push(h('span', { class: 'pa-done' }, '已完结'));
        }
        return acts;
      })
  }
];
</script>

<template>
  <div class="pa-wrap">
    <section class="pa-block">
      <!-- 20261226-chenweihua：口径说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="pa-head">
        <h4 class="pa-title">可申请付款（已挂账且未被挂起）</h4>
        <PvHelpTip>
          补票挂账的发票不进入可申请列表：补票完成前付款会付超。申请提交后进入审批中，未批准不可付款。
        </PvHelpTip>
      </div>
      <NDataTable
        :ref="setTableA"
        size="small"
        :bordered="false"
        :columns="applicableColumns"
        :data="applicable"
        :row-key="(r: Invoice) => r.id"
        :pagination="paginationA"
      />
    </section>

    <section class="pa-block">
      <!-- 20261226-chenweihua：口径说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="pa-head">
        <h4 class="pa-title">付款申请与审批轨迹</h4>
        <PvHelpTip>展开行可见每一步的处理人、处理时间与意见；审批轨迹只能由动作函数追加，不可手工编辑。</PvHelpTip>
      </div>
      <NDataTable
        :ref="setTableB"
        size="small"
        :bordered="false"
        :columns="columns"
        :data="requestRows"
        :row-key="(r: PaymentRequest) => r.id"
        :pagination="paginationB"
        :expandable="expandable"
      />
    </section>

    <NModal
      :show="modalShow"
      preset="card"
      class="pa-modal"
      :title="modalTitle"
      @update:show="(v: boolean) => (modalShow = v)"
    >
      <NSpace vertical :size="12">
        <div v-if="modalKind === 'apply'" class="pa-field">
          <span class="pa-label">付款方式</span>
          <NSelect
            :value="method"
            :options="methodOptions"
            size="small"
            class="pa-select"
            @update:value="(v: string | number | null) => (method = (v as PaymentMethod) ?? 'cash')"
          />
        </div>
        <div class="pa-field">
          <span class="pa-label">{{ modalKind === 'apply' ? '申请说明' : '处理意见' }}</span>
          <NInput
            :value="opinion"
            type="textarea"
            :rows="2"
            size="small"
            placeholder="请填写处理意见，意见会写入审批轨迹"
            @update:value="(v: string) => (opinion = v)"
          />
        </div>
      </NSpace>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submitModal">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.pa-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.pa-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
/* 20261226-chenweihua：标题与问号提示同一行，替代原整块口径说明文字 */
.pa-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.pa-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.pa-inv) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.pa-partner) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.pa-num) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.pa-amount) {
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--pv-primary);
}
:deep(.pa-status) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
}
:deep(.pa-status.st-paid) {
  color: var(--pv-success);
}
:deep(.pa-status.st-approving) {
  color: var(--pv-primary);
}
:deep(.pa-status.st-approved) {
  color: var(--pv-warning);
}
:deep(.pa-done) {
  font-size: 12px;
  color: var(--pv-faint);
}
.pa-trail {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 6px 0;
}
.pa-step {
  display: flex;
  gap: 10px;
  align-items: baseline;
  font-size: 12px;
}
.pa-stage {
  flex: 0 0 auto;
  min-width: 56px;
  font-weight: 600;
  color: var(--pv-primary);
}
.pa-op {
  flex: 0 0 auto;
  color: var(--pv-text-2);
}
.pa-at {
  flex: 0 0 auto;
  color: var(--pv-faint);
}
.pa-opinion {
  color: var(--pv-muted);
}
.pa-field {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}
.pa-label {
  flex: 0 0 auto;
  width: 72px;
  font-size: 13px;
  color: var(--pv-text-2);
}
.pa-select {
  width: 200px;
}
.pa-modal {
  width: 520px;
}
</style>
