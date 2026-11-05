<script setup lang="ts">
/**
 * 销售线索（结构级 1:1 对齐 Axure 原型《销售线索》）
 *
 * 20261026-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>页签（一层 4 个）</b>：我的线索 / 下属的线索 / 全部线索 / 已转客户。
 * 早先的版本放在页面右上角且只有 3 个（我的 / 下属 / 已转客户），与原型对不上。
 *
 * <p><b>筛选栏</b>：搜索关键词 / 线索状态 / 线索来源 / 归属人员 / 最后跟进(日期区间) / 查询 / 重置 / 高级搜索。
 *
 * <p><b>工具栏</b>：添加 / 转为客户 / 导入 / 导出 / 发送短信 / 新建任务 / 跟进模式 / 排序 / 列设置。
 *
 * <p><b>默认 8 列</b>：客户名称 / 联系人姓名 / 手机号码 / 归属人员 / 线索状态 / 最后跟进 / 未跟进天数 / 操作。
 *
 * <p><b>行内动作</b>：跟进 / 编辑 / 置顶 / 删除。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 行内顺序按原型是 跟进 / 编辑 / 置顶 / 删除。
 *
 * 「高级搜索」面板里的扩展条件（尊称 / 角色 / 分类 / 修改时间…）本轮未接后端。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { convertCrmLead, crmLeadApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { useCrmTop } from '@/views/crms/utils/top';
import { useCrmBatchRemove } from '@/views/crms/utils/batch-remove';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmCardList from '@/views/crms/components/CrmCardList.vue';
import { applyCrmColumnState, crmScrollX, crmSelectionColumn, loadCrmColumnState } from '@/views/crms/utils/column';
import CrmLeadFormModal from '@/views/crms/lead/components/CrmLeadFormModal.vue';
import LeadAdvancedModal from '@/views/crms/lead/components/LeadAdvancedModal.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import {
  LEAD_COLUMN_DEFS,
  LEAD_DEFAULT_COLUMN_KEYS,
  LEAD_SORT_FIELDS,
  buildLeadColumns
} from '@/views/crms/lead/components/leadColumns';
import { applyLeadAdvancedQuery, createLeadAdvanced } from '@/views/crms/lead/components/leadAdvancedFilters';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_LEAD_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { LEAD_PERMS } from '@/views/crms/lead/perms';
import { FOLLOWUP_PERMS } from '@/views/crms/followup/perms';
import { crmSortQuery } from '@/views/crms/utils/sort';
import type { CrmColumnState } from '@/views/crms/utils/column';
import type { CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import type { CrmViewMode } from '@/views/crms/components/CrmViewSwitch.vue';
import type { LeadAdvancedValue } from '@/views/crms/lead/components/leadAdvancedFilters';
import type { CrmCustomerSource, CrmLead, CrmLeadQuery, CrmLeadStatus } from '@/types/api/crms';

defineOptions({ name: 'CrmLeadList' });

const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();
const userOptions = useCrmUserOptions();

const rows = ref<CrmLead[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref({
  keyword: '',
  status: null as CrmLeadStatus | null,
  source: null as CrmCustomerSource | null,
  ownerId: null as string | null,
  lastFollowupStart: null as string | null,
  lastFollowupEnd: null as string | null
});
/** 列设置状态 */
const columnState = ref<CrmColumnState>(
  loadCrmColumnState('lead', 'list', {
    allKeys: LEAD_DEFAULT_COLUMN_KEYS,
    visibleDefaults: LEAD_DEFAULT_COLUMN_KEYS
  })
);
/** 排序状态（BP-02：排序字段与方向随列表查询发给服务端） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });
/** 视图模式 */
const viewMode = ref<CrmViewMode>('list');
/** 跟进模式：写完跟进后把该线索排到最后 */
const followMode = ref(false);

const formShow = ref(false);
const editingLead = ref<CrmLead | null>(null);
const followupShow = ref(false);
const followupLead = ref<CrmLead | null>(null);
/** 高级搜索面板 */
const advanced = ref<LeadAdvancedValue>(createLeadAdvanced());
const advancedShow = ref(false);
/** 批量导入面板 */
const importShow = ref(false);

const statusOptions = buildCrmOptions(CRM_LEAD_STATUS_LABEL);
const sourceOptions = buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL);

