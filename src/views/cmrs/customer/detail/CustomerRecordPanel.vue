<script setup lang="ts">
/**
 * 客户详情的记录面板（回款 / 发票 / 工单 / 任务）
 *
 * 20261026-chenweihua：
 * - 四个页签的取数方式一致（按客户 id 过滤 + 分页），列不同 —— 合成一个组件用 kind 区分，
 *   免得四个几乎一样的文件各自漂移；
 * - 懒加载：页签由 NTabPane 的 display-directive 控制，切过去才挂载才取数，
 *   详情页首屏不该为了四个用不上的页签打四发请求；
 * - 请求失败保留原列表、不塞空数组：把「查询失败」显示成「没有记录」会误导销售判断客户情况。
 */
import { computed, onMounted, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import {
  crmCallRecordApi,
  crmExpenseApi,
  crmInvoiceApi,
  crmPaymentApi,
  crmRefundApi,
  crmTaskApi,
  crmWorkOrderApi
} from '@/service/api/cmrs';
import {
  CRM_CALL_DIRECTION_LABEL,
  CRM_CALL_STATUS_LABEL,
  CRM_EXPENSE_STATUS_LABEL,
  CRM_EXPENSE_TYPE_LABEL,
  CRM_FINANCE_DOC_STATUS_LABEL,
  CRM_INVOICE_STATUS_LABEL,
  CRM_INVOICE_TYPE_LABEL,
  CRM_TASK_STATUS_LABEL,
  CRM_WORK_ORDER_STATUS_LABEL
} from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmDateTime } from '@/views/cmrs/utils/format';
import type {
  CrmCallRecord,
  CrmExpense,
  CrmInvoice,
  CrmPayment,
  CrmRefund,
  CrmTask,
  CrmWorkOrder
} from '@/types/api/cmrs';

interface Props {
  /** 记录类型 */
  kind: 'payment' | 'invoice' | 'workOrder' | 'task' | 'expense' | 'refund' | 'call';
  /** 客户 id */
  customerId: string;
}

const props = defineProps<Props>();

const paymentRows = ref<CrmPayment[]>([]);
const invoiceRows = ref<CrmInvoice[]>([]);
const workOrderRows = ref<CrmWorkOrder[]>([]);
const taskRows = ref<CrmTask[]>([]);
const expenseRows = ref<CrmExpense[]>([]);
const refundRows = ref<CrmRefund[]>([]);
const callRows = ref<CrmCallRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);

