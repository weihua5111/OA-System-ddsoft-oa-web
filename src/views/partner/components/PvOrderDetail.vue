<script setup lang="ts">
// 20261114-chenweihua：采购订单详情抽屉（订单行 + 交付里程碑 + ASN 到货 + 质检结论 + 变更记录与审批）。
// 依赖：naive-ui、demo/fulfillment（数据与字典）、PvDeliveryTimeline、PvQcPanel。被依赖：采购订单履约协同页。
// 约束：抽屉按 poId 自取明细，页面只传单号；数量、进度、延期天数等口径一律取数据层派生函数。
import { computed, h } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type Asn,
  type DeliveryMilestone,
  type OrderChange,
  type OrderItem,
  type PurchaseOrder,
  type QualityCheck,
  asnStatusLabel,
  asnsOfOrder,
  changeStatusLabel,
  changeTypeLabel,
  checksOfOrder,
  fdb,
  orderDelayDays,
  orderProgress,
  orderReceivedQty,
  orderStatusLabel,
  orderStatusTagType,
  orderTotalQty,
  partnerName
} from '../demo/fulfillment';
import PvDeliveryTimeline from './PvDeliveryTimeline.vue';
import PvQcPanel from './PvQcPanel.vue';

const props = defineProps<{
  show: boolean;
  /** 抽屉展示的订单号（空串表示无选中订单） */
  poId: string;
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'receive', payload: { asnId: string; qty: number }): void;
  (
    e: 'qc',
    payload: {
      asnId: string;
      checkType: string;
      result: QualityCheck['result'];
      inspectedQty: number;
      defectQty: number;
      conclusion: string;
      inspector: string;
      concession: boolean;
      concessionReason: string;
    }
  ): void;
  (e: 'review', payload: { changeId: string; approved: boolean }): void;
}>();

const order = computed<PurchaseOrder | null>(() => fdb.orders.find(o => o.id === props.poId) ?? null);
const milestones = computed<DeliveryMilestone[]>(() =>
  props.poId ? fdb.milestones.filter(m => m.poId === props.poId) : []
);
const asns = computed<Asn[]>(() => (props.poId ? asnsOfOrder(props.poId) : []));
const checks = computed<QualityCheck[]>(() => (props.poId ? checksOfOrder(props.poId) : []));
const changes = computed<OrderChange[]>(() => (props.poId ? fdb.changes.filter(c => c.poId === props.poId) : []));

/** 订单概览：进度、累计收货、逾期天数都取数据层派生 */
const summary = computed(() => {
  const po = order.value;
  if (!po) return null;
  return {
    partner: partnerName(po.partnerId),
    statusLabel: orderStatusLabel[po.status],
    statusType: orderStatusTagType[po.status],
    progress: orderProgress(po),
    received: orderReceivedQty(po.id),
    total: orderTotalQty(po),
    delayDays: orderDelayDays(po)
  };
});

const itemColumns: DataTableColumns<OrderItem> = [
  { title: '物料', key: 'product', minWidth: 140 },
  { title: 'SKU', key: 'sku', width: 140 },
  { title: '数量', key: 'qty', width: 90, render: i => String(i.qty) },
  { title: '单价(元)', key: 'unitPrice', width: 100, render: i => i.unitPrice.toFixed(2) },
  { title: '金额(万)', key: 'amount', width: 100, render: i => i.amount.toFixed(4) }
];

/** ASN 状态标签：在途 / 已到货 / 已收货 / 已拒收 四态一眼可分 */
function asnTag(a: Asn) {
  let type: 'default' | 'info' | 'success' | 'error' = 'default';
  if (a.status === 'received') type = 'success';
  else if (a.status === 'rejected') type = 'error';
  else if (a.status === 'arrived') type = 'info';
  return h(NTag, { size: 'small', type, bordered: false }, { default: () => asnStatusLabel[a.status] });
}

const asnColumns: DataTableColumns<Asn> = [
  { title: 'ASN', key: 'asnNo', width: 130 },
  { title: '发运日期', key: 'shipDate', width: 110 },
  { title: '预计到货', key: 'eta', width: 110 },
  { title: '状态', key: 'status', width: 100, render: a => asnTag(a) },
  { title: '收货数量', key: 'receivedQty', width: 100, render: a => String(a.receivedQty) },
  {
    title: '操作',
    key: 'op',
    width: 100,
    render: a =>
      a.status === 'rejected'
        ? h('span', { class: 'muted' }, '已拒收')
        : h(
            NButton,
            {
              size: 'small',
              onClick: () => emit('receive', { asnId: a.id, qty: a.items.reduce((s, i) => s + i.qty, 0) })
            },
            { default: () => '收货确认' }
          )
  }
];

