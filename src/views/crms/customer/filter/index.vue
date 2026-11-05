<script setup lang="ts">
/**
 * 客户高级筛选（原型《高级筛选》）
 *
 * 20261029-chenweihua：原型这一页 = 客户列表 + **九行高级筛选面板展开**，
 * 所以本页与客户列表共用同一套列定义 / 工具栏 / 底栏，只是：
 * - 面板默认展开（不是点「高级筛选」才出来）；
 * - 页头右侧是「快速搜索 + 设置字段段」；
 * - 表格默认列只有原型那 7 列（客户名称 / 客户状态 / 客户星级 / 首联系人 /
 *   手机号码 / 最后跟进 / 未跟进天数）；
 * - 底栏多一个「更多操作⌄」（Axure 注释原文：添加协作 / 重点关注 / 置顶记录 / 删除记录，
 *   且「至少需选择1条数据」）。
 *
 * <p>Axure 注释给出的硬约束（本页逐条兑现）：
 * - 导出 = 下拉（当前分类 / 选中数据），至少选择 1 条；
 * - 新建任务：至少 1 条、最多 10 条；
 * - 转移客户：至少 1 条；
 * - 移入公海：至少 1 条；
 * - 合并客户：必须同时选择 2 条；
 * - 批量编辑：至少 1 条。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmCustomerApi, crmTaskApi, moveCrmCustomerToPublic, setCrmCustomerKey } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { getLoginUser } from '@/utils/sso';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmTeamModal from '@/views/crms/components/CrmTeamModal.vue';
import CrmCustomerFilterBar from '@/views/crms/customer/components/CrmCustomerFilterBar.vue';
import CrmCustomerFormModal from '@/views/crms/customer/components/CrmCustomerFormModal.vue';
import CrmCustomerTransferModal from '@/views/crms/customer/components/CrmCustomerTransferModal.vue';
import CrmCustomerBatchModal from '@/views/crms/customer/components/CrmCustomerBatchModal.vue';
import CrmCustomerMergeModal from '@/views/crms/customer/components/CrmCustomerMergeModal.vue';
import CrmCustomerQuickSearch from '@/views/crms/customer/components/CrmCustomerQuickSearch.vue';
import CrmCustomerFilterFieldModal from '@/views/crms/customer/components/CrmCustomerFilterFieldModal.vue';
import {
  CUSTOMER_COLUMN_DEFS,
  CUSTOMER_COLUMN_SETTING_NOTE,
  CUSTOMER_COLUMN_SETTING_TITLE,
  CUSTOMER_DEFAULT_COLUMN_KEYS,
  CUSTOMER_SORT_FIELDS,
  buildCustomerColumns
} from '@/views/crms/customer/components/customerColumns';
import {
  CRM_CUSTOMER_FILTER_FIELD_DEFAULTS,
  CRM_CUSTOMER_FILTER_FIELD_MAX,
  CRM_CUSTOMER_FILTER_FIELD_MIN,
  CRM_CUSTOMER_QUICK_SEARCH
} from '@/views/crms/customer/components/customerQuickSearch';
import {
  buildCustomerQuery,
  createEmptyCustomerFilters,
  filterCustomerRowsOnCurrentPage,
  hasCurrentPageOnlyFilter
} from '@/views/crms/customer/components/customerFilters';
import { applyCrmColumnState, crmScrollX, loadCrmColumnState } from '@/views/crms/utils/column';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { CUSTOMER_PERMS } from '@/views/crms/customer/perms';
import { crmSortQuery } from '@/views/crms/utils/sort';
import { useCrmTop } from '@/views/crms/utils/top';
import type { CrmColumnState } from '@/views/crms/utils/column';
import type { CrmCustomerFilters } from '@/views/crms/customer/components/customerFilters';
import type { CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import type { CrmCustomer, CrmTeamMember } from '@/types/api/crms';

defineOptions({ name: 'CrmCustomerFilter' });

/** 本页默认可见的列 = 原型表头那 7 列 */
const FILTER_DEFAULT_COLUMN_KEYS = [
  'customerName',
  'status',
  'level',
  'firstContactName',
  'firstContactPhone',
  'lastFollowupTime',
  'noFollowupDays'
];

/** 「快速搜索」可参与匹配的字段（后端只有一个通用 keyword 入参，见下方说明） */
const SEARCH_FIELDS = [
  { label: '客户名称', key: 'customerName' },
  { label: '系统编号', key: 'customerNo' },
  { label: '手机号码', key: 'firstContactPhone' },
  { label: '首联系人', key: 'firstContactName' }
] as const;

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const store = useCrmStore();
const { hasAuth } = useAuth();
const userOptions = useCrmUserOptions();

