<script setup lang="ts">
/**
 * 订单详情 · 已通过分支的 11 个页签
 *
 * 20261029-chenweihua：原型《订单详情_已通过_》是一张带页签的完整版式 ——
 * 概况信息 / 跟进记录 / 任务记录 / 产品记录 / 工单记录 / 回款记录 /
 * 发票记录 / 退款记录 / 费用记录 / 相关附件 / 操作日志。
 * 十一个页签的表格骨架一样（标题 + 工具栏 + 表格 + 底栏），所以表格走
 * OrderTablePanel，页签只提供列与数据。
 *
 * 20261029-chenweihua：页签拆到本文件后 index.vue 才压得回 500 行以内 ——
 * 页签里的按钮与列定义挤在一起会占掉大半页。
 */
import { computed, ref } from 'vue';
import { NAlert, NButton, NDatePicker, NTabPane, NTabs } from 'naive-ui';
import type {
  CrmApproval,
  CrmApprovalFlow,
  CrmAttachment,
  CrmExpense,
  CrmFollowup,
  CrmInvoice,
  CrmOrder,
  CrmPayment,
  CrmPaymentPlan,
  CrmRefund,
  CrmTask,
  CrmWorkOrder
} from '@/types/api/crms';
import { formatCrmAmount } from '@/views/crms/utils/format';
import {
  buildInvoiceColumns,
  buildOrderActionLogColumns,
  buildOrderAttachmentColumns,
  buildOrderExpenseColumns,
  buildPaymentColumns,
  buildProductColumns,
  buildRefundColumns,
  buildWorkOrderColumns
} from '../detailColumns';
import type { CrmOrderActionLogRow } from '../detailColumns';
import type { OrderDetailActions } from '../detailTypes';
import OrderOverviewPanel from './OrderOverviewPanel.vue';
import OrderTablePanel from './OrderTablePanel.vue';
import OrderTaskPanel from './OrderTaskPanel.vue';
import OrderTimelinePanel from './OrderTimelinePanel.vue';

interface Props {
  /** 订单 */
  order: CrmOrder | null;
  /** 回款计划 */
  plans: CrmPaymentPlan[];
  /** 跟进记录 */
  followups: CrmFollowup[];
  /** 审批记录 */
  approval: CrmApproval | null;
  /** 审批动作轨迹（BP-04） */
  flow: CrmApprovalFlow[];
  /** 任务 */
  tasks: CrmTask[];
  /** 工单 */
  workOrders: CrmWorkOrder[];
  /** 回款单 */
  payments: CrmPayment[];
  /** 发票 */
  invoices: CrmInvoice[];
  /** 退款单 */
  refunds: CrmRefund[];
  /** 费用 */
  expenses: CrmExpense[];
  /** 附件 */
  attachments: CrmAttachment[];
  /** 当前页签 */
  activeTab: string;
  /** 页签数据加载中 */
  tabLoading?: boolean;
  /** 动作回调 */
  actions: OrderDetailActions;
}

const props = withDefaults(defineProps<Props>(), { tabLoading: false });

const emit = defineEmits<{
  'update:activeTab': [value: string];
  /** 切页签时拉数据 */
  tabChange: [value: string];
}>();

/** 操作日志：后端本轮没有接口，列位留着 */
const logRows = ref<CrmOrderActionLogRow[]>([]);

/** 操作日志的时间范围 */
const logRange = ref<[string, string] | null>(null);

/** 各表勾选中的行（底栏的「删除」按这些行走） */
const selectedWorkOrders = ref<CrmWorkOrder[]>([]);
const selectedInvoices = ref<CrmInvoice[]>([]);
const selectedRefunds = ref<CrmRefund[]>([]);
const selectedExpenses = ref<CrmExpense[]>([]);

/** 产品记录页签的汇总（原型：产品总数量 / 产品总金额 / 整单折扣 / 产品总金额） */
const productSummary = computed(() => {
  const list = props.order?.products ?? [];
  const totalQuantity = list.reduce((sum, item) => sum + (item.quantity ?? 0), 0);
  const totalAmount = list.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const money = `¥ ${formatCrmAmount(totalAmount)}`;
  return [
    { label: '产品总数量：', value: `${totalQuantity}个` },
    { label: '产品总金额：', value: money },
    { label: '整单折扣：', value: '—' },
    { label: '产品总金额：', value: money }
  ];
});

