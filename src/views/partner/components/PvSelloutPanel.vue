<script setup lang="ts">
// 20261114-chenweihua：sell-out 终端订单面板——发货/签收/退货流转 + 越铺货异常留痕 + 新建订单实时预检。
// 校验单一口径 checkSellout；历史异常订单保留作整改对象，新单入口一律拦截。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  PENDING_SHIP_DAYS,
  type SelloutOrder,
  cdb,
  checkSellout,
  createSelloutOrder,
  isPendingOverdue,
  partnerName,
  pendingDaysOf,
  receiveOrder,
  returnOrder,
  selloutIssuesOf,
  selloutStatusLabel,
  selloutStatusTagType,
  shipOrder,
  skuOptions,
  storeOf
} from '../demo/channel';
import { pushToast } from '../demo/store';
import { useFitPageSize } from './useFitPageSize';
import PvHelpTip from './PvHelpTip.vue';

const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<'all' | 'abnormal' | 'overdue'>('all');

const partnerOptions = computed(() =>
  [...new Set(cdb.stores.map(s => s.partnerId))].map(id => ({ label: partnerName(id), value: id }))
);
const statusOptions = Object.entries(selloutStatusLabel).map(([value, label]) => ({ label, value }));

const filteredOrders = computed(() =>
  cdb.orders.filter(o => {
    if (partnerFilter.value && o.partnerId !== partnerFilter.value) return false;
    if (statusFilter.value && o.status !== statusFilter.value) return false;
    if (specialFilter.value === 'abnormal' && !selloutIssuesOf(o).length) return false;
    if (specialFilter.value === 'overdue' && !isPendingOverdue(o)) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    const store = storeOf(o.storeId);
    return (
      o.orderNo.toLowerCase().includes(k) ||
      o.sku.toLowerCase().includes(k) ||
      (store ? store.name.toLowerCase().includes(k) : false) ||
      partnerName(o.partnerId).toLowerCase().includes(k)
    );
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filteredOrders.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

function tinyBtn(label: string, onClick: () => void, primary = false) {
  return h(
    NButton,
    { size: 'tiny', quaternary: !primary, type: primary ? 'primary' : 'default', onClick },
    { default: () => label }
  );
}

// 退货弹窗
const modalStyle = { width: '480px' };
const createStyle = { width: '560px' };
const returnTarget = ref<SelloutOrder | null>(null);
const returnReason = ref('');

function openReturn(o: SelloutOrder): void {
  returnTarget.value = o;
  returnReason.value = '';
}
async function submitReturn(): Promise<void> {
  if (!returnTarget.value) return;
  const ok = await returnOrder(returnTarget.value.id, returnReason.value);
  if (ok) returnTarget.value = null;
}

// 新建订单（联动 + 实时预检）
const showCreate = ref(false);
const form = reactive({
  partnerId: '',
  storeId: '',
  line: '',
  sku: '',
  qty: 10 as number | null,
  unitPrice: null as number | null
});

const createPartnerOptions = partnerOptions;
const createStoreOptions = computed(() =>
  cdb.stores
    .filter(s => s.partnerId === form.partnerId && s.status === 'active')
    .map(s => ({ label: `${s.storeNo} ${s.name}（${s.city}）`, value: s.id }))
);
const createLineOptions = computed(() => (storeOf(form.storeId)?.lines ?? []).map(l => ({ label: l, value: l })));
const createSkuOptions = computed(() => skuOptions().filter(x => x.line === form.line));

function onFormPartner(v: string | null): void {
  form.partnerId = v ?? '';
  form.storeId = '';
  form.line = '';
  form.sku = '';
}
function onFormStore(v: string | null): void {
  form.storeId = v ?? '';
  form.line = '';
  form.sku = '';
}
function onFormLine(v: string | null): void {
  form.line = v ?? '';
  form.sku = '';
}

const amountWan = computed(() =>
  form.qty && form.unitPrice ? Number(((form.qty * form.unitPrice) / 10000).toFixed(2)) : 0
);

// 预检与下单共用 checkSellout，界面提示和入口拦截永远同一口径
const precheck = computed(() => {
  if (!form.partnerId || !form.storeId || !form.line) return null;
  return checkSellout({
    partnerId: form.partnerId,
    storeId: form.storeId,
    line: form.line,
    sku: form.sku || undefined,
    qty: form.qty ?? undefined,
    amount: amountWan.value || undefined
  });
});

function openCreate(): void {
  form.partnerId = '';
  form.storeId = '';
  form.line = '';
  form.sku = '';
  form.qty = 10;
  form.unitPrice = null;
  showCreate.value = true;
}
async function submitCreate(): Promise<void> {
  if (!form.sku || !form.qty || !form.unitPrice) {
    pushToast('warning', '请完整选择 SKU 并填写数量与单价');
    return;
  }
  const ok = await createSelloutOrder({
    partnerId: form.partnerId,
    storeId: form.storeId,
    sku: form.sku,
    line: form.line,
    qty: form.qty,
    amount: amountWan.value
  });
  if (ok) showCreate.value = false;
}

// 表格
const columns: DataTableColumns<SelloutOrder> = [
  {
    title: '订单号 / 日期',
    key: 'orderNo',
    minWidth: 150,
    render: o => h('div', { class: 'p-name' }, [h('div', o.orderNo), h('div', { class: 'p-sub' }, o.orderDate)])
  },
  { title: '伙伴', key: 'partnerId', width: 110, render: o => partnerName(o.partnerId) },
  {
    title: '终端门店',
    key: 'storeId',
    minWidth: 150,
    render: o => {
      const s = storeOf(o.storeId);
      return s ? `${s.storeNo} ${s.name}` : o.storeId;
    }
  },
  {
    title: 'SKU / 产品线',
    key: 'sku',
    minWidth: 130,
    render: o => h('div', { class: 'p-name' }, [h('div', o.sku), h('div', { class: 'p-sub' }, o.line)])
  },
  { title: '数量', key: 'qty', width: 70, render: o => h('span', { class: 'num' }, o.qty) },
  { title: '金额(万)', key: 'amount', width: 90, render: o => h('span', { class: 'num' }, o.amount) },
  {
    title: '状态',
    key: 'status',
    width: 130,
    render: o => {
      const overdue = isPendingOverdue(o);
      return h('div', { class: 'status-cell' }, [
        h(
          NTag,
          { size: 'small', type: selloutStatusTagType[o.status], bordered: false },
          () => selloutStatusLabel[o.status]
        ),
        o.status === 'pending'
          ? h(
              'span',
              { class: overdue ? 'p-sub danger-text' : 'p-sub' },
              `已等 ${pendingDaysOf(o)} 天${overdue ? '·超时' : ''}`
            )
          : null,
        o.returnReason ? h('span', { class: 'p-sub' }, o.returnReason) : null
      ]);
    }
  },
  {
    title: '铺货校验',
    key: 'issues',
    minWidth: 150,
    render: o => {
      const issues = selloutIssuesOf(o);
      if (!issues.length) return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '通过');
      return h(
        'div',
        { class: 'issue-cell' },
        issues.map(t => h(NTag, { size: 'small', type: 'error', bordered: false }, () => t))
      );
    }
  },
  {
    title: '操作',
    key: 'op',
    width: 130,
    render: o =>
      h('div', { class: 'ops' }, [
        o.status === 'pending' ? tinyBtn('发货', () => shipOrder(o.id), true) : null,
        o.status === 'shipped' ? tinyBtn('签收', () => receiveOrder(o.id), true) : null,
        o.status === 'received' ? tinyBtn('退货', () => openReturn(o)) : null,
        o.status === 'returned' ? h('span', { class: 'muted' }, '已闭环') : null
      ])
  }
];

// 页面 Alert / 指标卡联动
function showAbnormal(): void {
  specialFilter.value = 'abnormal';
  statusFilter.value = null;
  keyword.value = '';
}
function showOverdue(): void {
  specialFilter.value = 'overdue';
  statusFilter.value = null;
  keyword.value = '';
}
function focusPartner(pid: string): void {
  partnerFilter.value = pid;
  specialFilter.value = 'all';
  keyword.value = '';
}
defineExpose({ showAbnormal, showOverdue, focusPartner, openCreate });
</script>

<template>
  <section class="panel">
    <div class="head">
      <!-- 20261226-chenweihua：口径说明收进标题后的问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">sell-out 终端订单（{{ filteredOrders.length }} / {{ cdb.orders.length }} 笔）</h3>
        <PvHelpTip>
          下单必须落在「伙伴名下营业中门店 + 已铺产品线 + 价盘内 SKU」；历史越铺货订单保留留痕作整改对象。 待发货超过
          {{ PENDING_SHIP_DAYS }} 天标超时；退货必填原因，动销与退货率同步更新。
        </PvHelpTip>
      </div>
      <NButton type="primary" @click="openCreate">＋ 新建终端订单</NButton>
    </div>
    <div class="toolbar">
      <NInput
        :value="keyword"
        placeholder="搜索订单号 / SKU / 门店 / 伙伴"
        clearable
        class="kw"
        @update:value="(v: string) => (keyword = v)"
      />
      <NSelect
        :value="partnerFilter"
        :options="partnerOptions"
        placeholder="伙伴"
        clearable
        filterable
        class="sel"
        @update:value="(v: string | null) => (partnerFilter = v)"
      />
      <NSelect
        :value="statusFilter"
        :options="statusOptions"
        placeholder="状态"
        clearable
        class="sel-s"
        @update:value="(v: string | null) => (statusFilter = v)"
      />
      <NSelect
        :value="specialFilter === 'all' ? null : specialFilter"
        :options="[
          { label: '仅铺货异常', value: 'abnormal' },
          { label: '仅待发货超时', value: 'overdue' }
        ]"
        placeholder="专项"
        clearable
        class="sel-s"
        @update:value="(v: string | null) => (specialFilter = (v as 'all' | 'abnormal' | 'overdue') ?? 'all')"
      />
    </div>
    <NDataTable
      :ref="setTable"
      size="small"
      :bordered="false"
      striped
      :columns="columns"
      :data="filteredOrders"
      :row-key="(o: SelloutOrder) => o.id"
      :pagination="pagination"
      :scroll-x="1300"
      :max-height="440"
    />

    <NModal
      :show="!!returnTarget"
      preset="card"
      title="订单退货"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) returnTarget = null;
        }
      "
    >
      <template v-if="returnTarget">
        <p class="modal-info">
          {{ returnTarget.orderNo }}（{{ partnerName(returnTarget.partnerId) }} · {{ returnTarget.sku }} ·
          {{ returnTarget.amount }} 万）。退货后该笔计入退货额，动销与退货率同步更新。
        </p>
        <NInput
          :value="returnReason"
          type="textarea"
          placeholder="退货原因（必填，动销口径要能追溯）"
          :rows="3"
          @update:value="(v: string) => (returnReason = v)"
        />
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="returnTarget = null">取消</NButton>
          <NButton type="error" @click="submitReturn">确定退货</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="showCreate"
      preset="card"
      title="新建终端订单（实时预检）"
      :style="createStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (showCreate = v)"
    >
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="伙伴">
          <NSelect
            :value="form.partnerId || null"
            :options="createPartnerOptions"
            placeholder="选择伙伴"
            filterable
            @update:value="onFormPartner"
          />
        </NFormItem>
        <NFormItem label="终端门店">
          <NSelect
            :value="form.storeId || null"
            :options="createStoreOptions"
            placeholder="仅显示该伙伴营业中门店"
            :disabled="!form.partnerId"
            @update:value="onFormStore"
          />
        </NFormItem>
        <NFormItem label="产品线">
          <NSelect
            :value="form.line || null"
            :options="createLineOptions"
            placeholder="仅显示该门店已铺产品线"
            :disabled="!form.storeId"
            @update:value="onFormLine"
          />
        </NFormItem>
        <NFormItem label="SKU">
          <NSelect
            :value="form.sku || null"
            :options="createSkuOptions"
            placeholder="价盘内 SKU（按产品线过滤）"
            :disabled="!form.line"
            @update:value="(v: string | null) => (form.sku = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="数量（件）">
          <NInputNumber
            :value="form.qty"
            :min="1"
            class="num-input"
            @update:value="(v: number | null) => (form.qty = v)"
          />
        </NFormItem>
        <NFormItem label="单价（元/件）">
          <NInputNumber
            :value="form.unitPrice"
            :min="0"
            class="num-input"
            placeholder="金额自动折算为万元"
            @update:value="(v: number | null) => (form.unitPrice = v)"
          />
        </NFormItem>
        <NFormItem label="金额（万）">
          <span class="num amount-preview">{{ amountWan }}</span>
        </NFormItem>
      </NForm>
      <NAlert v-if="precheck === null" type="info" :bordered="false">
        请先选择伙伴、门店与产品线，预检通过后才能下单。
      </NAlert>
      <NAlert v-else-if="precheck.length" type="warning" title="预检未通过" :bordered="false">
        {{ precheck.join('；') }}
      </NAlert>
      <NAlert v-else type="success" :bordered="false">
        预检通过：门店营业中、产品线已铺货、SKU 在价盘内，可以下单。
      </NAlert>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCreate = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">提交订单</NButton>
        </NSpace>
      </template>
    </NModal>
  </section>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.toolbar {
  display: flex;
  gap: 8px;
  margin: 10px 0;
}
.kw {
  width: 260px;
}
.sel {
  width: 170px;
}
.sel-s {
  width: 150px;
}
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.num-input {
  width: 100%;
}
.amount-preview {
  font-weight: 600;
  color: var(--pv-primary);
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
:deep(.danger-text) {
  color: var(--pv-error);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.status-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: flex-start;
}
:deep(.issue-cell) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
:deep(.muted) {
  color: var(--pv-faint);
}
:deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
</style>
