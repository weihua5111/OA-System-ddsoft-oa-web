<script setup lang="ts">
/**
 * 客户列表（结构级 1:1 对齐 Axure 原型《客户列表》/《高级筛选》）
 *
 * 20261026-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签（一层 6 个）</b>：全部客户 / 我的客户 / 下属客户 / 重点客户 / 我协作的 / 下属协作的。
 * 早先的版本把「全部 / 我的 / 下属 / 我协作的」放在页面右上角（extra 槽），
 * 「重点 / 保护」放在第二行 —— 与原型的页签位置和数量都对不上，
 * 这一版统一成原型的一层页签。
 *
 * <p><b>筛选栏</b>：搜索关键词 / 客户状态 / 客户类型 / 客户星级 / 最后跟进(日期区间) / 查询 / 重置 / 高级筛选。
 * 原型把「客户来源 / 所属行业 / 所在城市」放进了高级筛选面板，
 * 主筛选行只留这五项 + 查询重置。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 / 新建任务 / 转移客户 / 移入公海 / 合并客户 / 批量编辑 / 跟进模式 / 排序 / 列设置。
 *
 * <p><b>默认 8 列</b>：客户名称 / 客户状态 / 客户星级 / 首联系人 / 手机号码 / 最后跟进 / 未跟进天数 / 操作。
 *
 * <p><b>行内动作</b>：跟进 / 编辑 / 置顶 / 删除。
 * 「置顶」后端没有对应字段（库里只有 is_key 重点客户），
 * 所以这一行只有 跟进 / 编辑 / 删除 —— 不给一个点了没反应的死按钮。
 *
 * <p><b>已知差距</b>：后端列表接口没有排序参数，排序只能对当前页生效；
 * 「高级筛选」里的「首字母筛选 / 下次跟进时间 / 保护到期时间」等高级条件本轮未接后端。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmCustomerApi, moveCrmCustomerToPublic, setCrmCustomerKey } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import type { CrmScope } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import CrmCardList from '@/views/cmrs/components/CrmCardList.vue';
import CrmCustomerFilterBar from '@/views/cmrs/customer/components/CrmCustomerFilterBar.vue';
import CrmCustomerFormModal from '@/views/cmrs/customer/components/CrmCustomerFormModal.vue';
import CrmCustomerTransferModal from '@/views/cmrs/customer/components/CrmCustomerTransferModal.vue';
import CrmCustomerBatchModal from '@/views/cmrs/customer/components/CrmCustomerBatchModal.vue';
import CrmCustomerMergeModal from '@/views/cmrs/customer/components/CrmCustomerMergeModal.vue';
import CrmFollowupFormModal from '@/views/cmrs/followup/components/CrmFollowupFormModal.vue';
import {
  CRM_CUSTOMER_SCROLL_X,
  CUSTOMER_COLUMN_DEFS,
  CUSTOMER_DEFAULT_COLUMN_KEYS,
  CUSTOMER_SORT_FIELDS,
  buildCustomerColumns
} from '@/views/cmrs/customer/components/customerColumns';
import {
  buildCustomerQuery,
  createEmptyCustomerFilters,
  filterCustomerRowsOnCurrentPage,
  hasCurrentPageOnlyFilter
} from '@/views/cmrs/customer/components/customerFilters';
import { applyCrmColumnState, loadCrmColumnState } from '@/views/cmrs/utils/column';
import { useCrmUserOptions } from '@/views/cmrs/customer/components/useCrmUserOptions';
import { CUSTOMER_PERMS } from '@/views/cmrs/customer/perms';
import type { CrmColumnState } from '@/views/cmrs/utils/column';
import type { CrmSortState } from '@/views/cmrs/components/CrmSortPopover.vue';
import type { CrmViewMode } from '@/views/cmrs/components/CrmViewSwitch.vue';
import type { CrmCustomer } from '@/types/api/cmrs';
import type { CrmCustomerCategory } from '@/views/cmrs/customer/components/customerFilters';

defineOptions({ name: 'CrmCustomerList' });

const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth, hasRole } = useAuth();
const userOptions = useCrmUserOptions();

/**
 * 「全部」这一档只有超管能真的看到全量（契约 §2.2），
 * 普通用户拿到的仍是收敛后的数据 —— 与其给个名不副实的页签，不如不显示。
 */
const isSuper = hasRole(['superadmin', 'admin']);

const rows = ref<CrmCustomer[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createEmptyCustomerFilters());
/** 客户分类（重点 / 保护），与页签的数据范围切换是两回事 */
const category = ref<CrmCustomerCategory>('all');
/** 列设置状态：勾选集合 + 完整列顺序 */
const columnState = ref<CrmColumnState>(
  loadCrmColumnState('customer', 'list', {
    allKeys: CUSTOMER_DEFAULT_COLUMN_KEYS,
    visibleDefaults: CUSTOMER_DEFAULT_COLUMN_KEYS
  })
);
/** 排序状态（当前页排序，后端暂无排序参数） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });
/** 视图模式 */
const viewMode = ref<CrmViewMode>('list');
/** 跟进模式：写完跟进后把该客户排到最后 */
const followMode = ref(false);

