<script setup lang="ts">
/**
 * 员工绩效（结构级 1:1 对齐原型《员工绩效》）
 *
 * 20261027-chenweihua：原型的版面 = 页签（全部绩效 / 我的绩效 / 下属绩效）→
 * 筛选行（选择部门 / 选择人员 / 选择日期 / 时间范围 / 查询 / 重置）→
 * 工具栏（导出 …，右侧「排序 / 列表⌄」）→ 宽表（人 × 20 项指标）。
 *
 * <p>20261027-chenweihua：**后端没有「员工绩效」这个聚合端点**，
 * 但 `/crm/stat/rank` 的三个维度刚好覆盖其中 6 项：
 * - dimension=amount → 成交金额（已通过审批的订单金额）+ 部门名；
 * - dimension=count  → 成交订单数 + 销量排名；
 * - dimension=customer → 新增客户数。
 * 其余 14 项（成交客户 / 转化率 / 联系记录 / 签到记录 / 新增商机 / 新增线索 /
 * 新增订单 / 未收款金额 / 已收款金额 / 退款金额 / 发票金额 / 费用金额 /
 * 提成金额 / 回款排名）没有对应接口，列位保留、值显示「—」，不拿估算值充数。
 *
 * <p>20261027-chenweihua：排序**只对当前页生效** —— 统计接口不接受排序参数，
 * 也不分页（一次返回全部人），页面上的分页是前端切片。
 */
import { computed, onMounted, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmRank } from '@/service/api/cmrs';
import { useAuthStore } from '@/store/modules/auth';
import type { CrmRankVO } from '@/types/api/cmrs';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import type { CrmSortState } from '@/views/cmrs/components/CrmSortPopover.vue';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import { formatCrmAmount } from '@/views/cmrs/utils/format';
import { OFFICE_DATE_PRESET_OPTIONS, resolveOfficeDateRange } from '@/views/cmrs/office/components/officeDatePreset';
import type { OfficeDatePresetKey } from '@/views/cmrs/office/components/officeDatePreset';
import {
  CRM_PERFORMANCE_SCROLL_X,
  PERFORMANCE_COLUMN_DEFS,
  PERFORMANCE_DEFAULT_COLUMN_KEYS,
  PERFORMANCE_SORT_FIELDS
} from './performanceColumns';

defineOptions({ name: 'CrmOfficePerformance' });

/** 页签 */
type PerformanceTab = 'all' | 'mine' | 'subordinate';

const PERFORMANCE_TABS: { key: PerformanceTab; label: string }[] = [
  { key: 'all', label: '全部绩效' },
  { key: 'mine', label: '我的绩效' },
  { key: 'subordinate', label: '下属绩效' }
];

/** 绩效行 */
interface PerformanceRow {
  key: string;
  ownerId: string;
  name: string;
  deptName: string;
  newCustomer: number | null;
  dealOrder: number | null;
  dealAmount: number | null;
  salesRank: number | null;
}

const authStore = useAuthStore();
const currentUserId = computed(() => String(authStore.userInfo.user?.userId ?? ''));

const loading = ref(false);
const rows = ref<PerformanceRow[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const page = ref(1);
const pageSize = ref(10);
const activeTab = ref<PerformanceTab>('all');
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

/** 筛选 */
const filters = ref({
  deptId: null as string | null,
  userId: null as string | null,
  preset: null as OfficeDatePresetKey | null,
  dateRange: null as [string, string] | null
});

/** 生效的日期区间：显式时间范围优先，否则用预设 */
const effectiveRange = computed(() => {
  const range = filters.value.dateRange;
  if (range && range.length === 2) return { dateStart: range[0], dateEnd: range[1] };
  const preset = filters.value.preset;
  if (preset) return resolveOfficeDateRange(preset);
  return { dateStart: '', dateEnd: '' };
});

/** 部门选项 */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** 按 id 建索引 */
function indexByOwner(list: CrmRankVO[]): Map<string, CrmRankVO> {
  const map = new Map<string, CrmRankVO>();
  list.forEach(item => map.set(item.ownerId, item));
  return map;
}

/** 合并三个维度的排名数据 */
function mergeRanks(amount: CrmRankVO[], count: CrmRankVO[], customer: CrmRankVO[]): PerformanceRow[] {
  const amountIndex = indexByOwner(amount);
  const countIndex = indexByOwner(count);
  const customerIndex = indexByOwner(customer);
  const ownerIds = new Set<string>([...amountIndex.keys(), ...countIndex.keys(), ...customerIndex.keys()]);
  const result: PerformanceRow[] = [];
  ownerIds.forEach(ownerId => {
    const amountRow = amountIndex.get(ownerId);
    const countRow = countIndex.get(ownerId);
    const customerRow = customerIndex.get(ownerId);
    result.push({
      key: ownerId,
      ownerId,
      name: amountRow?.ownerName ?? countRow?.ownerName ?? customerRow?.ownerName ?? ownerId,
      deptName: amountRow?.deptName ?? '—',
      newCustomer: customerRow ? customerRow.count : null,
      dealOrder: countRow ? countRow.count : null,
      dealAmount: amountRow ? amountRow.amount : null,
      salesRank: countRow ? countRow.rank : null
    });
  });
  result.sort((left, right) => (left.salesRank ?? 9999) - (right.salesRank ?? 9999));
  return result;
}

/** 部门 id → 部门名（筛选「按部门」时用） */
const deptNameById = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return map;
});

