<script setup lang="ts">
/**
 * 客户详情 · 记录页签（任务 / 工单 / 发票 / 退款 / 费用 / 联系记录）
 *
 * 20261029-chenweihua：
 * - 六个页签的取数方式一致（按客户过滤 + 分页），列不同 —— 合成一个组件用 kind 区分，
 *   免得六个几乎一样的文件各自漂移；
 * - 懒加载：页签由 NTabPane 的 display-directive 控制，切过去才挂载才取数，
 *   详情页首屏不该为了六个用不上的页签打六发请求；
 * - 请求失败保留原列表、不塞空数组：把「查询失败」显示成「没有记录」会误导销售判断客户情况。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  crmCallRecordApi,
  crmExpenseApi,
  crmInvoiceApi,
  crmRefundApi,
  crmTaskApi,
  crmWorkOrderApi
} from '@/service/api/crms';
import { CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
// 20261130：任务与模块的关系——任务中心总表里关联本客户的其它来源任务
import RelatedTaskPanel from '@/views/collab-task/components/RelatedTaskPanel.vue';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmTaskStatus } from '@/types/api/crms';
import {
  buildCallColumns,
  buildExpenseColumns,
  buildInvoiceColumns,
  buildRefundColumns,
  buildTaskColumns,
  buildWorkOrderColumns,
  toExportColumns
} from './detailColumns';
import { useCustomerDetailRemove } from './detailActions';
import CustomerDetailTablePanel from './CustomerDetailTablePanel.vue';
import CustomerRecordDetailModal from './CustomerRecordDetailModal.vue';
import type { CustomerDetailHandlers } from './detailTypes';

interface Props {
  /** 记录类型 */
  kind: 'task' | 'workOrder' | 'invoice' | 'refund' | 'expense' | 'call';
  /** 客户 id */
  customerId: string;
  /** 客户名称（新增表单里作为关联客户默认值） */
  customerName?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 点「添加」：由页面统一开新增表单（不同记录类型表单不同） */
  add: [kind: Props['kind']];
}>();

const router = useRouter();
const { removeChecked } = useCustomerDetailRemove();

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
/** 任务筛选：关键词 / 开始时间区间 / 任务状态 */
const keyword = ref('');
const status = ref<string | null>(null);
const startRange = ref<[number, number] | null>(null);

/** 新增表单（费用 / 任务） */
const detailShow = ref(false);
const detailTarget = ref<Record<string, unknown> | null>(null);

const statusOptions = buildCrmOptions(CRM_TASK_STATUS_LABEL);

/** 页签标题 */
const titleMap: Record<Props['kind'], string> = {
  task: '任务记录',
  workOrder: '工单记录',
  invoice: '发票记录',
  refund: '退款记录',
  expense: '费用记录',
  call: '联系记录'
};

/** 导出模块名 */
const moduleMap: Record<Props['kind'], string> = {
  task: 'task',
  workOrder: 'work-order',
  invoice: 'invoice',
  refund: 'refund',
  expense: 'expense',
  call: 'call-record'
};

/** 详情路由（联系记录没有详情页） */
const detailPathMap: Partial<Record<Props['kind'], string>> = {
  workOrder: '/crms/work-order/detail',
  refund: '/crms/finance/refund/detail'
};

/** 原型只有任务记录没有勾选列（它的行是卡片形态） */
const showSelect = computed(() => props.kind !== 'task');

/** 开始时间区间 → 后端公共日期入参 */
const dateRange = computed(() => {
  if (!startRange.value) return {};
  return {
    dateStart: formatDay(startRange.value[0]),
    dateEnd: formatDay(startRange.value[1])
  };
});

