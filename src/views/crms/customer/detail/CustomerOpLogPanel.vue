<script setup lang="ts">
/**
 * 客户详情 · 操作日志页签
 *
 * 20261029-chenweihua：原型的列是
 * 操作时间 / 操作人员 / 操作类型 / 字段名 / 旧字段值 / 新字段值 / 备注，
 * 顶部是日期范围筛选 + 导出按钮。
 *
 * 20261103-chenweihua（BP-10）：数据源接上了 ——
 * 后端客户域现在会往 fe_crm_biz_change_log 写流水
 * （建档 / 资料变更 / 转移 / 领取 / 移入公海 / 移入垃圾池 / 合并 / 删除），
 * 端点 GET /crm/customer/{id}/changes。
 *
 * <p>列定义与线索 / 联系人详情共用同一份（{@link buildOpLogColumns}）——
 * 三个域的「操作日志」页签在原型里是同一张表，只有「字段名」列的中文表不同。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { getCrmCustomerChanges } from '@/service/api/crms';
import { CRM_CHANGE_TYPE_LABEL, CRM_CUSTOMER_FIELD_LABEL } from '@/types/api/crms';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import { buildOpLogColumns, opLogRowKey } from '@/views/crms/components/opLogColumns';
import { formatCrmDateTime as formatRangeValue } from '@/views/crms/utils/date-range';
import type { CrmBizChangeLog } from '@/types/api/crms';
import { toExportColumns } from './detailColumns';
import CustomerDetailTablePanel from './CustomerDetailTablePanel.vue';

interface Props {
  /** 客户 id */
  customerId: string;
}

const props = defineProps<Props>();

const rows = ref<CrmBizChangeLog[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
/** 日期范围（原型筛选行） */
const dateRange = ref<[number, number] | null>(null);

/**
 * 取操作日志。
 *
 * 20261103-chenweihua：后端接收的是 `yyyy-MM-dd HH:mm:ss` 字符串，
 * 这里把 NDatePicker 的毫秒时间戳格式化后再发；空值整个键不发。
 */
async function loadData(): Promise<void> {
  if (!props.customerId) return;
  loading.value = true;
  try {
    const range = dateRange.value;
    const res = await getCrmCustomerChanges(props.customerId, {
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

const columns = computed(() => buildOpLogColumns('customer'));

/**
 * 导出列。
 *
 * 20261103-chenweihua：这一页的导出走后端的 customerOpLog 模块
 * （行源是变更流水表，不是客户表 —— 挂 customer 模块导出来的会是客户的空列）。
 */
const exportColumns = computed(() =>
  toExportColumns(columns.value as never[], {
    changeType: CRM_CHANGE_TYPE_LABEL,
    changeField: CRM_CUSTOMER_FIELD_LABEL
  })
);

const exportQuery = computed<Record<string, unknown>>(() => ({ bizId: props.customerId }));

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
    title="操作日志"
    :columns="columns"
    :data="rows"
    :loading="loading"
    :page="page"
    :page-size="pageSize"
    :total="total"
    :checked-row-keys="[]"
    :scroll-x="1100"
    :row-key="opLogRowKey"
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
        module="customerOpLog"
        :query="exportQuery"
        :columns="exportColumns"
        file-name="客户操作日志"
      />
    </template>
  </CustomerDetailTablePanel>
</template>
