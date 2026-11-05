<script setup lang="ts">
/**
 * 全部商机（结构级 1:1 对齐 Axure 原型《全部商机》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>页签（一层 5 个）</b>：全部商机 / 我的商机 / 下属商机 / 我协作的 / 下属协作。
 * 早先的版本用右上角的单选按钮组承载分类，且多出一档「成交商机」——
 * 原型里「成交商机」是工具栏上的动作，不是页签。
 *
 * <p><b>筛选栏</b>：搜索关键词 / 商机来源 / 商机阶段 / 成交机率 / 预计签单日期 / 查询 / 重置 / 高级搜索。
 * 高级搜索面板：商机来源 / 商机分类 / 商机类型 / 获取日期 / 下次跟进 / 所属部门。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 / 转移商机 / 发送短信 / 添加协作 / 成交商机 / 更多操作 / 全选 / 反选 / 排序 / 列表。
 *
 * <p><b>默认 8 列</b>：商机标题 / 关联客户 / 商机阶段 / 报价记录 / 报价总金额 / 最后跟进 / 未跟进天数 / 操作。
 *
 * <p><b>行内动作</b>：跟进 / 编辑 / 置顶 / 删除。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 行内顺序按原型是 跟进 / 编辑 / 置顶 / 删除。
 *
 * 「商机来源 / 商机分类 / 商机类型 / 最后跟进 / 下次跟进」的列与筛选位已随 BP-09 落库，
 * 但历史商机没有这些值（迁移只加列、不回填），
 * 所以这几列显示「—」—— 拿创建时间冒充「最后跟进时间」是谎报业务事实。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmOpportunityApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { useCrmTop } from '@/views/crms/utils/top';
import { useCrmBatchRemove } from '@/views/crms/utils/batch-remove';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmCardList from '@/views/crms/components/CrmCardList.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import { applyCrmColumnState, crmScrollX, crmSelectionColumn, loadCrmColumnState } from '@/views/crms/utils/column';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import { OPPORTUNITY_PERMS } from '@/views/crms/opportunity/perms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import { crmSortQuery } from '@/views/crms/utils/sort';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmColumnState } from '@/views/crms/utils/column';
import type { CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import type { CrmViewMode } from '@/views/crms/components/CrmViewSwitch.vue';
import type { CrmOpportunity } from '@/types/api/crms';
import OpportunityFilterBar from './components/OpportunityFilterBar.vue';
import OpportunityFormModal from './components/OpportunityFormModal.vue';
import OpportunityTeamModal from './components/OpportunityTeamModal.vue';
import OpportunityTransferModal from './components/OpportunityTransferModal.vue';
import {
  OPPORTUNITY_COLUMN_DEFS,
  OPPORTUNITY_DEFAULT_COLUMN_KEYS,
  OPPORTUNITY_SORT_FIELDS,
  buildOpportunityColumns
} from './opportunityColumns';
import { OPPORTUNITY_CATEGORY_OPTIONS, buildOpportunityQuery, createOpportunityFilters } from './filters';
import { useOpportunityActions } from './useOpportunityActions';
import type { OpportunityCategory } from './filters';

defineOptions({ name: 'CrmOpportunityList' });

const message = useMessage();
const { hasAuth, hasRole } = useAuth();
const store = useCrmStore();

const rows = ref<CrmOpportunity[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createOpportunityFilters());
const customerOptions = ref<CrmPickerOption[]>([]);
const customerLoading = ref(false);
const userOptions = ref<CrmPickerOption[]>([]);
/** 列设置状态 */
const columnState = ref<CrmColumnState>(
  loadCrmColumnState('opportunity', 'list', {
    allKeys: OPPORTUNITY_DEFAULT_COLUMN_KEYS,
    visibleDefaults: OPPORTUNITY_DEFAULT_COLUMN_KEYS
  })
);
/** 排序状态（BP-02：排序字段与方向随列表查询发给服务端，服务端按列引用白名单排序） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });
/** 视图模式 */
const viewMode = ref<CrmViewMode>('list');
/** 跟进模式：写完跟进后把该商机排到最后 */
const followMode = ref(false);

/** 「全部商机」只有超管拿得到真全量，非超管显示这一档等于骗人 */
const isSuper = hasRole(['superadmin', 'admin']);

/** 分类 Tab：非超管不提供「全部商机」 */
const categoryOptions = computed(() => OPPORTUNITY_CATEGORY_OPTIONS.filter(item => item.value !== 'all' || isSuper));

/** 当前页签 */
const activeTab = ref<OpportunityCategory>(isSuper ? 'all' : 'mine');