const formShow = ref(false);
const editingCustomer = ref<CrmCustomer | null>(null);
const transferShow = ref(false);
const transferringCustomer = ref<CrmCustomer | null>(null);
const batchShow = ref(false);
const mergeShow = ref(false);
const followupShow = ref(false);
const followupTarget = ref<CrmCustomer | null>(null);

/**
 * 原型页签。
 *
 * 20261026-chenweihua：页签的值 = 「数据范围口径 + 客户分类」两者的组合，
 * 切页签要同时改这两个 —— 只改口径不改分类，「重点客户」页签就会带上全部客户。
 */
const CUSTOMER_TABS = computed(() => {
  const tabs = [
    { key: 'all', label: '全部客户', scope: 'all' as CrmScope, category: 'all' as CrmCustomerCategory },
    { key: 'mine', label: '我的客户', scope: 'mine' as CrmScope, category: 'all' as CrmCustomerCategory },
    { key: 'subordinate', label: '下属客户', scope: 'subordinate' as CrmScope, category: 'all' as CrmCustomerCategory },
    { key: 'key', label: '重点客户', scope: 'mine' as CrmScope, category: 'key' as CrmCustomerCategory },
    {
      key: 'collaborated',
      label: '我协作的',
      scope: 'collaborated' as CrmScope,
      category: 'all' as CrmCustomerCategory
    },
    {
      key: 'subordinate-collaborated',
      label: '下属协作的',
      scope: 'subordinate' as CrmScope,
      category: 'all' as CrmCustomerCategory
    }
  ];
  // 20261026-chenweihua：「全部客户」只有超管拿得到真全量，非超管显示这一档等于骗人
  return isSuper ? tabs : tabs.filter(tab => tab.key !== 'all');
});

/** 当前页签 */
const activeTab = ref('mine');

/**
 * 取数。
 *
 * 20261026-chenweihua：排序在**取数之后**做 —— 后端列表接口没有排序参数，
 * 先把当前页排好再渲染，是这一轮能兑现的排序能力；
 * 等后端补上排序参数后，把这段换成传给后端即可，界面行为不变。
 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCustomerApi.page(buildCustomerQuery(filters.value, store.scope, category.value));
    // 20261027-chenweihua：下次跟进时间 / 首字母 / 归属人员多选后端没有入参，只对当前页过滤
    rows.value = sortRows(filterCustomerRowsOnCurrentPage(res.rows, filters.value));
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

/** 按排序状态排当前页 */
function sortRows(list: CrmCustomer[]): CrmCustomer[] {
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
function pickSortValue(row: CrmCustomer, field: string): number | string | null {
  const value = row[field as keyof CrmCustomer];
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value;
  return null;
}

/** 任何写操作后 bump：store 版本号变化会触发本页和其它页面一起重取 */
function afterWrite(): void {
  checkedRowKeys.value = [];
  store.bump();
}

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

/** 切页签：同时改数据范围与客户分类 */
function handleTabChange(key: string): void {
  const tab = CUSTOMER_TABS.value.find(item => item.key === key);
  if (!tab) return;
  activeTab.value = key;
  store.setScope(tab.scope);
  category.value = tab.category;
  page.value = 1;
  loadData().catch(() => undefined);
}

function goDetail(id: string): void {
  router.push({ path: '/cmrs/customer/detail', query: { id } });
}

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

/** 工具栏上的「转移客户」：勾选一行才能转 */
function openTransferSelected(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一位客户');
    return;
  }
  openTransfer(row);
}

/** 工具栏上的「移入公海」：勾选一行才能移 */
function handleToPublicSelected(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一位客户');
    return;
  }
  handleToPublic(row);
}

function openBatch(): void {
  batchShow.value = true;
}

function openMerge(): void {
  if (checkedRowKeys.value.length < 2) {
    message.warning('合并客户需要勾选两位以上客户');
    return;
  }
  mergeShow.value = true;
}

function openFollowup(row: CrmCustomer): void {
  followupTarget.value = row;
  followupShow.value = true;
}