/** 回款记录页签的汇总（原型：回款金额：/ 逾期回款金额：/ 计划回款金额：） */
const paymentSummary = computed(() => {
  const amount = props.order?.amount ?? 0;
  const paid = props.order?.paidAmount ?? 0;
  const overdue = props.plans
    .filter(item => item.status === 'overdue')
    .reduce((sum, item) => sum + (item.planAmount - item.receivedAmount), 0);
  const planned = props.plans.reduce((sum, item) => sum + (item.planAmount ?? 0), 0);
  return [
    { label: '回款金额：', value: `¥ ${formatCrmAmount(amount - paid)}` },
    { label: '逾期回款金额：', value: `¥ ${formatCrmAmount(overdue)}` },
    { label: '计划回款金额：', value: `¥ ${formatCrmAmount(planned)}` }
  ];
});

/** 发票记录页签的汇总 */
const invoiceSummary = computed(() => {
  const amount = props.order?.amount ?? 0;
  const invoiced = props.order?.invoicedAmount ?? 0;
  return [{ label: '未开票金额：', value: `¥ ${formatCrmAmount(amount - invoiced)}` }];
});

/** 退款记录页签的汇总（原型有「已退款金额：」） */
const refundSummary = computed(() => {
  const total = props.refunds.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  return [{ label: '已退款金额：', value: `¥ ${formatCrmAmount(total)}` }];
});

/** 各表的列 */
const productColumns = buildProductColumns();
const workOrderColumns = buildWorkOrderColumns(
  row => props.actions.openRow('workOrder', row.id),
  row => props.actions.removeRow('workOrder', row.id)
);
const paymentColumns = buildPaymentColumns(
  row => props.actions.openRow('payment', row.id),
  row => props.actions.openRow('paymentReject', row.id)
);
const invoiceColumns = buildInvoiceColumns(
  row => props.actions.openRow('invoice', row.id),
  row => props.actions.removeRow('invoice', row.id)
);
const refundColumns = buildRefundColumns(
  row => props.actions.openRow('refund', row.id),
  row => props.actions.removeRow('refund', row.id)
);
const expenseColumns = buildOrderExpenseColumns({
  onOpen: row => props.actions.openRow('expense', row.id),
  onRemove: row => props.actions.removeRow('expense', row.id)
});
const attachmentColumns = buildOrderAttachmentColumns({
  onPreview: row => props.actions.openRow('attachment', row.id),
  onDownload: row => props.actions.openRow('attachmentDownload', row.id)
});
const actionLogColumns = buildOrderActionLogColumns();

/** 切页签 */
function handleTabChange(value: string | number | boolean): void {
  const tab = String(value);
  emit('update:activeTab', tab);
  emit('tabChange', tab);
}
</script>