/** 写操作后 bump：store 版本号变化会触发本页与其它 CRM 页面一起重取 */
function afterWrite(): void {
  checkedRowKeys.value = [];
  store.bump();
}

const actions = useOpportunityActions({ userOptions, onWrite: afterWrite });

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmOpportunityApi.page({
      ...buildOpportunityQuery({
        filters: filters.value,
        category: activeTab.value,
        pageNum: page.value,
        pageSize: pageSize.value
      }),
      ...crmSortQuery(sortState.value)
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 装载下拉选项：客户与人员各一次，页面内多处复用 */
async function loadOptions(): Promise<void> {
  customerLoading.value = true;
  try {
    const [customers, users] = await Promise.all([fetchCrmCustomerOptions(), fetchCrmUserOptions()]);
    customerOptions.value = customers;
    userOptions.value = users;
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
  filters.value = createOpportunityFilters();
  page.value = 1;
  store.setKeyword('');
  loadData().catch(() => undefined);
}

/** 切页签 */
function handleTabChange(key: string): void {
  activeTab.value = key as OpportunityCategory;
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
function firstChecked(): CrmOpportunity | null {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一个商机');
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

function handleSmsSelected(): void {
  const row = firstChecked();
  if (row) actions.goSms(row);
}

function handleWonSelected(): void {
  const row = firstChecked();
  if (row) actions.handleWon(row).catch(() => undefined);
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

/**
 * 工具栏「导入」：打开共享的批量导入向导。
 *
 * 20261102-chenweihua（BP-06）：向导四步（上传 → 预览 → 入库 → 导入记录）全走真实接口；
 * 该域**支不支持**导入由后端声明（`GET /crm/import/modules`）——
 * 未接入的域「导入」按钮是禁用态并写清原因，不给点了没反应的死入口。
 */
const importShow = ref(false);

/**
 * 行内动作严格按原型：跟进 / 编辑 / 删除。
 *
 * 20261027-chenweihua：转移商机 / 添加协作 / 转为订单等在原型的工具栏上，
 * 不占行内位置 —— 行内按钮一多，表格就要横向滚动才能看全。
 */
/**
 * 置顶动作（BP-14）。
 *
 * 20261105-chenweihua：行内「置顶」按钮与底栏「置顶记录」是同一个动作，
 * 逻辑放在 {@link useCrmTop} 里共用。
 */
const topActions = useCrmTop({ domain: 'opportunity', label: '商机', onWrite: () => store.bump() });

/** 批量删除勾选行 */
const batchRemove = useCrmBatchRemove({
  domain: 'opportunity',
  label: '商机',
  removeOne: id => crmOpportunityApi.remove(id),
  onWrite: () => {
    checkedRowKeys.value = [];
    store.bump();
  }
});

const baseColumns = computed(() =>
  buildOpportunityColumns({
    onFollowup: hasAuth(OPPORTUNITY_PERMS.followupAdd.code) ? row => actions.openFollowup(row) : undefined,
    onEdit: hasAuth(OPPORTUNITY_PERMS.edit.code) ? row => actions.openEdit(row) : undefined,
    onRemove: hasAuth(OPPORTUNITY_PERMS.remove.code) ? row => actions.handleRemove(row) : undefined,
    onToggleTop: hasAuth(OPPORTUNITY_PERMS.edit.code) ? row => topActions.toggleTop(row) : undefined
  })
);

/**
 * 套用列设置后的表格列（操作列固定显示，不参与列设置）。
 * 20261027-chenweihua：前面加勾选列 —— 原型工具栏有「全选 / 反选」，
 * 页面上依赖勾选行的批量动作靠它驱动，没有勾选列就是死按钮。
 */
const columns = computed(() =>
  applyCrmColumnState([crmSelectionColumn(), ...baseColumns.value], columnState.value, ['actions'])
);

/** 导出列 = 当前可见列（不含操作列），表头文案与页面上看到的一致 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return OPPORTUNITY_COLUMN_DEFS.filter(column => visible.has(column.key)).map(column => ({
    key: column.key,
    title: column.title
  }));
});

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildOpportunityQuery({
    filters: filters.value,
    category: activeTab.value,
    pageNum: page.value,
    pageSize: pageSize.value
  })
}));

/** 「更多操作」下拉项 */
const moreOptions = [
  { label: '转为订单', key: 'order' },
  { label: '新建任务', key: 'task' },
  { label: '添加费用', key: 'expense' },
  { label: '添加产品报价', key: 'product' }
];

function handleMore(key: string): void {
  const row = firstChecked();
  if (!row) return;
  if (key === 'order') {
    actions.handleConvert(row).catch(() => undefined);
    return;
  }
  if (key === 'task') {
    actions.goTask(row);
    return;
  }
  if (key === 'expense') {
    actions.goExpense(row);
    return;
  }
  actions.openProduct(row);
}

/**
 * 底栏「更多操作⌄」（BP-14）。
 *
 * 20261105-chenweihua：原型的底栏下拉是「置顶记录 / 删除记录」两项
 * （Axure 注释写明「至少需选择1条数据」），与工具栏那个「更多操作」是两个不同的下拉。
 * 这一页此前只有工具栏的下拉 —— 现在把底栏这个补上。
 */
const footerMoreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(OPPORTUNITY_PERMS.edit.code)) options.push({ label: '置顶记录', key: 'top' });
  if (hasAuth(OPPORTUNITY_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function handleFooterMore(key: string): void {
  if (key === 'top') {
    // 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶记录」接上真接口。
    topActions.topSelected(checkedRowKeys.value);
    return;
  }
  batchRemove.removeSelected(checkedRowKeys.value);
}

const rowKey = (row: CrmOpportunity): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    loadData().catch(() => undefined);
  }
);

onMounted(() => {
  filters.value = { ...createOpportunityFilters(), keyword: store.keyword };
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="全部商机" description="从初步接洽到赢单转订单的全流程跟进。">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-opportunity-list__tabs" @update:value="handleTabChange">
      <NTabPane v-for="item in categoryOptions" :key="item.value" :name="item.value">
        <template #tab>{{ item.label }}</template>
      </NTabPane>
    </NTabs>

    <OpportunityFilterBar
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
      module="opportunity"
      :sort-state="sortState"
      list="list"
      :column-state="columnState"
      :query="exportQuery"
      :view-mode="viewMode"
      :export-columns="exportColumns"
      export-file-name="全部商机"
      :sort-fields="OPPORTUNITY_SORT_FIELDS"
      :column-defs="OPPORTUNITY_COLUMN_DEFS"
      :default-column-keys="OPPORTUNITY_DEFAULT_COLUMN_KEYS"
      :batch-disabled="!checkedRowKeys.length"
      :follow-mode="followMode"
      :show-follow-mode="true"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @update:view-mode="v => (viewMode = v)"
      @add="actions.openCreate"
      @import="importShow = true"
      @follow-mode="followMode = !followMode"
    >
      <template #actions>
        <NButton :disabled="!checkedRowKeys.length" @click="handleTransferSelected">转移商机</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleSmsSelected">发送短信</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleTeamSelected">添加协作</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleWonSelected">成交商机</NButton>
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
      :scroll-x="crmScrollX(columns)"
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
        <span class="crm-opportunity-list__card-title">{{ (row as unknown as CrmOpportunity).oppName }}</span>
      </template>
      <template #default="{ row }">
        <NDivider />
        <p>关联客户：{{ (row as unknown as CrmOpportunity).customerName || '—' }}</p>
        <p>报价总金额：¥ {{ (row as unknown as CrmOpportunity).amount ?? 0 }}</p>
        <p>商机阶段：{{ (row as unknown as CrmOpportunity).stage || '—' }}</p>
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
    >
      <template #actions>
        <NDropdown :options="footerMoreOptions" trigger="click" @select="handleFooterMore">
          <NButton size="small">更多操作 ▾</NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <OpportunityFormModal
      :show="actions.formShow.value"
      :opportunity="actions.editingOpportunity.value"
      :customer-options="customerOptions"
      :user-options="userOptions"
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
      :team="actions.teamingOpportunity.value?.team ?? []"
      :user-options="userOptions"
      :submitting="actions.submitting.value"
      @update:show="v => (actions.teamShow.value = v)"
      @submit="actions.submitTeam"
    />
    <CrmFollowupFormModal
      :show="actions.followupShow.value"
      biz-type="opportunity"
      :biz-id="actions.followupTarget.value?.id ?? ''"
      :biz-name="actions.followupTarget.value?.oppName"
      @update:show="v => (actions.followupShow.value = v)"
      @saved="afterWrite"
    />
    <CrmImportWizard
      :show="importShow"
      module="opportunity"
      @update:show="v => (importShow = v)"
      @imported="loadData"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-opportunity-list__tabs {
  margin-bottom: 12px;
}

.crm-opportunity-list__card-title {
  font-weight: 600;
}

.crm-opportunity-list__tip {
  margin-bottom: 8px;
}
</style>