/** 按页签 + 筛选裁剪行 */
const scopedRows = computed(() => {
  let list = rows.value;
  if (activeTab.value === 'mine') {
    list = list.filter(row => row.ownerId === currentUserId.value);
  }
  if (activeTab.value === 'subordinate') {
    // 20261027-chenweihua：下属这一档当前与「我的」同口径 —— 后端没有部门树端口，
    // 统计接口也不接受「按部门取下属」的入参。
    list = list.filter(row => row.ownerId === currentUserId.value);
  }
  if (filters.value.deptId) {
    list = list.filter(row => row.deptName === deptNameById.value.get(filters.value.deptId ?? ''));
  }
  if (filters.value.userId) {
    list = list.filter(row => row.ownerId === filters.value.userId);
  }
  return list;
});

/** 排序（纯前端） */
const sortedRows = computed(() => {
  const list = scopedRows.value;
  const field = sortState.value.field;
  if (!field) return list;
  const direction = sortState.value.order === 'asc' ? 1 : -1;
  return [...list].sort((left, right) => {
    const a = pickSortValue(left, field);
    const b = pickSortValue(right, field);
    if (a === b) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a > b ? direction : -direction;
  });
});

/** 取排序用的值 */
function pickSortValue(row: PerformanceRow, field: string): number | string | null {
  if (field === 'name') return row.name;
  if (field === 'deptName') return row.deptName;
  if (field === 'newCustomer') return row.newCustomer;
  if (field === 'dealOrder') return row.dealOrder;
  if (field === 'dealAmount') return row.dealAmount;
  if (field === 'salesRank') return row.salesRank;
  return null;
}

/** 前端分页切片 */
const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return sortedRows.value.slice(start, start + pageSize.value);
});

/** 表格列 */
const baseColumns = computed<DataTableColumns<PerformanceRow>>(() => [
  { title: '姓名', key: 'name', width: 120, fixed: 'left' },
  { title: '所属部门', key: 'deptName', width: 140, fixed: 'left' },
  { title: '新增客户', key: 'newCustomer', width: 110, align: 'right', render: row => renderMetric(row.newCustomer) },
  { title: '成交客户', key: 'dealCustomer', width: 110, align: 'right', render: () => '—' },
  { title: '转化率', key: 'conversionRate', width: 100, align: 'right', render: () => '—' },
  { title: '联系记录', key: 'contactRecord', width: 110, align: 'right', render: () => '—' },
  { title: '新增商机', key: 'newOpportunity', width: 110, align: 'right', render: () => '—' },
  { title: '新增线索', key: 'newLead', width: 110, align: 'right', render: () => '—' },
  { title: '新增订单', key: 'newOrder', width: 110, align: 'right', render: () => '—' },
  { title: '成交订单', key: 'dealOrder', width: 110, align: 'right', render: row => renderMetric(row.dealOrder) },
  { title: '成交金额', key: 'dealAmount', width: 140, align: 'right', render: row => renderAmount(row.dealAmount) },
  { title: '未收款金额', key: 'unpaidAmount', width: 140, align: 'right', render: () => '—' },
  { title: '已收款金额', key: 'paidAmount', width: 140, align: 'right', render: () => '—' },
  { title: '退款金额', key: 'refundAmount', width: 130, align: 'right', render: () => '—' },
  { title: '发票金额', key: 'invoiceAmount', width: 130, align: 'right', render: () => '—' },
  { title: '费用金额', key: 'expenseAmount', width: 130, align: 'right', render: () => '—' },
  { title: '提成金额', key: 'commissionAmount', width: 130, align: 'right', render: () => '—' },
  { title: '销量排名', key: 'salesRank', width: 110, align: 'right', render: row => renderMetric(row.salesRank) }
]);