const rows = ref<CrmCustomer[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createEmptyCustomerFilters());
/** 跟进模式：写完跟进的客户排到最后 */
const followMode = ref(false);
/** 参与快速搜索的字段 */
const searchFieldKeys = ref<string[]>(['customerName', 'customerNo']);

const columnState = ref<CrmColumnState>(
  loadCrmColumnState('customer', 'filter', {
    allKeys: CUSTOMER_DEFAULT_COLUMN_KEYS,
    visibleDefaults: FILTER_DEFAULT_COLUMN_KEYS
  })
);
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

/** 批量导入向导 */
const importShow = ref(false);
/** 快速搜索面板 */
const quickSearchShow = ref(false);
/** 设置筛选字段弹窗 */
const filterFieldShow = ref(false);
/** 面板上要显示哪些筛选字段（原型《设置字段》） */
const visibleFields = ref<string[]>([...CRM_CUSTOMER_FILTER_FIELD_DEFAULTS]);
/** 当前生效的快速搜索方案 id */
const quickSearchId = ref('');

/** 列设置面板的标题与说明（原型《自定义显示列项》） */
const columnSettingTitle = CUSTOMER_COLUMN_SETTING_TITLE;
const columnSettingNote = CUSTOMER_COLUMN_SETTING_NOTE;

/**
 * 设置筛选字段：原型写死「不得少于5项，最多支持7个」，越界直接拦。
 *
 * 20261029-chenweihua：少于 5 项面板会太空、多于 7 项会被撑出屏幕，
 * 所以这里按原型拦，不让用户把面板配成一个空壳或者撑爆。
 */
function handleVisibleFieldsChange(next: string[]): void {
  if (next.length > CRM_CUSTOMER_FILTER_FIELD_MAX) {
    message.warning(`最多支持 ${CRM_CUSTOMER_FILTER_FIELD_MAX} 个筛选字段`);
    return;
  }
  if (next.length < CRM_CUSTOMER_FILTER_FIELD_MIN) {
    message.warning(`筛选字段不得少于 ${CRM_CUSTOMER_FILTER_FIELD_MIN} 个`);
    return;
  }
  visibleFields.value = next;
}

/** 点快速搜索方案：把方案里的筛选条件套回当前筛选 */
function handleQuickSearchApply(item: { id: string; filters: Record<string, unknown> }): void {
  filters.value = { ...createEmptyCustomerFilters(), ...(item.filters as Partial<CrmCustomerFilters>) };
  quickSearchId.value = item.id;
  quickSearchShow.value = false;
}

const formShow = ref(false);
const editingCustomer = ref<CrmCustomer | null>(null);
const transferShow = ref(false);
const transferringCustomer = ref<CrmCustomer | null>(null);
const batchShow = ref(false);
const mergeShow = ref(false);
const teamShow = ref(false);
const teamingCustomer = ref<CrmCustomer | null>(null);

const checkedCustomers = computed(() => rows.value.filter(row => checkedRowKeys.value.includes(row.id)));

/**
 * 当前页按「参与搜索的字段」再过一遍。
 *
 * 20261029-chenweihua：后端只有一个通用 keyword 入参（客户名称 / 编号），
 * 手机号码与首联系人只能在前端对已加载的这一页里匹配 —— 页面上有明确标注。
 */
function filterBySearchFields(list: CrmCustomer[]): CrmCustomer[] {
  const word = filters.value.keyword.trim().toLowerCase();
  if (!word) return list;
  const fields = searchFieldKeys.value.length ? searchFieldKeys.value : ['customerName'];
  return list.filter(row =>
    fields.some(field => {
      const value = row[field as keyof CrmCustomer];
      return typeof value === 'string' && value.toLowerCase().includes(word);
    })
  );
}

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCustomerApi.page({
      ...buildCustomerQuery(filters.value, store.scope),
      ...crmSortQuery(sortState.value)
    });
    // 20261027-chenweihua：下次跟进时间 / 首字母 / 归属人员多选后端没有入参，只对当前页过滤
    rows.value = filterBySearchFields(filterCustomerRowsOnCurrentPage(res.rows, filters.value));
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    // 20261030-chenweihua（BP-02）：排序交给服务端，改了排序就回服务端重查
    loadData().catch(() => undefined);
  }
);

