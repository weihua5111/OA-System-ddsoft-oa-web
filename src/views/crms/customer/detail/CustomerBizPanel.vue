<script setup lang="ts">
/**
 * 客户详情 · 商机记录 / 订单记录页签
 *
 * 20261029-chenweihua：原型的这两个页签是同一套骨架（标题 + 添加 / 导出 / 删除 + 表 + 底栏），
 * 列不同但取数方式一致 —— 合成一个组件用 kind 区分，免得两个几乎一样的文件各自漂移。
 *
 * <p>「添加」复用商机 / 订单列表页已有的表单弹窗：
 * 原型的《添加商机》《添加订单》是两个独立页面，不在本次客户详情页的复刻范围内，
 * 但按钮必须是真的 —— 弹一个空框或跳到别的页都不如复用现成的表单。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { crmOpportunityApi, crmOrderApi } from '@/service/api/crms';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import OpportunityFormModal from '@/views/crms/opportunity/list/components/OpportunityFormModal.vue';
import OrderFormModal from '@/views/crms/order/list/components/OrderFormModal.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { buildOpportunityColumns, buildOrderColumns, toExportColumns } from './detailColumns';
import { useCustomerDetailRemove } from './detailActions';
import CustomerDetailTablePanel from './CustomerDetailTablePanel.vue';
import type { CustomerDetailHandlers } from './detailTypes';

interface Props {
  /** 记录类型 */
  kind: 'opportunity' | 'order';
  /** 客户 id */
  customerId: string;
  /** 客户名称（新增表单里作为关联客户默认值） */
  customerName?: string;
}

const props = defineProps<Props>();

const router = useRouter();
const { removeChecked } = useCustomerDetailRemove();

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const formShow = ref(false);
const submitting = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);

/** 关联客户下拉：本页只关联当前客户 */
const customerOptions = computed<CrmPickerOption[]>(() =>
  props.customerName ? [{ label: props.customerName, value: props.customerId, name: props.customerName }] : []
);

async function loadData(): Promise<void> {
  if (!props.customerId) return;
  loading.value = true;
  try {
    if (props.kind === 'opportunity') {
      const res = await crmOpportunityApi.page({
        customerId: props.customerId,
        pageNum: page.value,
        pageSize: pageSize.value
      });
      rows.value = res.rows;
      total.value = res.total;
      return;
    }
    const res = await crmOrderApi.page({
      customerId: props.customerId,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 行内动作 */
const handlers = computed<CustomerDetailHandlers>(() => ({
  onDetail: id => goDetail(id),
  onRemove: id => removeOne(id)
}));

const columns = computed(() =>
  props.kind === 'opportunity' ? buildOpportunityColumns(handlers.value) : buildOrderColumns(handlers.value)
);

const exportColumns = computed(() => toExportColumns(columns.value));

/** 导出范围：与列表同口径 */
const exportQuery = computed<Record<string, unknown>>(() => ({ customerId: props.customerId }));

/** 详情 */
function goDetail(id: string): void {
  const path = props.kind === 'opportunity' ? '/crms/opportunity/detail' : '/crms/order/detail';
  router.push({ path, query: { id } });
}

/** 删除单条 */
async function removeOne(id: string): Promise<void> {
  if (props.kind === 'opportunity') {
    await crmOpportunityApi.remove(id);
    return;
  }
  await crmOrderApi.remove(id);
  loadData().catch(() => undefined);
}

/** 工具栏「删除」：删勾选行 */
function handleBatchRemove(): void {
  removeChecked({
    keys: checkedRowKeys.value,
    label: props.kind === 'opportunity' ? '商机' : '订单',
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

/** 提交新增 */
async function handleSubmit(payload: any): Promise<void> {
  submitting.value = true;
  try {
    if (props.kind === 'opportunity') {
      await crmOpportunityApi.create(payload.opportunity);
    } else {
      await crmOrderApi.create(payload.order);
    }
    formShow.value = false;
    loadData().catch(() => undefined);
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

watch(
  () => props.customerId,
  () => {
    page.value = 1;
    checkedRowKeys.value = [];
    loadData().catch(() => undefined);
  }
);

onMounted(() => {
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261029-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
    });
  loadData().catch(() => undefined);
});
</script>

<template>
  <div>
    <CustomerDetailTablePanel
      :title="kind === 'opportunity' ? '商机记录' : '订单记录'"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :page="page"
      :page-size="pageSize"
      :total="total"
      :checked-row-keys="checkedRowKeys"
      :scroll-x="kind === 'opportunity' ? 1120 : 1180"
      @update:checked-row-keys="v => (checkedRowKeys = v)"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    >
      <template #toolbar>
        <NButton type="primary" @click="formShow = true">添加</NButton>
        <CrmExportDropdown
          :module="kind === 'opportunity' ? 'opportunity' : 'order'"
          :query="exportQuery"
          :columns="exportColumns"
          :file-name="kind === 'opportunity' ? '客户商机记录' : '客户订单记录'"
        />
        <NButton type="primary" @click="handleBatchRemove">删除</NButton>
      </template>
    </CustomerDetailTablePanel>

    <OpportunityFormModal
      v-if="kind === 'opportunity'"
      :show="formShow"
      :opportunity="null"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="handleSubmit"
    />
    <OrderFormModal
      v-else
      :show="formShow"
      :order="null"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :opportunity-options="[]"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="handleSubmit"
    />
  </div>
</template>
