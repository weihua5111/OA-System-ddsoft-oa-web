<script setup lang="ts">
/**
 * 全部订单（结构级 1:1 对齐 Axure 原型《全部订单》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>页签（一层 5 个）</b>：全部订单 / 我的订单 / 下属订单 / 我协作的 / 下属协作。
 * 早先的版本用右上角的单选按钮组承载分类，与原型的页签位置不一致。
 *
 * <p><b>筛选栏</b>：搜索关键词 / 审批状态 / 签单日期 / 付款方式 / 执行状态 / 查询 / 重置 / 高级搜索。
 * 高级搜索面板：输入搜索关键词 / 关联客户 / 归属人员 / 创建时间 / 所属部门（其余项暂无数据源，页面上已写明）。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 / 转移订单 / 添加协作 / 更多操作 / 全选 / 反选 / 排序 / 列表 / 跟进模式。
 *
 * <p><b>默认 8 列</b>：订单编号 / 订单标题 / 关联客户 / 审批状态 / 订单总金额 / 已回款金额 / 已开票金额 / 操作。
 *
 * <p><b>行内动作</b>：跟进 / 编辑 / 删除（原型另有「置顶」，后端无字段，不做）。
 * 编辑 / 删除 / 提交审批 / 撤销审批 仍按订单状态机给 —— 状态机的口径在详情页与列表页必须一致。
 *
 * <p><b>已知差距</b>：
 * ① 「已回款金额 / 已开票金额」需要后端按回款单 / 发票单汇总（后端包 BP-09），在那之前显示「—」；
 * ② 订单转移接口后端尚未提供（后端包 BP-09），弹窗已按原型实现，提交时给出明确说明。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmOpportunityApi, crmOrderApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import CrmCardList from '@/views/cmrs/components/CrmCardList.vue';
import { applyCrmColumnState, crmSelectionColumn, loadCrmColumnState } from '@/views/cmrs/utils/column';
import CrmFollowupFormModal from '@/views/cmrs/followup/components/CrmFollowupFormModal.vue';
import { ORDER_PERMS } from '@/views/cmrs/order/perms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import OpportunityTeamModal from '@/views/cmrs/opportunity/list/components/OpportunityTeamModal.vue';
import OpportunityTransferModal from '@/views/cmrs/opportunity/list/components/OpportunityTransferModal.vue';
import type { CrmColumnState } from '@/views/cmrs/utils/column';
import type { CrmSortState } from '@/views/cmrs/components/CrmSortPopover.vue';
import type { CrmViewMode } from '@/views/cmrs/components/CrmViewSwitch.vue';
import type { CrmOrder } from '@/types/api/cmrs';
import OrderFilterBar from './components/OrderFilterBar.vue';
import OrderFormModal from './components/OrderFormModal.vue';
import {
  CRM_ORDER_SCROLL_X,
  ORDER_COLUMN_DEFS,
  ORDER_DEFAULT_COLUMN_KEYS,
  ORDER_SORT_FIELDS,
  buildOrderColumns
} from './orderColumns';
import { ORDER_CATEGORY_OPTIONS, buildOrderQuery, createOrderFilters } from './filters';
import { useOrderActions } from './useOrderActions';
import type { OrderCategory, OrderOpportunityOption } from './filters';

defineOptions({ name: 'CrmOrderList' });

const message = useMessage();
const { hasAuth, hasRole } = useAuth();
const store = useCrmStore();

const rows = ref<CrmOrder[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
/** 「全部」这一档只有超管能真的看到全量（契约 §2.2） */
const isSuper = hasRole(['superadmin', 'admin']);
const activeTab = ref<OrderCategory>(isSuper ? 'all' : 'mine');
const filters = ref(createOrderFilters());
const customerOptions = ref<CrmPickerOption[]>([]);
const customerLoading = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);
const opportunityOptions = ref<OrderOpportunityOption[]>([]);
/** 列设置状态 */
const columnState = ref<CrmColumnState>(
  loadCrmColumnState('order', 'list', {
    allKeys: ORDER_DEFAULT_COLUMN_KEYS,
    visibleDefaults: ORDER_DEFAULT_COLUMN_KEYS
  })
);
/** 排序状态（当前页排序，后端暂无排序参数） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });
/** 视图模式 */
const viewMode = ref<CrmViewMode>('list');
/** 跟进模式 */
const followMode = ref(false);

/** 可选分类：非超管不提供「全部」 */
const categoryOptions = computed(() => ORDER_CATEGORY_OPTIONS.filter(item => item.value !== 'all' || isSuper));

/** 写操作后 bump：store 版本号变化会触发本页与其它 CRM 页面一起重取 */
function afterWrite(): void {
  checkedRowKeys.value = [];
  store.bump();
}