/** 工具栏「导入」：后端导入流程接口本轮不具备，这里给出明确说明而不是一个假入口 */
function handleImport(): void {
  message.info('批量导入流程尚未接入，导入记录页可查看历史导入');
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
        // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

function handleToPublic(row: CrmCustomer): void {
  dialog.warning({
    title: '移入公海',
    content: `确认把客户「${row.customerName}」移入公海？移入后其他同事可领取该客户。`,
    positiveText: '确认移入',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await moveCrmCustomerToPublic(row.id);
        message.success('客户已移入公海');
        afterWrite();
      } catch {
        // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

async function handleToggleKey(row: CrmCustomer): Promise<void> {
  try {
    await setCrmCustomerKey(row.id, !row.isKey);
    message.success(row.isKey ? '已取消重点客户' : '已设为重点客户');
    afterWrite();
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  }
}

/** 创建人 id → 姓名（用于「创建人员」列） */
const createByNames = computed(() => {
  const map: Record<string, string> = {};
  userOptions.options.value.forEach(item => {
    map[item.value] = item.name;
  });
  return map;
});

const columns = computed(() =>
  applyCrmColumnState(
    buildCustomerColumns(
      {
        onDetail: row => goDetail(row.id),
        onEdit: hasAuth(CUSTOMER_PERMS.edit.code) ? row => openEdit(row) : undefined,
        onRemove: hasAuth(CUSTOMER_PERMS.remove.code) ? row => handleRemove(row) : undefined,
        onTransfer: hasAuth(CUSTOMER_PERMS.transfer.code) ? row => openTransfer(row) : undefined,
        onToPublic: hasAuth(CUSTOMER_PERMS.transfer.code) ? row => handleToPublic(row) : undefined,
        onToggleKey: hasAuth(CUSTOMER_PERMS.edit.code)
          ? row => {
              handleToggleKey(row).catch(() => undefined);
            }
          : undefined,
        onFollowup: hasAuth(CUSTOMER_PERMS.edit.code) ? row => openFollowup(row) : undefined
      },
      createByNames.value
    ),
    columnState.value,
    // 操作列固定显示：它是这一页的落点，藏起来用户会以为页面坏了
    ['actions']
  )
);

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildCustomerQuery(filters.value, store.scope, category.value)
}));

/** 导出列 = 当前可见列（不含操作列），表头文案与页面上看到的一致 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return CUSTOMER_COLUMN_DEFS.filter(column => visible.has(column.key)).map(column => ({
    key: column.key,
    title: column.title
  }));
});

/** 待合并的客户：合并弹窗要的是客户对象，不是 id */
const mergeCandidates = computed(() => rows.value.filter(row => checkedRowKeys.value.includes(row.id)));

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

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    // 20261026-chenweihua：排序是纯前端行为，改了直接重排当前页，不必回服务端
    rows.value = sortRows(rows.value);
  }
);

onMounted(() => {
  // 关键词是列表页之间共享的（store 里的 keyword），进页面先接上
  filters.value = { ...createEmptyCustomerFilters(), keyword: store.keyword };
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="客户列表" description="线索转为客户后，跟进、商机、订单都挂在客户下面。">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-customer-list__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in CUSTOMER_TABS" :key="tab.key" :name="tab.key" :tab="tab.label" />
    </NTabs>

    <CrmCustomerFilterBar
      :filters="filters"
      :loading="loading"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NAlert
      v-if="hasCurrentPageOnlyFilter(filters)"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-customer-list__tip"
    >
      「下次跟进时间 / 首字母筛选 / 归属人员（多选）」后端分页查询没有对应入参，这三项当前只对已加载的这一页生效。
    </NAlert>

    <CrmListToolbar
      module="customer"
      :sort-state="sortState"
      list="list"
      :column-state="columnState"
      :query="exportQuery"
      :view-mode="viewMode"
      :export-columns="exportColumns"
      export-file-name="客户列表"
      :sort-fields="CUSTOMER_SORT_FIELDS"
      :column-defs="CUSTOMER_COLUMN_DEFS"
      :default-column-keys="CUSTOMER_DEFAULT_COLUMN_KEYS"
      :batch-disabled="!checkedRowKeys.length"
      :follow-mode="followMode"
      :show-follow-mode="true"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @update:view-mode="v => (viewMode = v)"
      @add="openCreate"
      @import="handleImport"
      @batch-edit="openBatch"
      @follow-mode="followMode = !followMode"
    >
      <template #actions>
        <NButton :disabled="!checkedRowKeys.length" @click="openTransferSelected">转移客户</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleToPublicSelected">移入公海</NButton>
        <NButton :disabled="checkedRowKeys.length < 2" @click="openMerge">合并客户</NButton>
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
      :scroll-x="CRM_CUSTOMER_SCROLL_X"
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
        <span class="crm-customer-list__card-title">{{ (row as unknown as CrmCustomer).customerName }}</span>
      </template>
      <template #default="{ row }">
        <NDivider />
        <p>状态：{{ (row as unknown as CrmCustomer).status }}</p>
        <p>星级：{{ (row as unknown as CrmCustomer).level }} 星</p>
        <p>首联系人：{{ (row as unknown as CrmCustomer).firstContactName || '—' }}</p>
        <p>手机号码：{{ (row as unknown as CrmCustomer).firstContactPhone || '—' }}</p>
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
    <CrmCustomerMergeModal
      :show="mergeShow"
      :candidates="mergeCandidates"
      @update:show="v => (mergeShow = v)"
      @saved="afterWrite"
    />
    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="customer"
      :biz-id="followupTarget?.id ?? ''"
      :biz-name="followupTarget?.customerName"
      @update:show="v => (followupShow = v)"
      @saved="afterWrite"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-customer-list__tabs {
  margin-bottom: 12px;
}

.crm-customer-list__tip {
  margin-top: 8px;
  margin-bottom: 8px;
}

.crm-customer-list__card-title {
  font-weight: 600;
}
</style>