/** 部门下拉（高级搜索面板的「所属部门」）：从人员目录去重生成，不写死选项 */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.options.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    map.set(item.deptId, item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/**
 * 原型页签。
 *
 * 20261026-chenweihua：页签 = 数据范围口径，
 * 「已转客户」那一档是状态筛选（线索状态=converted），与范围口径无关。
 */
const LEAD_TABS = [
  { key: 'mine', label: '我的线索', scope: 'mine' },
  { key: 'subordinate', label: '下属的线索', scope: 'subordinate' },
  { key: 'all', label: '全部线索', scope: 'all' },
  { key: 'converted', label: '已转客户', scope: 'all', status: 'converted' }
];

/** 当前页签 */
const activeTab = ref('mine');

/**
 * 组装线索查询参数。
 *
 * 20261026-chenweihua：契约 §4.2 的线索筛选项里没有 scope，分类靠透传 scope 参数实现
 * （后端 Query 加上同名字段即生效）；「已转客户」是契约里有的 status=converted，直接用状态筛。
 */
function buildLeadQuery(): CrmLeadQuery {
  const base: CrmLeadQuery = { keyword: filters.value.keyword.trim() || null };
  if (filters.value.status) base.status = filters.value.status;
  if (filters.value.source) base.source = filters.value.source;
  if (filters.value.ownerId) base.ownerId = filters.value.ownerId;
  if (filters.value.lastFollowupStart) base.lastFollowupStart = filters.value.lastFollowupStart;
  if (filters.value.lastFollowupEnd) base.lastFollowupEnd = filters.value.lastFollowupEnd;
  const tab = LEAD_TABS.find(item => item.key === activeTab.value);
  const scope = tab?.status === 'converted' ? 'all' : (tab?.scope ?? 'mine');
  const query = { ...base, scope } as CrmLeadQuery & { scope: string };
  if (tab?.status === 'converted') {
    query.status = 'converted';
  }
  // 20261030-chenweihua：高级搜索面板里补齐的值并进来（主筛选行填过的项以主筛选行为准）
  return applyLeadAdvancedQuery(query, advanced.value);
}

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({ ...buildLeadQuery() }));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmLeadApi.page({
      ...buildLeadQuery(),
      ...crmSortQuery(sortState.value)
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  store.setKeyword(filters.value.keyword);
  loadData().catch(() => undefined);
}

/** 下拉回传的是 string，枚举字段在这里收窄，避免把任意字符串塞进 Query */
function onStatusChange(value: string | null): void {
  filters.value.status = value as CrmLeadStatus | null;
}

function onSourceChange(value: string | null): void {
  filters.value.source = value as CrmCustomerSource | null;
}

/** 可清空的输入框回传 null，这里统一收敛成空串 */
function onKeywordChange(value: string | null): void {
  filters.value.keyword = value ?? '';
}

function handleReset(): void {
  filters.value = {
    keyword: '',
    status: null,
    source: null,
    ownerId: null,
    lastFollowupStart: null,
    lastFollowupEnd: null
  };
  advanced.value = createLeadAdvanced();
  page.value = 1;
  store.setKeyword('');
  loadData().catch(() => undefined);
}

/** 高级搜索面板里的「搜索」 */
function handleAdvancedSearch(): void {
  advancedShow.value = false;
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 切页签 */
function handleTabChange(key: string): void {
  activeTab.value = key;
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 最后跟进时间区间：Naive UI 的 daterange 回传毫秒时间戳 */
function onFollowupRangeChange(value: [number, number] | null): void {
  if (!value) {
    filters.value.lastFollowupStart = null;
    filters.value.lastFollowupEnd = null;
    return;
  }
  filters.value.lastFollowupStart = formatDateTime(value[0]);
  filters.value.lastFollowupEnd = formatDateTime(value[1]);
}

/** 毫秒时间戳 → yyyy-MM-dd HH:mm:ss */
function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

/** 解析回显用的时间戳 */
function followupRange(): [number, number] | null {
  const start = filters.value.lastFollowupStart;
  const end = filters.value.lastFollowupEnd;
  if (!start || !end) return null;
  const startAt = new Date(start.replace(' ', 'T')).getTime();
  const endAt = new Date(end.replace(' ', 'T')).getTime();
  if (Number.isNaN(startAt) || Number.isNaN(endAt)) return null;
  return [startAt, endAt];
}

async function handleConvert(row: CrmLead): Promise<void> {
  try {
    const customerId = await convertCrmLead(row.id);
    message.success('线索已转为客户');
    store.bump();
    if (customerId) router.push({ path: '/crms/customer/detail', query: { id: customerId } });
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  }
}

/** 工具栏「转为客户」：勾选一行才能转 */
function handleConvertSelected(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一条线索');
    return;
  }
  handleConvert(row).catch(() => undefined);
}

function openFollowup(row: CrmLead): void {
  followupLead.value = row;
  followupShow.value = true;
}

function goTask(row: CrmLead): void {
  router.push({
    path: '/crms/office/task',
    query: { bizType: 'lead', bizId: row.id, bizName: row.leadName }
  });
}

function handleCall(row: CrmLead): void {
  if (!row.contactPhone) {
    message.warning('该线索没有登记联系电话');
    return;
  }
  window.location.href = `tel:${row.contactPhone}`;
}

function goSms(row: CrmLead): void {
  router.push({
    path: '/crms/marketing/sms-task',
    query: { targetType: 'lead', targetIds: row.id }
  });
}

/** 工具栏「发送短信」：勾选一行才能发 */
function goSmsSelected(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一条线索');
    return;
  }
  goSms(row);
}

/** 工具栏「新建任务」：勾选一行才能建 */
function goTaskSelected(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一条线索');
    return;
  }
  goTask(row);
}

