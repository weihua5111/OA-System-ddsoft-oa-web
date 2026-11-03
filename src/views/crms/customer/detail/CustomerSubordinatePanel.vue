<script setup lang="ts">
/**
 * 客户详情 · 下级客户面板
 *
 * 20261027-chenweihua：原型的「下级客户」页签列是
 * 客户名称 / 客户类型 / 客户状态 / 首联系人 / 手机号码 / 客户归属 / 备注。
 *
 * <p>口径说明：库里没有「客户 → 下级客户」的父子关系（fe_crm_customer 没有 parent 字段），
 * 所以这一档按「当前登录人下属名下的客户」实现 —— 与客户列表的「下属客户」页签同一口径。
 */
import { computed, onMounted, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { crmCustomerApi } from '@/service/api/crms';
import { CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmText } from '@/views/crms/utils/format';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmCustomer } from '@/types/api/crms';

interface Props {
  /** 当前客户 id */
  customerId: string;
}

const props = defineProps<Props>();

const rows = ref<CrmCustomer[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCustomerApi.page({
      scope: 'subordinate',
      pageNum: page.value,
      pageSize: pageSize.value
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261027-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

const columns = computed<DataTableColumns<CrmCustomer>>(() => [
  { title: '客户名称', key: 'customerName', width: 180, ellipsis: { tooltip: true } },
  {
    title: '客户类型',
    key: 'customerType',
    width: 110,
    render: (row: CrmCustomer) => crmLabel(CRM_CUSTOMER_TYPE_LABEL, row.customerType)
  },
  {
    title: '客户状态',
    key: 'status',
    width: 110,
    render: (row: CrmCustomer) => crmLabel(CRM_CUSTOMER_STATUS_LABEL, row.status)
  },
  {
    title: '首联系人',
    key: 'firstContactName',
    width: 110,
    render: (row: CrmCustomer) => formatCrmText(row.firstContactName)
  },
  {
    title: '手机号码',
    key: 'firstContactPhone',
    width: 140,
    render: (row: CrmCustomer) => formatCrmText(row.firstContactPhone)
  },
  { title: '客户归属', key: 'ownerName', width: 110, render: (row: CrmCustomer) => formatCrmText(row.ownerName) },
  {
    title: '备注',
    key: 'remark',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: CrmCustomer) => formatCrmText(row.remark)
  }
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

const rowKey = (row: CrmCustomer): string => row.id;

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
    size="small"
    :bordered="false"
    :columns="columns"
    :data="rows"
    :loading="loading"
    :row-key="rowKey"
    :scroll-x="crmScrollX(columns)"
    remote
    :pagination="pagination"
  />
</template>