async function loadData(): Promise<void> {
  if (!props.customerId) return;
  loading.value = true;
  try {
    if (props.kind === 'payment') {
      const res = await crmPaymentApi.page({
        customerId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      paymentRows.value = res.rows;
      total.value = res.total;
      return;
    }
    if (props.kind === 'invoice') {
      const res = await crmInvoiceApi.page({
        customerId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      invoiceRows.value = res.rows;
      total.value = res.total;
      return;
    }
    if (props.kind === 'workOrder') {
      const res = await crmWorkOrderApi.page({
        customerId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      workOrderRows.value = res.rows;
      total.value = res.total;
      return;
    }
    if (props.kind === 'expense') {
      const res = await crmExpenseApi.page({
        customerId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      expenseRows.value = res.rows;
      total.value = res.total;
      return;
    }
    if (props.kind === 'refund') {
      const res = await crmRefundApi.page({
        customerId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      refundRows.value = res.rows;
      total.value = res.total;
      return;
    }
    if (props.kind === 'call') {
      // 通话记录挂在业务对象上（bizType / bizId），不是 customerId
      const res = await crmCallRecordApi.page({
        bizType: 'customer',
        bizId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      callRows.value = res.rows;
      total.value = res.total;
      return;
    }
    // 任务挂的是业务对象（bizType / bizId），不是 customerId
    const res = await crmTaskApi.page({
      bizType: 'customer',
      bizId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    taskRows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

const paymentColumns = computed<DataTableColumns<CrmPayment>>(() => [
  { title: '回款单号', key: 'paymentNo', width: 170 },
  { title: '金额', key: 'amount', width: 130, render: (row: CrmPayment) => formatCrmAmount(row.amount) },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: CrmPayment) => crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, row.status)
  },
  { title: '回款日期', key: 'paymentDate', width: 130, render: (row: CrmPayment) => formatCrmDate(row.paymentDate) }
]);

const invoiceColumns = computed<DataTableColumns<CrmInvoice>>(() => [
  { title: '发票号', key: 'invoiceNo', width: 180 },
  { title: '金额', key: 'amount', width: 130, render: (row: CrmInvoice) => formatCrmAmount(row.amount) },
  {
    title: '发票类型',
    key: 'invoiceType',
    width: 120,
    render: (row: CrmInvoice) => crmLabel(CRM_INVOICE_TYPE_LABEL, row.invoiceType)
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: CrmInvoice) => crmLabel(CRM_INVOICE_STATUS_LABEL, row.status)
  }
]);

const workOrderColumns = computed<DataTableColumns<CrmWorkOrder>>(() => [
  { title: '工单号', key: 'orderNo', width: 170 },
  { title: '主题', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: CrmWorkOrder) => crmLabel(CRM_WORK_ORDER_STATUS_LABEL, row.status)
  },
  { title: '创建时间', key: 'createTime', width: 170, render: (row: CrmWorkOrder) => formatCrmDateTime(row.createTime) }
]);

const taskColumns = computed<DataTableColumns<CrmTask>>(() => [
  { title: '任务标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: CrmTask) => crmLabel(CRM_TASK_STATUS_LABEL, row.status)
  },
  { title: '截止时间', key: 'deadline', width: 170, render: (row: CrmTask) => formatCrmDateTime(row.deadline) }
]);

const expenseColumns = computed<DataTableColumns<CrmExpense>>(() => [
  { title: '费用单号', key: 'expenseNo', width: 170 },
  { title: '金额', key: 'amount', width: 130, render: (row: CrmExpense) => formatCrmAmount(row.amount) },
  {
    title: '费用类型',
    key: 'expenseType',
    width: 120,
    render: (row: CrmExpense) => crmLabel(CRM_EXPENSE_TYPE_LABEL, row.expenseType)
  },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: CrmExpense) => crmLabel(CRM_EXPENSE_STATUS_LABEL, row.status)
  },
  { title: '费用日期', key: 'expenseDate', width: 130, render: (row: CrmExpense) => formatCrmDate(row.expenseDate) }
]);

const refundColumns = computed<DataTableColumns<CrmRefund>>(() => [
  { title: '退款单号', key: 'refundNo', width: 170 },
  { title: '金额', key: 'amount', width: 130, render: (row: CrmRefund) => formatCrmAmount(row.amount) },
  {
    title: '状态',
    key: 'status',
    width: 110,
    render: (row: CrmRefund) => crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, row.status)
  },
  { title: '退款日期', key: 'refundDate', width: 130, render: (row: CrmRefund) => formatCrmDate(row.refundDate) }
]);

const callColumns = computed<DataTableColumns<CrmCallRecord>>(() => [
  { title: '通话号码', key: 'calleePhone', width: 150 },
  {
    title: '方向',
    key: 'direction',
    width: 100,
    render: (row: CrmCallRecord) => crmLabel(CRM_CALL_DIRECTION_LABEL, row.direction)
  },
  { title: '时长', key: 'duration', width: 100, render: (row: CrmCallRecord) => `${row.duration ?? 0}秒` },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: CrmCallRecord) => crmLabel(CRM_CALL_STATUS_LABEL, row.status)
  },
  { title: '通话时间', key: 'callTime', width: 170, render: (row: CrmCallRecord) => formatCrmDateTime(row.callTime) }
]);

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: handlePageChange,
  onUpdatePageSize: handlePageSizeChange
}));

const paymentRowKey = (row: CrmPayment): string => row.id;
const invoiceRowKey = (row: CrmInvoice): string => row.id;
const workOrderRowKey = (row: CrmWorkOrder): string => row.id;
const taskRowKey = (row: CrmTask): string => row.id;
const expenseRowKey = (row: CrmExpense): string => row.id;
const refundRowKey = (row: CrmRefund): string => row.id;
const callRowKey = (row: CrmCallRecord): string => row.id;

// 客户 id 变了（详情页之间跳转）要重新取数，且回到第一页
watch(
  () => props.customerId,
  () => {
    page.value = 1;
    loadData().catch(() => undefined);
  }
);

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <NDataTable
    v-if="kind === 'payment'"
    size="small"
    :bordered="false"
    :columns="paymentColumns"
    :data="paymentRows"
    :loading="loading"
    :row-key="paymentRowKey"
    :scroll-x="560"
    remote
    :pagination="pagination"
  />
  <NDataTable
    v-else-if="kind === 'invoice'"
    size="small"
    :bordered="false"
    :columns="invoiceColumns"
    :data="invoiceRows"
    :loading="loading"
    :row-key="invoiceRowKey"
    :scroll-x="560"
    remote
    :pagination="pagination"
  />
  <NDataTable
    v-else-if="kind === 'workOrder'"
    size="small"
    :bordered="false"
    :columns="workOrderColumns"
    :data="workOrderRows"
    :loading="loading"
    :row-key="workOrderRowKey"
    :scroll-x="660"
    remote
    :pagination="pagination"
  />
  <NDataTable
    v-else-if="kind === 'task'"
    size="small"
    :bordered="false"
    :columns="taskColumns"
    :data="taskRows"
    :loading="loading"
    :row-key="taskRowKey"
    :scroll-x="500"
    remote
    :pagination="pagination"
  />
  <NDataTable
    v-else-if="kind === 'expense'"
    size="small"
    :bordered="false"
    :columns="expenseColumns"
    :data="expenseRows"
    :loading="loading"
    :row-key="expenseRowKey"
    :scroll-x="660"
    remote
    :pagination="pagination"
  />
  <NDataTable
    v-else-if="kind === 'refund'"
    size="small"
    :bordered="false"
    :columns="refundColumns"
    :data="refundRows"
    :loading="loading"
    :row-key="refundRowKey"
    :scroll-x="560"
    remote
    :pagination="pagination"
  />
  <NDataTable
    v-else
    size="small"
    :bordered="false"
    :columns="callColumns"
    :data="callRows"
    :loading="loading"
    :row-key="callRowKey"
    :scroll-x="620"
    remote
    :pagination="pagination"
  />
</template>
