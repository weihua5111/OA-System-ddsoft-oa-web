<script setup lang="ts">
/**
 * 业绩提成（结构级 1:1 对齐原型《业绩提成》）
 *
 * 20261027-chenweihua：原型的版面 = 页签（全部提成 / 我的提成 / 下属提成）→
 * 筛选行（选择部门 / 选择人员 / 月份 / 查询 / 重置）→ 工具栏（导出 …，右侧「提成规则说明」）→
 * 表格（姓名 / 所属部门 / 时间 / 成交订单 / 成交金额 / 回款金额 / 提成合计）。
 *
 * <p>20261027-chenweihua：后端没有提成相关表，也没有「按人聚合回款 / 提成」的接口。
 * 能算出来的只有成交订单数与成交金额（销售排名接口的 count / amount 两个维度），
 * 回款金额与提成合计显示「—」；「提成规则说明」里写清楚提成规则表尚未落地。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmRank } from '@/service/api/cmrs';
import { useAuthStore } from '@/store/modules/auth';
import type { CrmRankVO } from '@/types/api/cmrs';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import { formatCrmAmount } from '@/views/cmrs/utils/format';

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
  deptName: string;
  dealOrder: number | null;
  dealAmount: number | null;
  receivedAmount: number | null;
  commissionAmount: number | null;
}

const authStore = useAuthStore();
const currentUserId = computed(() => String(authStore.userInfo.user?.userId ?? ''));

const loading = ref(false);
const rows = ref<CommissionRow[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const page = ref(1);
const pageSize = ref(10);
const activeTab = ref<CommissionTab>('all');
const ruleShow = ref(false);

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

/** 部门 id → 部门名 */
const deptNameById = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return map;
});

/** 「时间」列展示的月份 */
const periodText = computed(() => filters.value.month ?? '—');

/** 合并两个维度的排名数据 */
function mergeRanks(amount: CrmRankVO[], count: CrmRankVO[]): CommissionRow[] {
  const countIndex = new Map<string, CrmRankVO>();
  count.forEach(item => countIndex.set(item.ownerId, item));
  const result: CommissionRow[] = [];
  amount.forEach(item => {
    const countRow = countIndex.get(item.ownerId);
    result.push({
      key: item.ownerId,
      ownerId: item.ownerId,
      name: item.ownerName ?? item.ownerId,
      deptName: item.deptName ?? '—',
      dealOrder: countRow ? countRow.count : null,
      dealAmount: item.amount,
      receivedAmount: null,
      commissionAmount: null
    });
  });
  result.sort((left, right) => (right.dealAmount ?? 0) - (left.dealAmount ?? 0));
  return result;
}

/** 按页签 + 筛选裁剪 */
const scopedRows = computed(() => {
  let list = rows.value;
  if (activeTab.value === 'mine') {
    list = list.filter(row => row.ownerId === currentUserId.value);
  }
  if (activeTab.value === 'subordinate') {
    // 20261027-chenweihua：下属这一档当前与「我的」同口径（后端无部门树端口）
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

/** 前端分页切片 */
const pageRows = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return scopedRows.value.slice(start, start + pageSize.value);
});

const columns = computed<DataTableColumns<CommissionRow>>(() => [
  { title: '姓名', key: 'name', width: 140 },
  { title: '所属部门', key: 'deptName', width: 160 },
  { title: '时间', key: 'period', width: 120, render: () => periodText.value },
  {
    title: '成交订单',
    key: 'dealOrder',
    width: 120,
    align: 'right',
    render: (row: CommissionRow) => (row.dealOrder === null ? '—' : String(row.dealOrder))
  },
  {
    title: '成交金额',
    key: 'dealAmount',
    width: 150,
    align: 'right',
    render: (row: CommissionRow) => (row.dealAmount === null ? '—' : formatCrmAmount(row.dealAmount))
  },
  {
    title: '回款金额',
    key: 'receivedAmount',
    width: 150,
    align: 'right',
    render: (row: CommissionRow) => (row.receivedAmount === null ? '—' : formatCrmAmount(row.receivedAmount))
  },
  {
    title: '提成合计',
    key: 'commissionAmount',
    width: 150,
    align: 'right',
    render: (row: CommissionRow) => (row.commissionAmount === null ? '—' : formatCrmAmount(row.commissionAmount))
  }
]);

/** 导出列（按原型表头文案） */
const exportColumns = computed(() => [
  { key: 'name', title: '姓名' },
  { key: 'deptName', title: '所属部门' },
  { key: 'period', title: '时间' },
  { key: 'dealOrder', title: '成交订单' },
  { key: 'dealAmount', title: '成交金额' },
  { key: 'receivedAmount', title: '回款金额' },
  { key: 'commissionAmount', title: '提成合计' }
]);

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  dateStart: filters.value.month ? `${filters.value.month}-01` : undefined,
  dateEnd: filters.value.month ? `${filters.value.month}-31` : undefined
}));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const range = exportQuery.value;
    const [amount, count] = await Promise.all([
      fetchCrmRank({ dateStart: range.dateStart as string, dateEnd: range.dateEnd as string, dimension: 'amount' }),
      fetchCrmRank({ dateStart: range.dateStart as string, dateEnd: range.dateEnd as string, dimension: 'count' })
    ]);
    rows.value = mergeRanks(amount ?? [], count ?? []);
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
      <NTabPane v-for="tab in COMMISSION_TABS" :key="tab.key" :name="tab.key" :tab="tab.label" />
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
      后端没有提成规则表，也没有「按人聚合回款 / 提成」的接口：本页的**成交订单 / 成交金额**取自销售排名接口，
      **回款金额 / 提成合计**暂显示「—」（随 BP 包补提成模块后自动回填）。
      「下属提成」当前与「我的提成」同口径（后端无部门树端口）。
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
      :scroll-x="1000"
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
      class="crm-office-commission__rule"
      title="提成规则说明"
      :bordered="false"
      @update:show="v => (ruleShow = v)"
    >
      <NAlert type="info" :bordered="false" size="small">
        提成规则（阶梯比例、封顶、按回款还是按成交计提、结算周期）目前**没有落库**，
        后端也没有提成模块；这里先说明口径，随 BP 包把规则表与计算接口补齐后，
        规则正文会从配置表里读，不再写死在页面上。
      </NAlert>
      <NDescriptions :column="1" label-placement="left" bordered size="small" class="crm-office-commission__rule-desc">
        <NDescriptionsItem label="计提基数">成交金额（已通过审批的订单金额）</NDescriptionsItem>
        <NDescriptionsItem label="统计周期">按所选月份，跨月订单按下单日期归属</NDescriptionsItem>
        <NDescriptionsItem label="提成比例">待规则表落地后配置</NDescriptionsItem>
        <NDescriptionsItem label="结算方式">待规则表落地后配置</NDescriptionsItem>
      </NDescriptions>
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
</style>