function openCreate(): void {
  editingLead.value = null;
  formShow.value = true;
}

function openEdit(row: CrmLead): void {
  editingLead.value = row;
  formShow.value = true;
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

function handleRemove(row: CrmLead): void {
  dialog.warning({
    title: '删除线索',
    content: `确认删除线索「${row.leadName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmLeadApi.remove(row.id);
        message.success('线索已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

/**
 * 置顶动作（BP-14）。
 *
 * 20261105-chenweihua：行内「置顶」按钮与底栏「置顶记录」是同一个动作，
 * 逻辑放在 {@link useCrmTop} 里共用。
 */
const topActions = useCrmTop({ domain: 'lead', label: '线索', onWrite: () => store.bump() });

const baseColumns = computed(() =>
  buildLeadColumns({
    onConvert: hasAuth(LEAD_PERMS.convert.code)
      ? row => {
          handleConvert(row).catch(() => undefined);
        }
      : undefined,
    onFollowup: hasAuth(FOLLOWUP_PERMS.add.code) ? row => openFollowup(row) : undefined,
    onTask: row => goTask(row),
    onCall: row => handleCall(row),
    onSms: row => goSms(row),
    onEdit: hasAuth(LEAD_PERMS.edit.code) ? row => openEdit(row) : undefined,
    onRemove: hasAuth(LEAD_PERMS.remove.code) ? row => handleRemove(row) : undefined,
    onToggleTop: hasAuth(LEAD_PERMS.edit.code) ? row => topActions.toggleTop(row) : undefined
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
  return LEAD_COLUMN_DEFS.filter(column => visible.has(column.key)).map(column => ({
    key: column.key,
    title: column.title
  }));
});

const rowKey = (row: CrmLead): string => row.id;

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

/**
 * 底栏「更多操作⌄」（BP-14）。
 *
 * 20261105-chenweihua：原型的底栏下拉是「置顶记录 / 删除记录」两项，
 * 此前这一页没有底栏下拉 —— 现在补上，两项都是对勾选行生效的批量动作。
 */
const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(LEAD_PERMS.edit.code)) options.push({ label: '置顶记录', key: 'top' });
  if (hasAuth(LEAD_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

/** 批量删除勾选行 */
const batchRemove = useCrmBatchRemove({
  domain: 'lead',
  label: '线索',
  removeOne: id => crmLeadApi.remove(id),
  onWrite: () => {
    checkedRowKeys.value = [];
    store.bump();
  }
});

function handleMoreSelect(key: string): void {
  if (key === 'top') {
    topActions.topSelected(checkedRowKeys.value);
    return;
  }
  batchRemove.removeSelected(checkedRowKeys.value);
}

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
  // 关键词是列表页之间共享的（store 里的 keyword），进页面先接上
  filters.value.keyword = store.keyword;
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="销售线索" description="线索是客户的前身，转成客户后才能挂商机与订单。">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-lead-list__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in LEAD_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <!-- 原型的主筛选行 -->
    <div class="crm-lead-list__filter crm-filter-row">
      <NInput
        class="crm-lead-list__keyword"
        :value="filters.keyword"
        placeholder="搜索关键词"
        clearable
        @update:value="onKeywordChange"
      />
      <NSelect
        class="crm-lead-list__item"
        :value="filters.status"
        :options="statusOptions"
        placeholder="线索状态"
        clearable
        @update:value="onStatusChange"
      />
      <NSelect
        class="crm-lead-list__item"
        :value="filters.source"
        :options="sourceOptions"
        placeholder="线索来源"
        clearable
        @update:value="onSourceChange"
      />
      <NSelect
        class="crm-lead-list__item"
        :value="filters.ownerId"
        :options="userOptions.options.value"
        :loading="userOptions.loading.value"
        filterable
        clearable
        placeholder="归属人员"
        @update:value="v => (filters.ownerId = v)"
      />
      <NDatePicker
        class="crm-lead-list__range"
        type="daterange"
        :value="followupRange()"
        clearable
        placeholder="最后跟进"
        @update:value="onFollowupRangeChange"
      />
      <NSpace :size="8" :wrap="false">
        <NButton type="primary" :loading="loading" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
        <NButton text type="primary" @click="advancedShow = true">高级搜索</NButton>
      </NSpace>
    </div>

    <CrmListToolbar
      module="lead"
      :sort-state="sortState"
      list="list"
      :column-state="columnState"
      :query="exportQuery"
      :view-mode="viewMode"
      :export-columns="exportColumns"
      export-file-name="销售线索"
      :sort-fields="LEAD_SORT_FIELDS"
      :column-defs="LEAD_COLUMN_DEFS"
      :default-column-keys="LEAD_DEFAULT_COLUMN_KEYS"
      :batch-disabled="!checkedRowKeys.length"
      :follow-mode="followMode"
      :show-follow-mode="true"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @update:view-mode="v => (viewMode = v)"
      @add="openCreate"
      @import="handleImport"
      @follow-mode="followMode = !followMode"
    >
      <template #actions>
        <NButton :disabled="!checkedRowKeys.length" @click="handleConvertSelected">转为客户</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="goSmsSelected">发送短信</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="goTaskSelected">新建任务</NButton>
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
        <span class="crm-lead-list__card-title">
          {{ (row as unknown as CrmLead).customerName || (row as unknown as CrmLead).leadName }}
        </span>
      </template>
      <template #default="{ row }">
        <NDivider />
        <p>联系人：{{ (row as unknown as CrmLead).contactName || '—' }}</p>
        <p>手机号码：{{ (row as unknown as CrmLead).contactPhone || '—' }}</p>
        <p>归属人员：{{ (row as unknown as CrmLead).ownerName || '—' }}</p>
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
        <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
          <NButton size="small">更多操作 ▾</NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <CrmLeadFormModal :show="formShow" :lead="editingLead" @update:show="v => (formShow = v)" @saved="store.bump()" />
    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="lead"
      :biz-id="followupLead?.id ?? ''"
      :biz-name="followupLead?.leadName"
      @update:show="v => (followupShow = v)"
      @saved="store.bump()"
    />

    <LeadAdvancedModal
      :show="advancedShow"
      :value="advanced"
      :user-options="userOptions.options.value"
      :dept-options="deptOptions"
      @update:show="v => (advancedShow = v)"
      @update:value="v => (advanced = v)"
      @search="handleAdvancedSearch"
    />

    <CrmImportWizard :show="importShow" module="lead" @update:show="v => (importShow = v)" @imported="loadData" />
  </CrmPageShell>
</template>

<style scoped>
.crm-lead-list__tabs {
  margin-bottom: 12px;
}

.crm-lead-list__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.crm-lead-list__keyword {
  width: 200px;
}

.crm-lead-list__item {
  width: 150px;
}

.crm-lead-list__range {
  width: 240px;
}

.crm-lead-list__card-title {
  font-weight: 600;
}
</style>
