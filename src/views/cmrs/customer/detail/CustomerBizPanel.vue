<script setup lang="ts">
/**
 * 客户商机 / 订单面板
 *
 * 20261026-chenweihua：商机与订单都按 customerId 过滤（契约 §4.3 的筛选项），
 * 两者列不同但取数方式一致，合并成一个组件用 kind 区分，避免两个几乎一样的文件。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { crmOpportunityApi, crmOrderApi } from '@/service/api/cmrs';
import {
  CRM_DELIVERY_STATUS_LABEL,
  CRM_OPPORTUNITY_STAGE_LABEL,
  CRM_OPPORTUNITY_STATUS_LABEL,
  CRM_ORDER_STATUS_LABEL,
  CRM_PAY_STATUS_LABEL
} from '@/types/api/cmrs';
import { formatCrmAmount, formatCrmDate, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmOpportunity, CrmOrder } from '@/types/api/cmrs';

interface Props {
  kind: 'opportunity' | 'order';
  customerId: string;
}

const props = defineProps<Props>();

const opportunityRows = ref<CrmOpportunity[]>([]);
const orderRows = ref<CrmOrder[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    if (props.kind === 'opportunity') {
      const res = await crmOpportunityApi.page({
        customerId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      opportunityRows.value = res.rows;
      total.value = res.total;
      return;
    }
    const res = await crmOrderApi.page({
      customerId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    orderRows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

const opportunityColumns = computed<DataTableColumns<CrmOpportunity>>(() => [
  { title: '商机编号', key: 'oppNo', width: 160 },
  { title: '商机名称', key: 'oppName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '阶段',
    key: 'stage',
    width: 110,
    render: (row: CrmOpportunity) => CRM_OPPORTUNITY_STAGE_LABEL[row.stage]
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: CrmOpportunity) => CRM_OPPORTUNITY_STATUS_LABEL[row.status]
  },
  { title: '金额', key: 'amount', width: 120, render: (row: CrmOpportunity) => formatCrmAmount(row.amount) },
  { title: '赢单概率', key: 'probability', width: 100, render: (row: CrmOpportunity) => `${row.probability}%` },
  {
    title: '预计成交日期',
    key: 'expectedCloseDate',
    width: 140,
    render: (row: CrmOpportunity) => formatCrmDate(row.expectedCloseDate)
  },
  { title: '负责人', key: 'ownerName', width: 110, render: (row: CrmOpportunity) => formatCrmText(row.ownerName) }
]);

const orderColumns = computed<DataTableColumns<CrmOrder>>(() => [
  { title: '订单编号', key: 'orderNo', width: 160 },
  { title: '订单名称', key: 'orderName', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '订单状态',
    key: 'orderStatus',
    width: 110,
    render: (row: CrmOrder) => CRM_ORDER_STATUS_LABEL[row.orderStatus]
  },
  {
    title: '付款状态',
    key: 'payStatus',
    width: 110,
    render: (row: CrmOrder) => CRM_PAY_STATUS_LABEL[row.payStatus]
  },
  {
    title: '交付状态',
    key: 'deliveryStatus',
    width: 110,
    render: (row: CrmOrder) => CRM_DELIVERY_STATUS_LABEL[row.deliveryStatus]
  },
  { title: '金额', key: 'amount', width: 120, render: (row: CrmOrder) => formatCrmAmount(row.amount) },
  { title: '下单日期', key: 'orderDate', width: 120, render: (row: CrmOrder) => formatCrmDate(row.orderDate) },
  { title: '负责人', key: 'ownerName', width: 110, render: (row: CrmOrder) => formatCrmText(row.ownerName) }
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

const opportunityRowKey = (row: CrmOpportunity): string => row.id;
const orderRowKey = (row: CrmOrder): string => row.id;

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <NDataTable
    v-if="kind === 'opportunity'"
    :columns="opportunityColumns"
    :data="opportunityRows"
    :loading="loading"
    :row-key="opportunityRowKey"
    :scroll-x="1050"
    remote
    :pagination="pagination"
  />
  <NDataTable
    v-else
    :columns="orderColumns"
    :data="orderRows"
    :loading="loading"
    :row-key="orderRowKey"
    :scroll-x="1050"
    remote
    :pagination="pagination"
  />
</template>