/** 变更状态标签色：通过=绿、驳回=红、待批=黄 */
function changeTagType(status: OrderChange['status']): 'success' | 'error' | 'warning' {
  if (status === 'approved') return 'success';
  if (status === 'rejected') return 'error';
  return 'warning';
}

/** 小号按钮渲染器 */
function tinyBtn(label: string, onClick: () => void, primary = false) {
  return h(
    NButton,
    { size: 'tiny', quaternary: !primary, type: primary ? 'primary' : 'default', onClick },
    { default: () => label }
  );
}

const changeColumns: DataTableColumns<OrderChange> = [
  { title: '变更类型', key: 'type', width: 100, render: c => changeTypeLabel[c.type] },
  { title: '变更前', key: 'before', width: 120 },
  { title: '变更后', key: 'after', width: 120 },
  { title: '原因', key: 'reason', minWidth: 180 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: c =>
      h(
        NTag,
        { size: 'small', bordered: false, type: changeTagType(c.status) },
        { default: () => changeStatusLabel[c.status] }
      )
  },
  { title: '申请人', key: 'applicant', width: 110 },
  { title: '申请日期', key: 'appliedAt', width: 110 },
  {
    title: '操作',
    key: 'op',
    width: 140,
    render: c =>
      c.status === 'pending'
        ? h('div', { class: 'ops' }, [
            tinyBtn('通过', () => emit('review', { changeId: c.id, approved: true }), true),
            tinyBtn('驳回', () => emit('review', { changeId: c.id, approved: false }))
          ])
        : h('span', { class: 'muted' }, '已处理')
  }
];
</script>

<template>
  <NDrawer :show="show" :width="900" placement="right" @update:show="(v: boolean) => emit('update:show', v)">
    <NDrawerContent :title="order ? `订单详情 ${order.poNo}` : '订单详情'" closable>
      <div v-if="summary && order" class="head">
        <div class="head-row">
          <span class="head-partner">{{ summary.partner }}</span>
          <NTag size="small" :type="summary.statusType" :bordered="false">{{ summary.statusLabel }}</NTag>
          <NTag v-if="summary.delayDays > 0" size="small" type="error" :bordered="false">
            超期 {{ summary.delayDays }} 天
          </NTag>
        </div>
        <div class="head-grid">
          <div class="cell">
            <span class="k">下单日期</span>
            <span class="v">{{ order.orderDate }}</span>
          </div>
          <div class="cell">
            <span class="k">承诺交期</span>
            <span class="v">{{ order.promisedDate }}</span>
          </div>
          <div class="cell">
            <span class="k">实际收货</span>
            <span class="v">{{ order.receivedDate ?? '—' }}</span>
          </div>
          <div class="cell">
            <span class="k">订单金额(万)</span>
            <span class="v">{{ order.totalAmount.toFixed(4) }}</span>
          </div>
          <div class="cell">
            <span class="k">收货进度</span>
            <span class="v">
              {{ summary.received }} / {{ summary.total }}（{{ (summary.progress * 100).toFixed(0) }}%）
            </span>
          </div>
          <div class="cell">
            <span class="k">关联寻源单</span>
            <span class="v">{{ order.rfqId ?? '无（直接下单）' }}</span>
          </div>
        </div>
        <p class="head-remark">{{ order.remark }}</p>
      </div>

      <section class="sec">
        <h4 class="sec-title">订单行</h4>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="itemColumns"
          :data="order?.items ?? []"
          :row-key="(i: OrderItem) => i.sku"
        />
      </section>

      <section class="sec">
        <PvDeliveryTimeline :milestones="milestones" />
      </section>

      <section class="sec">
        <h4 class="sec-title">到货单（ASN）</h4>
        <NDataTable size="small" :bordered="false" :columns="asnColumns" :data="asns" :row-key="(a: Asn) => a.id" />
      </section>

      <section class="sec">
        <PvQcPanel :checks="checks" :asns="asns" editable @submit="(p: any) => emit('qc', p)" />
      </section>

      <section class="sec">
        <h4 class="sec-title">变更记录与审批</h4>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="changeColumns"
          :data="changes"
          :row-key="(c: OrderChange) => c.id"
        />
      </section>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.head {
  padding: 12px 14px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.head-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.head-partner {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.head-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 16px;
  margin-top: 10px;
}
.cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.k {
  font-size: 11px;
  color: var(--pv-faint);
}
.v {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.head-remark {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.sec {
  padding: 14px 0;
  border-bottom: 1px dashed var(--pv-border);
}
.sec:last-child {
  border-bottom: none;
}
.sec-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.muted {
  font-size: 12px;
  color: var(--pv-faint);
}
.ops {
  display: flex;
  gap: 2px;
}
</style>