function handleSearch(): void {
  page.value = 1;
  store.setKeyword(filters.value.keyword);
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createEmptyCustomerFilters();
  page.value = 1;
  store.setKeyword('');
  loadData().catch(() => undefined);
}

/** 可清空的输入框回传 null，这里统一收敛成空串 */
function onKeywordChange(value: string | null): void {
  filters.value = { ...filters.value, keyword: value ?? '' };
}

function afterWrite(): void {
  checkedRowKeys.value = [];
  store.bump();
  loadData().catch(() => undefined);
}

/**
 * 置顶动作（BP-14）。
 *
 * 20261105-chenweihua：行内「置顶」按钮与底栏「置顶记录」是同一个动作，
 * 逻辑放在 {@link useCrmTop} 里共用。
 */
const topActions = useCrmTop({ domain: 'customer', label: '客户', onWrite: afterWrite });

function openCreate(): void {
  editingCustomer.value = null;
  formShow.value = true;
}

function openEdit(row: CrmCustomer): void {
  editingCustomer.value = row;
  formShow.value = true;
}

function openTransfer(row: CrmCustomer): void {
  transferringCustomer.value = row;
  transferShow.value = true;
}

/**
 * 工具栏「导入」：打开共享的批量导入向导。
 *
 * 20261102-chenweihua（BP-06）：向导四步（上传 → 预览 → 入库 → 导入记录）全走真实接口；
 * 该域**支不支持**导入由后端声明（`GET /crm/import/modules`）——
 * 未接入的域「导入」按钮是禁用态并写清原因，不给点了没反应的死入口。
 */
function handleImport(): void {
  importShow.value = true;
}