const actions = useOrderActions({ userOptions, onWrite: afterWrite });

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmOrderApi.page(
      buildOrderQuery({
        filters: filters.value,
        category: activeTab.value,
        pageNum: page.value,
        pageSize: pageSize.value
      })
    );
    rows.value = sortRows(res.rows);
    total.value = res.total;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 按排序状态排当前页 */
function sortRows(list: CrmOrder[]): CrmOrder[] {
  if (!sortState.value.field) return list;
  const field = sortState.value.field;
  const direction = sortState.value.order === 'asc' ? 1 : -1;
  return [...list].sort((left, right) => {
    const a = pickSortValue(left, field);
    const b = pickSortValue(right, field);
    if (a === b) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a > b ? direction : -direction;
  });
}

/** 取排序用的值；无法比较的字段返回 null */
function pickSortValue(row: CrmOrder, field: string): number | string | null {
  const value = row[field as keyof CrmOrder];
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value;
  return null;
}

/** 装载下拉选项 */
async function loadOptions(): Promise<void> {
  customerLoading.value = true;
  try {
    const [customers, users, opportunities] = await Promise.all([
      fetchCrmCustomerOptions(),
      fetchCrmUserOptions(),
      crmOpportunityApi.list({})
    ]);
    customerOptions.value = customers;
    userOptions.value = users;
    opportunityOptions.value = opportunities.map(item => ({
      label: item.oppName,
      value: item.id,
      name: item.oppName,
      customerId: item.customerId
    }));
  } catch {
    // 20261027-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
  } finally {
    customerLoading.value = false;
  }
}

