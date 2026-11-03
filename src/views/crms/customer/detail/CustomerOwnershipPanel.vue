<script setup lang="ts">
/**
 * 客户详情 · 归属记录页签
 *
 * 20261029-chenweihua：原型的「归属记录」页签列是
 * 目前归属 / 原来归属 / 客户类型 / 客户状态 / 所属行业 / 保护起始 / 保护截止 / 操作方式 / 操作人 / 操作时间，
 * 顶部还有一个日期范围筛选。
 *
 * 20261103-chenweihua（BP-10）：数据源接上了 ——
 * 后端新建 fe_crm_customer_ownership（一次归属变更一条），
 * 端点 GET /crm/customer/{id}/ownership。
 *
 * ⚠️ **「客户类型 / 客户状态 / 所属行业 / 保护期」是那次变更当时的快照**，
 * 不是客户现在的值（客户现在是「跟进中」，不代表三个月前那次转移时也是）。
 * 这一点在列名上不明显，所以在这里写明。
 */
import { computed, onMounted, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { getCrmCustomerOwnership } from '@/service/api/crms';
import { CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL, CRM_OWNERSHIP_ACTION_LABEL } from '@/types/api/crms';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime as formatRangeValue } from '@/views/crms/utils/date-range';
import { formatCrmDate, formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmCustomerOwnership } from '@/types/api/crms';
import { toExportColumns } from './detailColumns';
import CustomerDetailTablePanel from './CustomerDetailTablePanel.vue';

interface Props {
  /** 客户 id */
  customerId: string;
}

const props = defineProps<Props>();

const rows = ref<CrmCustomerOwnership[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
/** 日期范围（原型筛选行） */
const dateRange = ref<[number, number] | null>(null);

/**
 * 取归属记录。
 *
 * 20261103-chenweihua：后端接收的是 `yyyy-MM-dd HH:mm:ss` 字符串，
 * 这里把 NDatePicker 的毫秒时间戳格式化后再发；空值整个键不发
 * （发空串会被 Spring 当成非法日期解析，直接 500）。
 */
async function loadData(): Promise<void> {
  if (!props.customerId) return;
  loading.value = true;
  try {
    const range = dateRange.value;
    const res = await getCrmCustomerOwnership(props.customerId, {
      pageNum: page.value,
      pageSize: pageSize.value,
      timeStart: range ? formatRangeValue(range[0]) : null,
      timeEnd: range ? formatRangeValue(range[1]) : null
    });
    rows.value = res.rows;
    total.value = Number(res.total ?? 0);
  } catch {
    // 20261103-chenweihua：请求层已冒泡，这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

const columns = computed<DataTableColumns<CrmCustomerOwnership>>(() => [
  {
    title: '目前归属',
    key: 'ownerName',
    width: 110,
    render: (row: CrmCustomerOwnership) => formatCrmText(row.ownerName)
  },
  {
    title: '原来归属',
    key: 'previousOwnerName',
    width: 110,
    render: (row: CrmCustomerOwnership) => formatCrmText(row.previousOwnerName)
  },
  {
    title: '客户类型',
    key: 'customerType',
    width: 110,
    render: (row: CrmCustomerOwnership) => crmLabel(CRM_CUSTOMER_TYPE_LABEL, row.customerType)
  },
  {
    title: '客户状态',
    key: 'customerStatus',
    width: 110,
    render: (row: CrmCustomerOwnership) => crmLabel(CRM_CUSTOMER_STATUS_LABEL, row.customerStatus)
  },
  {
    title: '所属行业',
    key: 'industry',
    width: 130,
    render: (row: CrmCustomerOwnership) => formatCrmText(row.industry)
  },
  {
    title: '保护起始',
    key: 'protectStart',
    width: 130,
    render: (row: CrmCustomerOwnership) => formatCrmDate(row.protectStart)
  },
  {
    title: '保护截止',
    key: 'protectEnd',
    width: 130,
    render: (row: CrmCustomerOwnership) => formatCrmDate(row.protectEnd)
  },
  {
    title: '操作方式',
    key: 'actionType',
    width: 110,
    render: (row: CrmCustomerOwnership) => crmLabel(CRM_OWNERSHIP_ACTION_LABEL, row.actionType)
  },
  {
    title: '操作人',
    key: 'operatorName',
    width: 110,
    render: (row: CrmCustomerOwnership) => formatCrmText(row.operatorName)
  },
  {
    title: '操作时间',
    key: 'operateTime',
    width: 170,
    render: (row: CrmCustomerOwnership) => formatCrmDateTime(row.operateTime)
  }
]);

/**
 * 导出列。
 *
 * 20261103-chenweihua：这一页的导出走后端的 customerOwnership 模块
 * （行源是归属流水表，不是客户表 —— 挂 customer 模块导出来的会是客户的空列）。
 */
const exportColumns = computed(() =>
  toExportColumns(columns.value, {
    customerType: CRM_CUSTOMER_TYPE_LABEL,
    customerStatus: CRM_CUSTOMER_STATUS_LABEL,
    actionType: CRM_OWNERSHIP_ACTION_LABEL
  })
);

const exportQuery = computed<Record<string, unknown>>(() => ({ customerId: props.customerId }));

const rowKey = (row: CrmCustomerOwnership): string => row.id;

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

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
  <CustomerDetailTablePanel
    title="归属记录"
    :columns="columns"
    :data="rows"
    :loading="loading"
    :page="page"
    :page-size="pageSize"
    :total="total"
    :checked-row-keys="[]"
    :scroll-x="1230"
    :row-key="rowKey"
    @update:page="handlePageChange"
    @update:page-size="handlePageSizeChange"
  >
    <template #filters>
      <NDatePicker
        :value="dateRange"
        type="daterange"
        clearable
        placeholder="选择日期范围"
        style="width: 240px"
        @update:value="
          v => {
            dateRange = v;
            page = 1;
            loadData().catch(() => undefined);
          }
        "
      />
    </template>

    <template #toolbar>
      <CrmExportDropdown
        module="customerOwnership"
        :query="exportQuery"
        :columns="exportColumns"
        file-name="客户归属记录"
      />
    </template>
  </CustomerDetailTablePanel>
</template>