function handleRemove(row: CrmCustomer): void {
  dialog.warning({
    title: '删除客户',
    content: `确认删除客户「${row.customerName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCustomerApi.remove(row.id);
        message.success('客户已删除');
        afterWrite();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 工具栏「转移客户」：至少 1 条 */
function openTransferSelected(): void {
  const row = checkedCustomers.value[0];
  if (!row) {
    message.warning('转移客户至少需选择1条数据');
    return;
  }
  openTransfer(row);
}

/** 工具栏「移入公海」：至少 1 条（接口是逐条的，只能串行发） */
async function moveSelectedToPublic(): Promise<void> {
  const targets = checkedCustomers.value;
  if (!targets.length) {
    message.warning('移入公海至少需选择1条数据');
    return;
  }
  loading.value = true;
  try {
    await targets.reduce<Promise<void>>(
      (chain, target) =>
        chain.then(async () => {
          await moveCrmCustomerToPublic(target.id);
        }),
      Promise.resolve()
    );
    message.success(`已将 ${targets.length} 个客户移入公海`);
    afterWrite();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    loading.value = false;
  }
}

/** 工具栏「合并客户」：必须同时选择 2 条 */
function openMerge(): void {
  if (checkedCustomers.value.length < 2) {
    message.warning('合并客户必须同时选择2条数据');
    return;
  }
  mergeShow.value = true;
}

/** 工具栏「新建任务」：至少 1 条、最多 10 条 */
function createTaskForSelected(): void {
  const targets = checkedCustomers.value;
  if (!targets.length) {
    message.warning('新建任务至少需选择1条数据');
    return;
  }
  if (targets.length > 10) {
    message.warning('最多只能对10条数据新建任务');
    return;
  }
  dialog.warning({
    title: '新建任务',
    content: `将为选中的 ${targets.length} 位客户各创建一条跟进任务，确认继续？`,
    positiveText: '确认创建',
    negativeText: '取消',
    onPositiveClick: async () => {
      const loginUser = getLoginUser();
      const deadline = new Date();
      deadline.setHours(18, 0, 0, 0);
      const deadlineText = `${deadline.getFullYear()}-${String(deadline.getMonth() + 1).padStart(2, '0')}-${String(
        deadline.getDate()
      ).padStart(2, '0')} 18:00:00`;
      try {
        await targets.reduce<Promise<void>>(
          (chain, target) =>
            chain.then(async () => {
              await crmTaskApi.create({
                title: `跟进 ${target.customerName}`,
                taskType: 'followup',
                bizType: 'customer',
                bizId: target.id,
                bizName: target.customerName,
                deadline: deadlineText,
                ownerId: loginUser?.userId,
                ownerName: loginUser?.name,
                remark: '客户高级筛选页批量新建'
              });
            }),
          Promise.resolve()
        );
        message.success(`已为 ${targets.length} 位客户创建跟进任务`);
        afterWrite();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 底栏「更多操作⌄」 */
function handleMoreAction(key: string): void {
  if (!checkedRowKeys.value.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  if (key === 'collaborate') {
    teamingCustomer.value = checkedCustomers.value[0] ?? null;
    teamShow.value = true;
    return;
  }
  if (key === 'key') {
    setSelectedAsKey().catch(() => undefined);
    return;
  }
  if (key === 'top') {
    // 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶记录」接上真接口。
    topActions.topSelected(checkedRowKeys.value);
    return;
  }
  removeSelected();
}

/** 底栏「重点关注」：把勾选的客户设为重点 */
async function setSelectedAsKey(): Promise<void> {
  const targets = checkedCustomers.value;
  try {
    await targets.reduce<Promise<void>>(
      (chain, target) =>
        chain.then(async () => {
          await setCrmCustomerKey(target.id, true);
        }),
      Promise.resolve()
    );
    message.success(`已把 ${targets.length} 个客户设为重点客户`);
    afterWrite();
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  }
}

/** 底栏「删除记录」：逐条删 */
function removeSelected(): void {
  const targets = checkedCustomers.value;
  dialog.warning({
    title: '删除客户',
    content: `确认删除选中的 ${targets.length} 个客户？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await targets.reduce<Promise<void>>(
          (chain, target) =>
            chain.then(async () => {
              await crmCustomerApi.remove(target.id);
            }),
          Promise.resolve()
        );
        message.success(`已删除 ${targets.length} 个客户`);
        afterWrite();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 底栏「添加协作」提交：协作人整体回写客户的 team */
async function submitTeam(team: CrmTeamMember[]): Promise<void> {
  const target = teamingCustomer.value;
  if (!target) return;
  try {
    // 20261104-chenweihua：后端客户 update 必须带 customerName（要校验唯一性并写回该列），
    // 只传 id + team 会被判「客户名称不能为空」。
    // team 由 api 层按后端 CustomerCmd.team（String 列）序列化，这里仍按数组传。
    await crmCustomerApi.update({ id: target.id, customerName: target.customerName, team });
    message.success('协作人已更新');
    teamShow.value = false;
    afterWrite();
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  }
}

const columns = computed(() =>
  applyCrmColumnState(
    buildCustomerColumns({
      onEdit: row => openEdit(row),
      onRemove: row => handleRemove(row),
      onFollowup: row => router.push({ path: '/crms/followup/list', query: { bizType: 'customer', bizId: row.id } }),
      onTransfer: hasAuth(CUSTOMER_PERMS.transfer.code) ? row => openTransfer(row) : undefined,
      onToPublic: hasAuth(CUSTOMER_PERMS.transfer.code)
        ? row => {
            moveCrmCustomerToPublic(row.id)
              .then(() => {
                message.success(`已将客户「${row.customerName}」移入公海`);
                afterWrite();
              })
              .catch(() => undefined);
          }
        : undefined,
      onToggleTop: hasAuth(CUSTOMER_PERMS.edit.code) ? row => topActions.toggleTop(row) : undefined
    }),
    columnState.value,
    // 操作列固定显示：它是这一页的落点，藏起来用户会以为页面坏了
    ['actions']
  )
);

const rowKey = (row: CrmCustomer): string => row.id;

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

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildCustomerQuery(filters.value, store.scope)
}));