/** 客户下拉远程搜索 */
async function searchCustomers(keyword: string): Promise<void> {
  customerLoading.value = true;
  try {
    customerOptions.value = await fetchCrmCustomerOptions(keyword);
  } catch {
    // 20261027-chenweihua：失败已冒泡。
  } finally {
    customerLoading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  store.setKeyword(filters.value.keyword);
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createOrderFilters();
  page.value = 1;
  store.setKeyword('');
  loadData().catch(() => undefined);
}

/** 切页签 */
function handleTabChange(key: string): void {
  activeTab.value = key as OrderCategory;
  page.value = 1;
  loadData().catch(() => undefined);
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

/** 底栏「全选」：勾选当前页全部行 */
function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

/** 底栏「反选」：在当前页的行之间取反 */
function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/** 工具栏动作都要先勾选一行 */
function firstChecked(): CrmOrder | null {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一张订单');
    return null;
  }
  return row;
}

function handleTransferSelected(): void {
  const row = firstChecked();
  if (row) actions.openTransfer(row);
}

function handleTeamSelected(): void {
  const row = firstChecked();
  if (row) actions.openTeam(row);
}

/** 工具栏「全选」：选中当前页全部行 */
function selectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

/** 工具栏「反选」：当前页已选的取消、未选的选中 */
function invertSelection(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/** 工具栏「导入」：后端导入流程接口本轮不具备，这里给出明确说明而不是一个假入口 */
function handleImport(): void {
  message.info('批量导入流程尚未接入，导入记录页可查看历史导入');
}

/** 「更多操作」下拉项 */
const moreOptions = [
  { label: '提交审批', key: 'submit' },
  { label: '撤销审批', key: 'revoke' }
];

function handleMore(key: string): void {
  const row = firstChecked();
  if (!row) return;
  if (key === 'submit') {
    actions.handleSubmit(row).catch(() => undefined);
    return;
  }
  actions.handleRevoke(row).catch(() => undefined);
}

/** 行内动作：跟进 + 状态机给的编辑/删除/提交/撤销 */
const baseColumns = computed(() =>
  buildOrderColumns({
    onDetail: row => actions.goDetail(row),
    onFollowup: hasAuth(ORDER_PERMS.followupAdd.code) ? row => actions.openFollowup(row) : undefined,
    onEdit: hasAuth(ORDER_PERMS.edit.code) ? row => actions.openEdit(row) : undefined,
    onRemove: hasAuth(ORDER_PERMS.remove.code) ? row => actions.handleRemove(row) : undefined,
    onSubmit: hasAuth(ORDER_PERMS.submit.code)
      ? row => {
          actions.handleSubmit(row).catch(() => undefined);
        }
      : undefined,
    onRevoke: hasAuth(ORDER_PERMS.approvalRevoke.code)
      ? row => {
          actions.handleRevoke(row).catch(() => undefined);
        }
      : undefined
  })
);

/**
 * 套用列设置后的表格列（操作列固定显示，不参与列设置）。
 * 20261027-chenweihua：前面加勾选列 —— 原型工具栏有「全选 / 反选」，
 * 页面上依赖勾选行的批量动作靠它驱动，没有勾选列就是死按钮。
 */
const columns = computed(() =>
  applyCrmColumnState([crmSelectionColumn(), ...baseColumns.value], columnState.value, ['action'])
);

/** 导出列 = 当前可见列（不含操作列），表头文案与页面上看到的一致 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return ORDER_COLUMN_DEFS.filter(column => visible.has(column.key)).map(column => ({
    key: column.key,
    title: column.title
  }));
});

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildOrderQuery({
    filters: filters.value,
    category: activeTab.value,
    pageNum: page.value,
    pageSize: pageSize.value
  })
}));

const rowKey = (row: CrmOrder): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    rows.value = sortRows(rows.value);
  }
);

onMounted(() => {
  filters.value = { ...createOrderFilters(), keyword: store.keyword };
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="全部订单" description="订单提交审批后由审批管理页流转，审批结果自动回写订单状态。">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-order-list__tabs" @update:value="handleTabChange">
      <NTabPane v-for="item in categoryOptions" :key="item.value" :name="item.value" :tab="item.label" />
    </NTabs>

    <OrderFilterBar
      :filters="filters"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :customer-loading="customerLoading"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
      @customer-search="searchCustomers"
    />

    <CrmListToolbar
      module="order"
      :sort-state="sortState"
      list="list"
      :column-state="columnState"
      :query="exportQuery"
      :view-mode="viewMode"
      :export-columns="exportColumns"
      export-file-name="全部订单"
      :sort-fields="ORDER_SORT_FIELDS"
      :column-defs="ORDER_COLUMN_DEFS"
      :default-column-keys="ORDER_DEFAULT_COLUMN_KEYS"
      :batch-disabled="!checkedRowKeys.length"
      :follow-mode="followMode"
      :show-follow-mode="true"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @update:view-mode="v => (viewMode = v)"
      @add="actions.openCreate"
      @import="handleImport"
      @follow-mode="followMode = !followMode"
    >
      <template #actions>
        <NButton :disabled="!checkedRowKeys.length" @click="handleTransferSelected">转移订单</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleTeamSelected">添加协作</NButton>
        <NButton @click="selectAll">全选</NButton>
        <NButton @click="invertSelection">反选</NButton>
        <NDropdown :options="moreOptions" @select="handleMore">
          <NButton>更多操作</NButton>
        </NDropdown>
      </template>
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      v-if="viewMode === 'list'"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_ORDER_SCROLL_X"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    />

    <CrmCardList
      v-else
      :rows="rows as unknown as Record<string, unknown>[]"
      :loading="loading"
      :checked-keys="checkedRowKeys"
      :row-key="row => String(row.id)"
      @update:checked-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #title="{ row }">
        <span class="crm-order-list__card-title">{{ (row as unknown as CrmOrder).orderName }}</span>
      </template>
      <template #default="{ row }">
        <NDivider />
        <p>关联客户：{{ (row as unknown as CrmOrder).customerName || '—' }}</p>
        <p>订单总金额：¥ {{ (row as unknown as CrmOrder).amount ?? 0 }}</p>
        <p>审批状态：{{ (row as unknown as CrmOrder).orderStatus || '—' }}</p>
      </template>
    </CrmCardList>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :selected-count="checkedRowKeys.length"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    />

    <OrderFormModal
      :show="actions.formShow.value"
      :order="actions.editingOrder.value"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :opportunity-options="opportunityOptions"
      :submitting="actions.submitting.value"
      @update:show="v => (actions.formShow.value = v)"
      @submit="actions.submitForm"
    />
    <OpportunityTransferModal
      :show="actions.transferShow.value"
      :user-options="userOptions"
      :submitting="actions.submitting.value"
      @update:show="v => (actions.transferShow.value = v)"
      @submit="actions.submitTransfer"
    />
    <OpportunityTeamModal
      :show="actions.teamShow.value"
      :team="actions.teamingOrder.value?.team ?? []"
      :user-options="userOptions"
      :submitting="actions.submitting.value"
      @update:show="v => (actions.teamShow.value = v)"
      @submit="actions.submitTeam"
    />
    <CrmFollowupFormModal
      :show="actions.followupShow.value"
      biz-type="order"
      :biz-id="actions.followupTarget.value?.id ?? ''"
      :biz-name="actions.followupTarget.value?.orderName"
      @update:show="v => (actions.followupShow.value = v)"
      @saved="afterWrite"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-order-list__tabs {
  margin-bottom: 12px;
}

.crm-order-list__card-title {
  font-weight: 600;
}
</style>