/** 有值显示值，没值显示「—」 */
function renderMetric(value: number | null): string {
  return value === null ? '—' : String(value);
}

/** 金额展示 */
function renderAmount(value: number | null): string {
  return value === null ? '—' : formatCrmAmount(value);
}

const {
  columns,
  defs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'performance',
  list: 'list',
  defaultKeys: PERFORMANCE_DEFAULT_COLUMN_KEYS,
  fixedKeys: [],
  columnDefs: PERFORMANCE_COLUMN_DEFS
});

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  dateStart: effectiveRange.value.dateStart || undefined,
  dateEnd: effectiveRange.value.dateEnd || undefined
}));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const range = effectiveRange.value;
    const params = {
      dateStart: range.dateStart || undefined,
      dateEnd: range.dateEnd || undefined
    };
    const [amount, count, customer] = await Promise.all([
      fetchCrmRank({ ...params, dimension: 'amount' }),
      fetchCrmRank({ ...params, dimension: 'count' }),
      fetchCrmRank({ ...params, dimension: 'customer' })
    ]);
    rows.value = mergeRanks(amount ?? [], count ?? [], customer ?? []);
    page.value = 1;
  } catch {
    // 20261027-chenweihua：请求层已冒泡，这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = { deptId: null, userId: null, preset: null, dateRange: null };
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as PerformanceTab;
  page.value = 1;
}

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    page.value = 1;
  }
);

onMounted(() => {
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
      return loadData();
    })
    .catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="员工绩效" description="按人查看新增、成交、金额与排名等绩效指标">
    <NTabs :value="activeTab" type="line" class="crm-office-performance__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in PERFORMANCE_TABS" :key="tab.key" :name="tab.key" :tab="tab.label" />
    </NTabs>

    <NSpace :size="8" align="center" :wrap="true" class="crm-office-performance__filter">
      <NSelect
        :value="filters.deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-office-performance__item"
        @update:value="v => (filters.deptId = v)"
      />
      <NSelect
        :value="filters.userId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择人员"
        class="crm-office-performance__item"
        @update:value="v => (filters.userId = v)"
      />
      <NSelect
        :value="filters.preset"
        :options="OFFICE_DATE_PRESET_OPTIONS"
        clearable
        placeholder="选择日期"
        class="crm-office-performance__item"
        @update:value="v => (filters.preset = v)"
      />
      <NDatePicker
        :formatted-value="filters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        placeholder="时间范围"
        class="crm-office-performance__range"
        @update:formatted-value="v => (filters.dateRange = v as [string, string] | null)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="warning" :bordered="false" size="small" class="crm-office-performance__tip">
      后端没有「员工绩效」聚合端点，本页用销售排名的三个维度（成交额 / 订单数 / 新增客户数）拼出 **姓名 / 所属部门 /
      新增客户 / 成交订单 / 成交金额 / 销量排名** 六项真实数据； 其余指标列保留列位但显示「—」（随 BP
      包补绩效聚合接口后自动回填）。 「下属绩效」当前与「我的绩效」同口径（后端无部门树端口）。
    </NAlert>

    <CrmListToolbar
      module="performance"
      list="list"
      :sort-state="sortState"
      :column-state="columnState"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="员工绩效"
      :sort-fields="PERFORMANCE_SORT_FIELDS"
      :column-defs="defs"
      :default-column-keys="PERFORMANCE_DEFAULT_COLUMN_KEYS"
      :show-add="false"
      :show-import="false"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
    />

    <NDataTable
      class="crm-office-performance__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="pageRows"
      :loading="loading"
      :row-key="(row: PerformanceRow) => row.key"
      :scroll-x="CRM_PERFORMANCE_SCROLL_X"
      remote
      :pagination="false"
    />

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="sortedRows.length"
      :selected-count="0"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-office-performance__tabs {
  margin-bottom: 12px;
}

.crm-office-performance__filter {
  margin-bottom: 12px;
}

.crm-office-performance__item {
  width: 170px;
}

.crm-office-performance__range {
  width: 260px;
}

.crm-office-performance__tip {
  margin-bottom: 12px;
}

.crm-office-performance__table {
  margin-top: 12px;
}
</style>