/** 导出列 = 当前可见列（不含操作列），表头文案与页面上看到的一致 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return CUSTOMER_COLUMN_DEFS.filter(column => visible.has(column.key)).map(column => ({
    key: column.key,
    title: column.title
  }));
});

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  filters.value = { ...createEmptyCustomerFilters(), keyword: store.keyword };
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="高级筛选" description="按多条件组合出目标客户，并对其批量执行动作。">
    <template #extra>
      <NSpace :size="8" align="center">
        <NInput
          class="crm-customer-filter__search"
          :value="filters.keyword"
          placeholder="快速搜索"
          clearable
          @update:value="onKeywordChange"
          @keyup.enter="handleSearch"
        />
        <NButton @click="filterFieldShow = true">设置字段</NButton>
        <NPopover trigger="click" placement="bottom-end">
          <template #trigger>
            <NButton>
              <template #icon>
                <span>⚙</span>
              </template>
              搜索项
            </NButton>
          </template>
          <div class="crm-customer-filter__fields">
            <NText depth="3">参与快速搜索的字段</NText>
            <NCheckboxGroup :value="searchFieldKeys" @update:value="v => (searchFieldKeys = v as string[])">
              <NSpace vertical :size="4">
                <NCheckbox v-for="field in SEARCH_FIELDS" :key="field.key" :value="field.key">
                  {{ field.label }}
                </NCheckbox>
              </NSpace>
            </NCheckboxGroup>
            <NText depth="3" class="crm-customer-filter__fields-tip">
              后端只有一个通用关键字入参，手机号码与首联系人只对已加载的这一页生效。
            </NText>
          </div>
        </NPopover>
        <NButton @click="quickSearchShow = true">{{ CRM_CUSTOMER_QUICK_SEARCH.panelTitle }}</NButton>
      </NSpace>
    </template>

    <CrmCustomerFilterBar
      :filters="filters"
      :loading="loading"
      :show-keyword="false"
      :visible-fields="visibleFields"
      advanced-default-open
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NAlert
      v-if="hasCurrentPageOnlyFilter(filters)"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-customer-filter__tip"
    >
      「下次跟进时间 / 首字母筛选 / 归属人员（多选）」后端分页查询没有对应入参，这三项当前只对已加载的这一页生效。
    </NAlert>

    <CrmListToolbar
      module="customer"
      list="filter"
      :sort-state="sortState"
      :column-state="columnState"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="客户高级筛选"
      :sort-fields="CUSTOMER_SORT_FIELDS"
      :column-defs="CUSTOMER_COLUMN_DEFS"
      :default-column-keys="FILTER_DEFAULT_COLUMN_KEYS"
      :column-setting-title="columnSettingTitle"
      :column-setting-note="columnSettingNote"
      :column-setting-sortable="true"
      :batch-disabled="!checkedRowKeys.length"
      :follow-mode="followMode"
      :show-follow-mode="true"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @add="openCreate"
      @import="handleImport"
      @batch-edit="batchShow = true"
      @follow-mode="followMode = !followMode"
    >
      <template #actions>
        <NButton :disabled="!checkedRowKeys.length" @click="createTaskForSelected">新建任务</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="openTransferSelected">转移客户</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="moveSelectedToPublic">移入公海</NButton>
        <NButton :disabled="checkedRowKeys.length < 2" @click="openMerge">合并客户</NButton>
      </template>
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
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
        <NDropdown
          trigger="click"
          :options="[
            { label: '添加协作', key: 'collaborate' },
            { label: '重点关注', key: 'key' },
            { label: '置顶记录', key: 'top' },
            { label: '删除记录', key: 'remove' }
          ]"
          @select="handleMoreAction"
        >
          <NButton size="small">更多操作 ▾</NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <CrmCustomerFormModal
      :show="formShow"
      :customer="editingCustomer"
      @update:show="v => (formShow = v)"
      @saved="afterWrite"
    />
    <CrmCustomerTransferModal
      :show="transferShow"
      :customer="transferringCustomer"
      @update:show="v => (transferShow = v)"
      @saved="afterWrite"
    />
    <CrmCustomerBatchModal
      :show="batchShow"
      :ids="checkedRowKeys"
      @update:show="v => (batchShow = v)"
      @saved="afterWrite"
    />
    <CrmImportWizard :show="importShow" module="customer" @update:show="v => (importShow = v)" @imported="afterWrite" />

    <CrmCustomerQuickSearch
      :show="quickSearchShow"
      :filters="filters"
      :active-id="quickSearchId"
      @update:show="v => (quickSearchShow = v)"
      @apply="handleQuickSearchApply"
    />

    <CrmCustomerFilterFieldModal
      :show="filterFieldShow"
      :value="visibleFields"
      @update:show="v => (filterFieldShow = v)"
      @update:value="handleVisibleFieldsChange"
    />

    <CrmCustomerMergeModal
      :show="mergeShow"
      :candidates="checkedCustomers"
      @update:show="v => (mergeShow = v)"
      @saved="afterWrite"
    />
    <CrmTeamModal
      :show="teamShow"
      :team="teamingCustomer?.team ?? []"
      :user-options="userOptions.options.value"
      :submitting="loading"
      @update:show="v => (teamShow = v)"
      @submit="submitTeam"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-customer-filter__search {
  width: 200px;
}

.crm-customer-filter__tip {
  margin-bottom: 8px;
}

.crm-customer-filter__fields {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 180px;
}

.crm-customer-filter__fields-tip {
  font-size: 12px;
}
</style>