function formatDay(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function loadData(): Promise<void> {
  if (!props.customerId) return;
  loading.value = true;
  try {
    const res = await fetchRows();
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 取当前页数据 */
async function fetchRows(): Promise<{ rows: any[]; total: number }> {
  if (props.kind === 'task') {
    const res = await crmTaskApi.page({
      bizType: 'customer',
      bizId: props.customerId,
      keyword: keyword.value || null,
      status: (status.value as CrmTaskStatus | null) ?? null,
      ...dateRange.value,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    return { rows: res.rows, total: res.total };
  }
  if (props.kind === 'workOrder') {
    const res = await crmWorkOrderApi.page({
      customerId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    return { rows: res.rows, total: res.total };
  }
  if (props.kind === 'invoice') {
    const res = await crmInvoiceApi.page({
      customerId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    return { rows: res.rows, total: res.total };
  }
  if (props.kind === 'refund') {
    const res = await crmRefundApi.page({
      customerId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    return { rows: res.rows, total: res.total };
  }
  if (props.kind === 'expense') {
    const res = await crmExpenseApi.page({
      customerId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    return { rows: res.rows, total: res.total };
  }
  // 通话记录挂在业务对象上（bizType / bizId），不是 customerId
  const res = await crmCallRecordApi.page({
    bizType: 'customer',
    bizId: props.customerId,
    pageNum: page.value,
    pageSize: pageSize.value
  });
  return { rows: res.rows, total: res.total };
}

/** 行内动作 */
const handlers = computed<CustomerDetailHandlers>(() => ({
  onDetail: id => {
    detailTarget.value = rows.value.find(row => String(row.id) === id) ?? null;
    goDetail(id);
  },
  onRemove: id => removeOne(id)
}));

const columns = computed(() => {
  if (props.kind === 'task') return buildTaskColumns(handlers.value);
  if (props.kind === 'workOrder') return buildWorkOrderColumns(handlers.value);
  if (props.kind === 'invoice') return buildInvoiceColumns(handlers.value);
  if (props.kind === 'refund') return buildRefundColumns(handlers.value);
  if (props.kind === 'expense') return buildExpenseColumns(handlers.value);
  return buildCallColumns(handlers.value);
});

const exportColumns = computed(() => toExportColumns(columns.value));

const exportQuery = computed<Record<string, unknown>>(() => ({
  ...(props.kind === 'task' ? { bizType: 'customer', bizId: props.customerId } : { customerId: props.customerId }),
  ...dateRange.value
}));

/** 详情 */
function goDetail(id: string): void {
  const path = detailPathMap[props.kind];
  if (path) {
    router.push({ path, query: { id } });
    return;
  }
  // 发票 / 费用 / 任务在原型里是「详情面板」，这里用弹窗还原它的字段
  detailShow.value = true;
}

/** 删除单条 */
async function removeOne(id: string): Promise<void> {
  if (props.kind === 'invoice') {
    await crmInvoiceApi.remove(id);
    return;
  }
  if (props.kind === 'refund') {
    await crmRefundApi.remove(id);
    return;
  }
  if (props.kind === 'expense') {
    await crmExpenseApi.remove(id);
    return;
  }
  if (props.kind === 'workOrder') {
    await crmWorkOrderApi.remove(id);
    return;
  }
  await crmTaskApi.remove(id);
}

/** 工具栏「删除」 */
function handleBatchRemove(): void {
  removeChecked({
    keys: checkedRowKeys.value,
    label: titleMap[props.kind],
    remove: removeOne,
    onDone: () => {
      checkedRowKeys.value = [];
      loadData().catch(() => undefined);
    }
  });
}

/** 底栏「全选」 */
function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => String(row.id));
}

/** 底栏「反选」 */
function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(String(row.id))).map(row => String(row.id));
}

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 筛选后回到第一页重新取数 */
function handleFilterChange(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 新增后刷新 */
function handleSaved(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

defineExpose({ handleSaved });

watch(
  () => props.customerId,
  () => {
    page.value = 1;
    checkedRowKeys.value = [];
    loadData().catch(() => undefined);
  }
);

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <div class="crm-record-panel">
    <CustomerDetailTablePanel
      :title="titleMap[kind]"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :show-select="showSelect"
      :page="page"
      :page-size="pageSize"
      :total="total"
      :checked-row-keys="checkedRowKeys"
      @update:checked-row-keys="v => (checkedRowKeys = v)"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    >
      <template v-if="kind === 'task'" #filters>
        <NSelect
          :value="status"
          :options="statusOptions"
          placeholder="任务状态"
          clearable
          style="width: 140px"
          @update:value="
            v => {
              status = v;
              handleFilterChange();
            }
          "
        />
        <NDatePicker
          :value="startRange"
          type="daterange"
          clearable
          placeholder="选择开始时间"
          style="width: 240px"
          @update:value="
            v => {
              startRange = v;
              handleFilterChange();
            }
          "
        />
        <NInput
          :value="keyword"
          placeholder="搜索关键词"
          clearable
          style="width: 200px"
          @update:value="v => (keyword = v)"
          @keyup.enter="handleFilterChange"
        />
      </template>

      <template #toolbar>
        <NButton v-if="kind === 'expense' || kind === 'task'" type="primary" @click="emit('add', kind)">添加</NButton>
        <CrmExportDropdown
          :module="moduleMap[kind]"
          :query="exportQuery"
          :columns="exportColumns"
          :file-name="`客户${titleMap[kind]}`"
        />
        <NButton v-if="kind !== 'task'" type="primary" @click="handleBatchRemove">删除</NButton>
      </template>
    </CustomerDetailTablePanel>

    <!-- 20261130：CRM 原生任务仍在上方表格里维护；这里补上任务中心 / 项目等其它来源关联到本客户的任务 -->
    <RelatedTaskPanel
      v-if="kind === 'task'"
      biz-type="customer"
      :biz-id="props.customerId"
      :biz-name="props.customerName"
      title="其它来源关联任务"
      exclude-source="CRM"
      class="crm-record-panel__related-tasks"
    />

    <CustomerRecordDetailModal
      v-if="kind === 'invoice' || kind === 'expense' || kind === 'task'"
      :show="detailShow"
      :kind="kind"
      :invoice="kind === 'invoice' ? detailTarget : null"
      :expense="kind === 'expense' ? detailTarget : null"
      :task="kind === 'task' ? detailTarget : null"
      @update:show="v => (detailShow = v)"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped>
.crm-record-panel__related-tasks {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--n-border-color, #e5e7eb);
}
</style>