<template>
  <NTabs :value="props.activeTab" type="line" size="small" @update:value="handleTabChange">
    <NTabPane name="overview" tab="概况信息">
      <OrderOverviewPanel
        :order="props.order"
        :plans="props.plans"
        :followups="props.followups"
        :approval="props.approval"
        :flow="props.flow"
        show-payment-info
        show-dynamic-toolbar
        :on-write-followup="props.actions.writeFollowup"
        :on-open-detail="props.actions.openFollowup"
        :on-open-comment="props.actions.openComment"
        :on-link-click="props.actions.linkClick"
      />
    </NTabPane>

    <NTabPane name="followup" tab="跟进记录">
      <OrderTimelinePanel :followups="props.followups" :biz-name="props.order?.orderName" :loading="props.tabLoading" />
    </NTabPane>

    <NTabPane name="task" tab="任务记录">
      <OrderTaskPanel
        :tasks="props.tasks"
        :loading="props.tabLoading"
        :on-create="props.actions.createTask"
        :on-open="task => props.actions.openTask(task.id)"
      />
    </NTabPane>

    <NTabPane name="product" tab="产品记录">
      <OrderTablePanel
        title="产品记录"
        :columns="productColumns"
        :data="props.order?.products ?? []"
        :summary="productSummary"
        :show-select="false"
      />
    </NTabPane>

    <NTabPane name="workOrder" tab="工单记录">
      <NAlert type="info" :bordered="false" size="small" class="crm-order-tabs__tip">
        工单表没有订单关联字段，工单记录按本单客户关联展示。
      </NAlert>
      <OrderTablePanel
        title="工单记录"
        :columns="workOrderColumns"
        :data="props.workOrders"
        :loading="props.tabLoading"
        @update:selected-rows="rows => (selectedWorkOrders = rows)"
      >
        <template #actions>
          <NButton size="small" type="primary" @click="props.actions.exportRecords('workOrder')">导出</NButton>
          <NButton
            size="small"
            type="primary"
            @click="
              props.actions.removeSelected(
                'workOrder',
                selectedWorkOrders.map(row => row.id)
              )
            "
          >
            删除
          </NButton>
        </template>
      </OrderTablePanel>
    </NTabPane>

    <NTabPane name="payment" tab="回款记录">
      <OrderTablePanel
        title="回款记录"
        :columns="paymentColumns"
        :data="props.payments"
        :loading="props.tabLoading"
        :summary="paymentSummary"
        :show-select="false"
      >
        <template #actions>
          <NButton size="small" type="primary" @click="props.actions.openRow('paymentPlan', '')">配置回款计划</NButton>
          <NButton size="small" type="primary" @click="props.actions.add('payment')">添加回款记录</NButton>
        </template>
      </OrderTablePanel>
    </NTabPane>

    <NTabPane name="invoice" tab="发票记录">
      <NAlert type="info" :bordered="false" size="small" class="crm-order-tabs__tip">
        原型示例：开票日期 2019-3-21、增值税专用发票。后端发票单据按订单号关联，接入后展示真实记录。
      </NAlert>
      <OrderTablePanel
        title="发票记录"
        :columns="invoiceColumns"
        :data="props.invoices"
        :loading="props.tabLoading"
        :summary="invoiceSummary"
        @update:selected-rows="rows => (selectedInvoices = rows)"
      >
        <template #actions>
          <NButton size="small" type="primary" @click="props.actions.add('invoice')">添加</NButton>
          <NButton size="small" type="primary" @click="props.actions.exportRecords('invoice')">导出</NButton>
          <NButton
            size="small"
            type="primary"
            @click="
              props.actions.removeSelected(
                'invoice',
                selectedInvoices.map(row => row.id)
              )
            "
          >
            删除
          </NButton>
        </template>
      </OrderTablePanel>
    </NTabPane>

    <NTabPane name="refund" tab="退款记录">
      <OrderTablePanel
        title="退款记录"
        :columns="refundColumns"
        :data="props.refunds"
        :loading="props.tabLoading"
        :summary="refundSummary"
        @update:selected-rows="rows => (selectedRefunds = rows)"
      >
        <template #actions>
          <NButton size="small" type="primary" @click="props.actions.add('refund')">添加</NButton>
          <NButton size="small" type="primary" @click="props.actions.exportRecords('refund')">导出</NButton>
          <NButton
            size="small"
            type="primary"
            @click="
              props.actions.removeSelected(
                'refund',
                selectedRefunds.map(row => row.id)
              )
            "
          >
            删除
          </NButton>
        </template>
      </OrderTablePanel>
    </NTabPane>

    <NTabPane name="expense" tab="费用记录">
      <NAlert type="info" :bordered="false" size="small" class="crm-order-tabs__tip">
        原型示例：费用名称 招待费用、费用类型 招待费、报销状态 未报销。后端费用单据按订单号关联。
      </NAlert>
      <OrderTablePanel
        title="费用记录"
        :columns="expenseColumns"
        :data="props.expenses"
        :loading="props.tabLoading"
        @update:selected-rows="rows => (selectedExpenses = rows)"
      >
        <template #actions>
          <NButton size="small" type="primary" @click="props.actions.add('expense')">添加</NButton>
          <NButton size="small" type="primary" @click="props.actions.exportRecords('expense')">导出</NButton>
          <NButton
            size="small"
            type="primary"
            @click="
              props.actions.removeSelected(
                'expense',
                selectedExpenses.map(row => row.id)
              )
            "
          >
            删除
          </NButton>
        </template>
      </OrderTablePanel>
    </NTabPane>

    <NTabPane name="file" tab="相关附件">
      <NAlert type="info" :bordered="false" size="small" class="crm-order-tabs__tip">
        原型示例：合同扫描件（PDF · 100KB）。后端暂无独立附件表，附件随跟进记录保存，接入后按真实附件展示。
      </NAlert>
      <OrderTablePanel title="相关附件" :columns="attachmentColumns" :data="props.attachments">
        <template #actions>
          <NButton size="small" type="primary" @click="props.actions.add('attachment')">添加</NButton>
          <NButton size="small" type="primary" disabled>下载</NButton>
          <NButton size="small" type="primary" disabled>删除</NButton>
        </template>
      </OrderTablePanel>
    </NTabPane>

    <NTabPane name="log" tab="操作日志">
      <NAlert type="info" :bordered="false" size="small" class="crm-order-tabs__tip">
        后端本轮未提供操作日志接口，该页签保留位置与列位，接入后展示字段变更明细。
      </NAlert>
      <OrderTablePanel title="操作日志" :columns="actionLogColumns" :data="logRows">
        <template #actions>
          <NDatePicker
            :formatted-value="logRange"
            type="daterange"
            size="small"
            clearable
            @update:formatted-value="v => (logRange = v)"
          />
          <NButton size="small" type="primary" @click="props.actions.exportRecords('log')">导出</NButton>
        </template>
      </OrderTablePanel>
    </NTabPane>
  </NTabs>
</template>

<style scoped>
.crm-order-tabs__tip {
  margin-bottom: 12px;
}
</style>
