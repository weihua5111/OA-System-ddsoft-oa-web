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
 * <p>20261031-chenweihua（BP-05）：上面这个「3 个维度拼 6 列」的做法已经换掉 ——
 * 新增 `GET /crm/stat/employee-performance`，一次给出 20 列中能算的 18 列。
 * 仍是「—」的只剩两列：签到记录（考勤数据在宿主 attendance 模块）与
 * 提成金额（提成按笔回款算档位，由提成端点单独给出）。
 *
 * <p>20261031-chenweihua（BP-05 收尾）：那最后两列也接上了 ——
 * 签到记录取宿主考勤的全员汇总（数有记录的天数），
 * 提成金额取提成端点按人×月给出的行并按人求和。
 * 20 列至此全部有真实数据，没有一列是拿估算值或 0 充数的。
 *
 * <p>20261031-chenweihua：排序**只对当前页生效** —— 统计接口不接受排序参数，
 * 也不分页（一次返回全部人），页面上的分页是前端切片。
 */
import { computed, onMounted, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmCommission, fetchCrmEmployeePerformance } from '@/service/api/crms';
import { fetchAttendanceUserSummaries } from '@/service/api/modules/attendance';
import type { AttendanceUserSummary } from '@/service/api/modules/attendance';
import { useAuthStore } from '@/store/modules/auth';
import type { CrmCommissionVO, CrmEmployeePerformanceVO } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import type { CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { formatCrmAmount } from '@/views/crms/utils/format';
import { OFFICE_DATE_PRESET_OPTIONS, resolveOfficeDateRange } from '@/views/crms/office/components/officeDatePreset';
import type { OfficeDatePresetKey } from '@/views/crms/office/components/officeDatePreset';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  PERFORMANCE_COLUMN_DEFS,
  PERFORMANCE_DEFAULT_COLUMN_KEYS,
  PERFORMANCE_EXPORT_COLUMNS,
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

/** 绩效行（原型 20 列） */
interface PerformanceRow {
  key: string;
  ownerId: string;
  name: string;
  deptId: string | null;
  deptName: string;
  newCustomer: number | null;
  dealCustomer: number | null;
  conversionRate: number | null;
  contactRecord: number | null;
  checkinRecord: number | null;
  newOpportunity: number | null;
  newLead: number | null;
  newOrder: number | null;
  dealOrder: number | null;
  dealAmount: number | null;
  unpaidAmount: number | null;
  paidAmount: number | null;
  refundAmount: number | null;
  invoiceAmount: number | null;
  expenseAmount: number | null;
  commissionAmount: number | null;
  salesRank: number | null;
  paymentRank: number | null;
}

const authStore = useAuthStore();
const currentUserId = computed(() => String(authStore.userInfo.user?.userId ?? ''));
/** 当前登录人所属部门：「下属绩效」这一档按它收敛 */
const currentDeptId = computed(() => {
  const deptId = authStore.userInfo.user?.deptId;
  return deptId === undefined || deptId === null ? null : String(deptId);
});

const loading = ref(false);
const rows = ref<PerformanceRow[]>([]);
/**
 * 取不到的补充列（考勤 / 提成）。
 *
 * 20261104-chenweihua：这两列来自另外两个端点，取不到时它们显示「—」，
 * 其余 18 列照常显示 —— 页面要**说清楚哪两列缺了**，否则用户会以为那就是 0。
 */
const missingColumns = ref<string[]>([]);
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

/**
 * undefined → null。
 *
 * 20261031-chenweihua（BP-05）：后端缺数时给的是 undefined，页面行用 null 表示「没有」。
 * 这里用 helper 而不是 `??` —— 一行里写 21 个 `??` 会让 `toRows` 的圈复杂度顶到 22
 * （项目上限 20）。
 */
function nullable<T>(value: T | null | undefined): T | null {
  if (value === undefined) return null;
  if (value === null) return null;
  return value;
}

/** 员工姓名，缺省用 id */
function ownerNameOf(item: CrmEmployeePerformanceVO): string {
  const name = item.ownerName;
  if (name === undefined) return item.ownerId;
  if (name === null) return item.ownerId;
  if (name === '') return item.ownerId;
  return name;
}

/** 部门名，缺省显示「—」 */
function deptNameOf(item: CrmEmployeePerformanceVO): string {
  const name = item.deptName;
  if (name === undefined) return '—';
  if (name === null) return '—';
  return name;
}

/**
 * 提成合计：按人汇总区间内各月的提成。
 *
 * 20261031-chenweihua（BP-05 收尾）：提成端点的行粒度是「人 × 月」，
 * 这一页要的是「这个人这段时间一共提了多少」⇒ 按 ownerId 求和。
 *
 * 20261104-chenweihua：入参 null 表示**这个端点没取到**（不是「查过但没有」），
 * 此时返回 null，页面按「缺数」显示「—」。
 * 不能返回空 Map —— 空 Map 会让「查过但该人没有提成」也变成 null，两种口径混成一个。
 */
function commissionByOwner(list: CrmCommissionVO[] | null): Map<string, number> | null {
  if (!list) return null;
  const map = new Map<string, number>();
  list.forEach(item => {
    const current = map.get(item.ownerId) ?? 0;
    map.set(item.ownerId, current + Number(item.commissionAmount ?? 0));
  });
  return map;
}

/**
 * 签到记录：该人在区间内有考勤记录的天数（缺卡日也算有记录）。
 *
 * 20261031-chenweihua（BP-05 收尾）：考勤数据在宿主 attendance 模块，
 * 那边按天给记录，这里数天数。
 *
 * 20261104-chenweihua：与提成同理，入参 null = 端点没取到 ⇒ 返回 null（页面显示「—」）。
 */
function checkinByOwner(list: AttendanceUserSummary[] | null): Map<string, number> | null {
  if (!list) return null;
  const map = new Map<string, number>();
  list.forEach(item => {
    map.set(String(item.userId), (item.days ?? []).length);
  });
  return map;
}

/** 后端行 → 页面行 */
function toRows(
  list: CrmEmployeePerformanceVO[],
  commissions: Map<string, number> | null,
  checkins: Map<string, number> | null
): PerformanceRow[] {
  return list.map(item => ({
    key: item.ownerId,
    ownerId: item.ownerId,
    name: ownerNameOf(item),
    deptId: nullable(item.deptId),
    deptName: deptNameOf(item),
    newCustomer: nullable(item.newCustomerCount),
    dealCustomer: nullable(item.dealCustomerCount),
    conversionRate: nullable(item.conversionRate),
    contactRecord: nullable(item.contactRecordCount),
    checkinRecord: checkins === null ? null : (checkins.get(item.ownerId) ?? 0),
    newOpportunity: nullable(item.newOpportunityCount),
    newLead: nullable(item.newLeadCount),
    newOrder: nullable(item.newOrderCount),
    dealOrder: nullable(item.dealOrderCount),
    dealAmount: nullable(item.dealAmount),
    unpaidAmount: nullable(item.unpaidAmount),
    paidAmount: nullable(item.paidAmount),
    refundAmount: nullable(item.refundAmount),
    invoiceAmount: nullable(item.invoiceAmount),
    expenseAmount: nullable(item.expenseAmount),
    commissionAmount: commissions === null ? null : (commissions.get(item.ownerId) ?? 0),
    salesRank: nullable(item.salesRank),
    paymentRank: nullable(item.paymentRank)
  }));
}

/**
 * 按页签裁剪行。
 *
 * 20261031-chenweihua（BP-05）：「下属绩效」这一档原先与「我的」同口径（都只筛自己），
 * 切过去等于没切。现在按**当前登录人所在部门**收敛 ——
 * 后端没有部门树端口，下属集合无法枚举，只能取到「本部门内可见」这一档。
 */
function filterByTab(list: PerformanceRow[], tab: PerformanceTab): PerformanceRow[] {
  if (tab === 'mine') return list.filter(row => row.ownerId === currentUserId.value);
  if (tab === 'subordinate') {
    const deptId = currentDeptId.value;
    return deptId ? list.filter(row => row.deptId === deptId) : [];
  }
  return list;
}

/** 按部门筛选 */
function filterByDept(list: PerformanceRow[], deptId: string | null): PerformanceRow[] {
  if (!deptId) return list;
  return list.filter(row => row.deptId === deptId);
}

/** 按人员筛选 */
function filterByUser(list: PerformanceRow[], userId: string | null): PerformanceRow[] {
  if (!userId) return list;
  return list.filter(row => row.ownerId === userId);
}

/** 按页签 + 筛选裁剪行 */
const scopedRows = computed(() => {
  const byTab = filterByTab(rows.value, activeTab.value);
  const byDept = filterByDept(byTab, filters.value.deptId);
  return filterByUser(byDept, filters.value.userId);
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

/**
 * 排序取值表：字段 → 取值函数。
 *
 * 20261031-chenweihua（BP-05）：20 列都要能排序，写成一串 if 会让
 * `pickSortValue` 的圈复杂度顶到 21（项目上限 20）⇒ 改成查表。
 */
const SORT_VALUE_GETTERS: Record<string, (row: PerformanceRow) => number | string | null> = {
  name: row => row.name,
  deptName: row => row.deptName,
  newCustomer: row => row.newCustomer,
  dealCustomer: row => row.dealCustomer,
  conversionRate: row => row.conversionRate,
  contactRecord: row => row.contactRecord,
  checkinRecord: row => row.checkinRecord,
  newOpportunity: row => row.newOpportunity,
  newLead: row => row.newLead,
  newOrder: row => row.newOrder,
  dealOrder: row => row.dealOrder,
  dealAmount: row => row.dealAmount,
  unpaidAmount: row => row.unpaidAmount,
  paidAmount: row => row.paidAmount,
  refundAmount: row => row.refundAmount,
  invoiceAmount: row => row.invoiceAmount,
  expenseAmount: row => row.expenseAmount,
  commissionAmount: row => row.commissionAmount,
  salesRank: row => row.salesRank,
  paymentRank: row => row.paymentRank
};

/** 取排序用的值 */
function pickSortValue(row: PerformanceRow, field: string): number | string | null {
  const getter = SORT_VALUE_GETTERS[field];
  return getter ? getter(row) : null;
}

/** 前端分页切片 */
const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return sortedRows.value.slice(start, start + pageSize.value);
});

/** 表格列（20 列，与原型《员工绩效》的 20 项指标一一对应） */
const baseColumns = computed<DataTableColumns<PerformanceRow>>(() => [
  { title: '姓名', key: 'name', width: 120, fixed: 'left' },
  { title: '所属部门', key: 'deptName', width: 140, fixed: 'left' },
  { title: '新增客户', key: 'newCustomer', width: 110, align: 'right', render: row => renderMetric(row.newCustomer) },
  { title: '成交客户', key: 'dealCustomer', width: 110, align: 'right', render: row => renderMetric(row.dealCustomer) },
  {
    title: '转化率',
    key: 'conversionRate',
    width: 100,
    align: 'right',
    render: row => (row.conversionRate === null ? '—' : `${row.conversionRate}%`)
  },
  {
    title: '联系记录',
    key: 'contactRecord',
    width: 110,
    align: 'right',
    render: row => renderMetric(row.contactRecord)
  },
  {
    title: '签到记录',
    key: 'checkinRecord',
    width: 110,
    align: 'right',
    render: row => renderMetric(row.checkinRecord)
  },
  {
    title: '新增商机',
    key: 'newOpportunity',
    width: 110,
    align: 'right',
    render: row => renderMetric(row.newOpportunity)
  },
  { title: '新增线索', key: 'newLead', width: 110, align: 'right', render: row => renderMetric(row.newLead) },
  { title: '新增订单', key: 'newOrder', width: 110, align: 'right', render: row => renderMetric(row.newOrder) },
  { title: '成交订单', key: 'dealOrder', width: 110, align: 'right', render: row => renderMetric(row.dealOrder) },
  { title: '成交金额', key: 'dealAmount', width: 140, align: 'right', render: row => renderAmount(row.dealAmount) },
  {
    title: '未收款金额',
    key: 'unpaidAmount',
    width: 140,
    align: 'right',
    render: row => renderAmount(row.unpaidAmount)
  },
  { title: '已收款金额', key: 'paidAmount', width: 140, align: 'right', render: row => renderAmount(row.paidAmount) },
  { title: '退款金额', key: 'refundAmount', width: 130, align: 'right', render: row => renderAmount(row.refundAmount) },
  {
    title: '发票金额',
    key: 'invoiceAmount',
    width: 130,
    align: 'right',
    render: row => renderAmount(row.invoiceAmount)
  },
  {
    title: '费用金额',
    key: 'expenseAmount',
    width: 130,
    align: 'right',
    render: row => renderAmount(row.expenseAmount)
  },
  {
    title: '提成金额',
    key: 'commissionAmount',
    width: 130,
    align: 'right',
    render: row => renderAmount(row.commissionAmount)
  },
  { title: '销量排名', key: 'salesRank', width: 110, align: 'right', render: row => renderMetric(row.salesRank) },
  { title: '回款排名', key: 'paymentRank', width: 110, align: 'right', render: row => renderMetric(row.paymentRank) }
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
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'performance',
  list: 'list',
  defaultKeys: PERFORMANCE_DEFAULT_COLUMN_KEYS,
  fixedKeys: [],
  columnDefs: PERFORMANCE_COLUMN_DEFS
});

/**
 * 导出列。
 *
 * 20261031-chenweihua（BP-05a-2 补导出）：不用列设置生成的那一份 ——
 * 导出接口按 getter 反射从后端 VO 取值，列 key 必须等于 VO 的属性名，
 * 而列设置的 key 是页面行 PerformanceRow 的字段名，两套名字不一样。
 * 详见 PERFORMANCE_EXPORT_COLUMNS 的注释。
 */
const exportColumns = computed(() => PERFORMANCE_EXPORT_COLUMNS);

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  dateStart: effectiveRange.value.dateStart || undefined,
  dateEnd: effectiveRange.value.dateEnd || undefined
}));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const range = effectiveRange.value;
    const dateStart = range.dateStart || undefined;
    const dateEnd = range.dateEnd || undefined;
    // 20261031-chenweihua（BP-05 收尾）：改接专用的员工绩效端点 ——
    // 此前是三个排名口径在前端拼，20 列里只有 6 列有值。
    // 筛选行选了部门 / 人员时一并交给服务端收敛（前端那层筛选仍保留，页签与筛选是「与」的关系）。
    //
    // 「签到记录」与「提成金额」两列来自另外两个端点 ——
    // 考勤数据在宿主 attendance 模块，提成按人×月由提成端点给出，
    // 这两件事在 CRM 域的绩效端点里算不出来（跨模块）。
    //
    // 20261104-chenweihua：改用 allSettled —— 三个端点是「主数据 + 两列补充」的关系，
    // 原来用 Promise.all，只要考勤或提成任意一个失败，三个一起 reject，
    // 于是 **18 列真实数据被两列补充数据一起带走**，页面整张表空掉；
    // 而这里的 catch 是静默的（保留原数据），控制台与接口日志都看不出发生了什么。
    // 现在：主端点失败才算整页失败；补充端点失败只让对应两列显示「—」。
    const [perfResult, commissionResult, attendanceResult] = await Promise.allSettled([
      fetchCrmEmployeePerformance({
        dateStart,
        dateEnd,
        deptId: filters.value.deptId || undefined,
        ownerId: filters.value.userId || undefined
      }),
      fetchCrmCommission({
        dateStart,
        dateEnd,
        deptId: filters.value.deptId || undefined,
        ownerId: filters.value.userId || undefined
      }),
      fetchAttendanceUserSummaries({
        startDate: dateStart,
        endDate: dateEnd,
        deptId: filters.value.deptId || undefined,
        userId: filters.value.userId || undefined
      })
    ]);
    // 主端点失败 ⇒ 整页没有数据可言，交给外层 catch 走原有的「保留原数据」路径。
    if (perfResult.status === 'rejected') throw perfResult.reason;
    const commissions = commissionResult.status === 'fulfilled' ? commissionResult.value : null;
    const attendance = attendanceResult.status === 'fulfilled' ? attendanceResult.value : null;
    missingColumns.value = [
      commissionResult.status === 'rejected' ? '提成金额' : null,
      attendanceResult.status === 'rejected' ? '签到记录' : null
    ].filter((item): item is string => item !== null);
    rows.value = toRows(perfResult.value ?? [], commissionByOwner(commissions), checkinByOwner(attendance));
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
      <NTabPane v-for="tab in PERFORMANCE_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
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
      本页数据来自后端专用的员工绩效端点：姓名 / 所属部门 / 新增客户 / 成交客户 / 转化率 / 联系记录 / 新增商机 /
      新增线索 / 新增订单 / 成交订单 / 成交金额 / 销量排名 等都是真实数据。
      「签到记录」取自宿主考勤模块的「全员考勤汇总」， 「提成金额」按人汇总业绩提成 ——
      这两列来自另外两个端点，缺数时显示「—」（不是 0）。 「下属绩效」按当前登录人所在部门收敛。
    </NAlert>

    <NAlert
      v-if="missingColumns.length"
      type="error"
      :bordered="false"
      size="small"
      class="crm-office-performance__tip"
    >
      {{ missingColumns.join(' / ') }}暂时取不到，对应列显示「—」，其余列不受影响。请稍后重试。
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
      :scroll-x="crmScrollX(columns)"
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
