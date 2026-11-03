<script setup lang="ts">
/**
 * 业绩提成（结构级 1:1 对齐原型《业绩提成》）
 *
 * 20261027-chenweihua：原型的版面 = 页签（全部提成 / 我的提成 / 下属提成）→
 * 筛选行（选择部门 / 选择人员 / 月份 / 查询 / 重置）→ 工具栏（导出 …，右侧「提成规则说明」）→
 * 表格（姓名 / 所属部门 / 时间 / 成交订单 / 成交金额 / 回款金额 / 提成合计）。
 *
 * <p>20261031-chenweihua（BP-05a-2）：此前这一页是拿销售排名端点的 amount / count
 * 两个维度在前端拼出来的，「回款金额 / 提成合计」两列永远显示「—」——
 * 那时后端只有排名口径，回款与提成都无处可取。现在后端给了专用的提成聚合端点
 * （`GET /crm/stat/commission`），本页改接它，8 列一次给全。
 *
 * <p>20261031-chenweihua（BP-05a-2）：**行粒度 = 人 × 月**，
 * 所以「时间」列取的是每一行自己的统计月份，不是一个全局的筛选月份 ——
 * 跨月筛出来的行，每行的时间各不相同。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmCommission } from '@/service/api/crms';
import { useAuthStore } from '@/store/modules/auth';
import type { CrmCommissionVO } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { formatCrmAmount, formatCrmNumber } from '@/views/crms/utils/format';
import { crmScrollX } from '@/views/crms/utils/column';

defineOptions({ name: 'CrmOfficeCommission' });

/** 页签 */
type CommissionTab = 'all' | 'mine' | 'subordinate';

const COMMISSION_TABS: { key: CommissionTab; label: string }[] = [
  { key: 'all', label: '全部提成' },
  { key: 'mine', label: '我的提成' },
  { key: 'subordinate', label: '下属提成' }
];

/** 提成行 */
interface CommissionRow {
  key: string;
  ownerId: string;
  name: string;
  deptId: string | null;
  deptName: string;
  period: string;
  dealOrder: number | null;
  dealAmount: number | null;
  paidAmount: number | null;
  commissionAmount: number | null;
}

const authStore = useAuthStore();
const currentUserId = computed(() => String(authStore.userInfo.user?.userId ?? ''));
/** 当前登录人所属部门：「下属提成」这一档按它收敛 */
const currentDeptId = computed(() => {
  const deptId = authStore.userInfo.user?.deptId;
  return deptId === undefined || deptId === null ? null : String(deptId);
});

const loading = ref(false);
const rows = ref<CommissionRow[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const page = ref(1);
const pageSize = ref(10);
const activeTab = ref<CommissionTab>('all');
const ruleShow = ref(false);

/**
 * 提成规则行。
 *
 * 20261030-chenweihua：原型的「提成规则说明」面板是**两张规则表** ——
 * 一张按时间（第1年内 / 第2年内 / 第3年内及以上），一张按金额（10万以下 / 10万-20万 / 30万及以上）。
 */
interface CommissionRuleRow {
  /** 行标识 */
  key: string;
  /** 时间 / 金额档位 */
  range: string;
  /** 提成类型 */
  type: string;
  /** 提成比例 */
  ratio: string;
}

/** 时间维度的规则 */
const timeRuleRows: CommissionRuleRow[] = [
  { key: 't1', range: '第1年内', type: '回款金额', ratio: '2%' },
  { key: 't2', range: '第2年内', type: '回款金额', ratio: '1.5%' },
  { key: 't3', range: '第3年内及以上', type: '回款金额', ratio: '1%' }
];

/**
 * 金额维度的规则。
 *
 * 20261031-chenweihua（BP-05a-2）：原型少了「20万-30万」这一档，
 * 实现按 1% → 2% → 3% 的线性中间值补成 2.5%（见 AMOUNT_RULE_FIX_NOTE）。
 */
const amountRuleRows: CommissionRuleRow[] = [
  { key: 'a1', range: '10万以下', type: '回款金额', ratio: '1%' },
  { key: 'a2', range: '10万-20万', type: '回款金额', ratio: '2%' },
  { key: 'a3', range: '20万-30万', type: '回款金额', ratio: '2.5%' },
  { key: 'a4', range: '30万及以上', type: '回款金额', ratio: '3%' }
];

/** 时间规则表的表头（原型：时间 / 提成类型 / 提成比例） */
const timeRuleColumns: DataTableColumns<CommissionRuleRow> = [
  { title: '时间', key: 'range', width: 140 },
  { title: '提成类型', key: 'type', width: 120 },
  { title: '提成比例', key: 'ratio', width: 110 }
];

/** 金额规则表的表头（原型：金额 / 提成类型 / 提成比例） */
const amountRuleColumns: DataTableColumns<CommissionRuleRow> = [
  { title: '金额', key: 'range', width: 140 },
  { title: '提成类型', key: 'type', width: 120 },
  { title: '提成比例', key: 'ratio', width: 110 }
];

/** 脚注（原型原文） */
const RULE_NOTE = '当规则1和规则2同时满足时，以合计金额最高计算提成。';

/**
 * 金额档的修正说明。
 *
 * 20261031-chenweihua（BP-05a-2）：原型只写了三档，中间空着的 20万~30万
 * 在实现里按 1% → 2% → 3% 的线性中间值补成 2.5%。这一档**不是原型里本来就有的**，
 * 页面上必须写明是补的 —— 不写，用户会以为原型写过这一档。
 */
const AMOUNT_RULE_FIX_NOTE =
  '金额规则表里的「20万-30万 / 2.5%」是补的：原型只写了「10万以下 1%」「10万-20万 2%」「30万及以上 3%」，中间这一档空着，实现按 1% → 2% → 3% 的线性中间值取 2.5%。';

/**
 * 入职日期口径说明。
 *
 * 20261031-chenweihua（BP-05a-2）：时间档的年限按员工的入职日期算；
 * 员工档案里没填入职日期时，后端退回用账号创建时间（该行的 entryDateSource 会标明用的是哪一个），
 * 两个都没有时这一行只用金额规则。
 */
const ENTRY_DATE_NOTE =
  '时间档的年限按员工的入职日期算。员工档案里没填入职日期时，后端退回用账号创建时间（该行会标出用的是哪一个）；两个都没有时，这一行只用金额规则。';

/** 筛选 */
const filters = ref({
  deptId: null as string | null,
  userId: null as string | null,
  month: null as string | null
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
 * 月份 → 该月的起止日期。
 *
 * 20261031-chenweihua（BP-05a-2）：后端的统计区间是「日期」而不是「月份」，
 * 页面选的是月份（yyyy-MM），所以要把月份拆成当月 1 号与最后一天。
 * 原先写死 `${month}-31`，4 月 / 6 月 / 9 月 / 11 月会越过月底 ——
 * 这里按「下个月的第 0 天 = 本月最后一天」算。
 */
function monthRange(month: string | null): { dateStart?: string; dateEnd?: string } {
  if (!month) return {};
  const parts = month.split('-');
  const year = Number(parts[0]);
  const mon = Number(parts[1]);
  if (!year || !mon) return {};
  const lastDay = new Date(year, mon, 0).getDate();
  return { dateStart: `${month}-01`, dateEnd: `${month}-${String(lastDay).padStart(2, '0')}` };
}

/** 请求用的日期区间（由筛选行里的月份换算） */
const requestRange = computed(() => monthRange(filters.value.month));

/**
 * undefined → null。
 *
 * 20261031-chenweihua（BP-05a-2）：后端缺数时给的是 null，页面行用 null 表示「没有」。
 * 这里用 helper 而不是一串 `??` —— 一行里堆七八个 `??` 会让 `toRows` 的圈复杂度顶到上限。
 */
function nullable<T>(value: T | null | undefined): T | null {
  if (value === undefined) return null;
  if (value === null) return null;
  return value;
}

/** 员工姓名，缺省用 id */
function ownerNameOf(item: CrmCommissionVO): string {
  const name = item.ownerName;
  if (name === undefined) return item.ownerId;
  if (name === null) return item.ownerId;
  if (name === '') return item.ownerId;
  return name;
}

/** 部门名，缺省显示「—」 */
function deptNameOf(item: CrmCommissionVO): string {
  const name = item.deptName;
  if (name === undefined) return '—';
  if (name === null) return '—';
  return name;
}

/** 统计月份，缺省显示「—」 */
function periodOf(item: CrmCommissionVO): string {
  const period = item.period;
  if (period === undefined) return '—';
  if (period === null) return '—';
  if (period === '') return '—';
  return period;
}

/** 后端行 → 页面行 */
function toRows(list: CrmCommissionVO[]): CommissionRow[] {
  return list.map(item => ({
    // 20261031-chenweihua（BP-05a-2）：一行是「某人某月」，只用人 id 当 key 会撞行
    key: `${item.ownerId}|${item.period}`,
    ownerId: item.ownerId,
    name: ownerNameOf(item),
    deptId: nullable(item.deptId),
    deptName: deptNameOf(item),
    period: periodOf(item),
    dealOrder: nullable(item.dealOrderCount),
    dealAmount: nullable(item.dealAmount),
    paidAmount: nullable(item.paidAmount),
    commissionAmount: nullable(item.commissionAmount)
  }));
}

/**
 * 按页签裁剪行。
 *
 * 20261031-chenweihua（BP-05a-2）：「下属提成」原先与「我的提成」同口径（都只筛自己），
 * 切过去等于没切。现在按**当前登录人所在部门**收敛 ——
 * 后端没有部门树端口，下属集合无法枚举，只能取到「本部门内可见」这一档。
 */
function filterByTab(list: CommissionRow[], tab: CommissionTab): CommissionRow[] {
  if (tab === 'mine') return list.filter(row => row.ownerId === currentUserId.value);
  if (tab === 'subordinate') {
    const deptId = currentDeptId.value;
    return deptId ? list.filter(row => row.deptId === deptId) : [];
  }
  return list;
}

/** 按部门筛选 */
function filterByDept(list: CommissionRow[], deptId: string | null): CommissionRow[] {
  if (!deptId) return list;
  return list.filter(row => row.deptId === deptId);
}

/** 按人员筛选 */
function filterByUser(list: CommissionRow[], userId: string | null): CommissionRow[] {
  if (!userId) return list;
  return list.filter(row => row.ownerId === userId);
}

/** 按页签 + 筛选裁剪行 */
const scopedRows = computed(() => {
  const byTab = filterByTab(rows.value, activeTab.value);
  const byDept = filterByDept(byTab, filters.value.deptId);
  return filterByUser(byDept, filters.value.userId);
});

/** 前端分页切片 */
const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return scopedRows.value.slice(start, start + pageSize.value);
});

const columns = computed<DataTableColumns<CommissionRow>>(() => [
  { title: '姓名', key: 'name', width: 140 },
  { title: '所属部门', key: 'deptName', width: 160 },
  { title: '时间', key: 'period', width: 120 },
  { title: '成交订单', key: 'dealOrder', width: 120, align: 'right', render: row => formatCrmNumber(row.dealOrder) },
  { title: '成交金额', key: 'dealAmount', width: 150, align: 'right', render: row => formatCrmAmount(row.dealAmount) },
  { title: '回款金额', key: 'paidAmount', width: 150, align: 'right', render: row => formatCrmAmount(row.paidAmount) },
  {
    title: '提成合计',
    key: 'commissionAmount',
    width: 150,
    align: 'right',
    render: row => formatCrmAmount(row.commissionAmount)
  }
]);

/**
 * 导出列（按原型表头文案）。
 *
 * 20261031-chenweihua（BP-05a-2 补导出）：key 必须是**后端 VO 的属性名** ——
 * 导出接口按 getter 反射从行对象取值，key 对不上那一列就是空的。
 * 页面行结构里叫 name / dealOrder，VO 里叫 ownerName / dealOrderCount。
 */
const exportColumns = computed(() => [
  { key: 'ownerName', title: '姓名' },
  { key: 'deptName', title: '所属部门' },
  { key: 'period', title: '时间' },
  { key: 'dealOrderCount', title: '成交订单' },
  { key: 'dealAmount', title: '成交金额' },
  { key: 'paidAmount', title: '回款金额' },
  { key: 'commissionAmount', title: '提成合计' }
]);

/** 导出用的查询条件（与本次列表请求同口径） */
const exportQuery = computed<Record<string, unknown>>(() => ({
  dateStart: requestRange.value.dateStart,
  dateEnd: requestRange.value.dateEnd,
  ownerId: filters.value.userId ?? undefined,
  deptId: filters.value.deptId ?? undefined
}));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const range = requestRange.value;
    // 20261031-chenweihua（BP-05a-2）：改接专用的提成聚合端点 ——
    // 此前是销售排名的两个口径在前端拼，回款金额与提成合计永远显示「—」。
    // 筛选行选了部门 / 人员时一并交给服务端收敛（前端那层筛选仍保留，页签与筛选是「与」的关系）。
    const data = await fetchCrmCommission({
      dateStart: range.dateStart,
      dateEnd: range.dateEnd,
      deptId: filters.value.deptId ?? undefined,
      ownerId: filters.value.userId ?? undefined
    });
    rows.value = toRows(data ?? []);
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
  filters.value = { deptId: null, userId: null, month: null };
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as CommissionTab;
  page.value = 1;
}

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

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
  <CrmPageShell title="业绩提成" description="按人查看成交、回款与提成合计">
    <NTabs :value="activeTab" type="line" class="crm-office-commission__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in COMMISSION_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <NSpace :size="8" align="center" :wrap="true" class="crm-office-commission__filter">
      <NSelect
        :value="filters.deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-office-commission__item"
        @update:value="v => (filters.deptId = v)"
      />
      <NSelect
        :value="filters.userId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择人员"
        class="crm-office-commission__item"
        @update:value="v => (filters.userId = v)"
      />
      <NDatePicker
        :formatted-value="filters.month"
        type="month"
        value-format="yyyy-MM"
        clearable
        placeholder="选择月份"
        class="crm-office-commission__month"
        @update:formatted-value="v => (filters.month = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="warning" :bordered="false" size="small" class="crm-office-commission__tip">
      回款金额只统计
      <strong>已审批通过</strong>
      的回款单，成交金额只统计
      <strong>已审批通过</strong>
      的订单。提成按
      <strong>每人每月</strong>
      结算：同一个人每个月一行，「时间」列就是这一行的结算月份。规则1（按入职年限）与规则2（按回款金额）同时满足时，以
      <strong>合计金额较高</strong>
      的一条为准；员工的入职日期没填时退回用账号创建时间，两个都没有时这一行只用金额规则。
    </NAlert>

    <CrmListToolbar
      module="commission"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="业绩提成"
      :show-add="false"
      :show-import="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-view-switch="false"
    >
      <template #extra>
        <NButton size="small" @click="ruleShow = true">
          <template #icon>
            <span>?</span>
          </template>
          提成规则说明
        </NButton>
      </template>
    </CrmListToolbar>

    <NDataTable
      class="crm-office-commission__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="pageRows"
      :loading="loading"
      :row-key="(row: CommissionRow) => row.key"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
    />

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="scopedRows.length"
      :selected-count="0"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />

    <NModal
      :show="ruleShow"
      preset="card"
      :style="{ width: '640px', maxHeight: '85vh' }"
      class="crm-office-commission__rule"
      title="提成规则说明"
      :bordered="false"
      @update:show="v => (ruleShow = v)"
    >
      <NAlert type="info" :bordered="false" size="small">
        规则1按员工的
        <strong>入职年限</strong>
        分档，规则2按该行的
        <strong>回款金额</strong>
        分档；两条规则同时满足时，以合计金额最高的一条为准。
      </NAlert>
      <NDataTable size="small" :bordered="false" :columns="timeRuleColumns" :data="timeRuleRows" :pagination="false" />
      <NDataTable
        size="small"
        :bordered="false"
        :columns="amountRuleColumns"
        :data="amountRuleRows"
        :pagination="false"
        class="crm-office-commission__rule-table"
      />
      <NText class="crm-office-commission__rule-note">{{ RULE_NOTE }}</NText>
      <NText class="crm-office-commission__rule-note">{{ AMOUNT_RULE_FIX_NOTE }}</NText>
      <NText class="crm-office-commission__rule-note">{{ ENTRY_DATE_NOTE }}</NText>
    </NModal>
  </CrmPageShell>
</template>

<style scoped>
.crm-office-commission__tabs {
  margin-bottom: 12px;
}

.crm-office-commission__filter {
  margin-bottom: 12px;
}

.crm-office-commission__item {
  width: 180px;
}

.crm-office-commission__month {
  width: 160px;
}

.crm-office-commission__tip {
  margin-bottom: 12px;
}

.crm-office-commission__table {
  margin-top: 12px;
}

.crm-office-commission__rule-desc {
  margin-top: 12px;
}

.crm-office-commission__rule-note {
  display: block;
  margin-top: 8px;
}
</style>
