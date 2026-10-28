<script setup lang="ts">
/**
 * 销售排名统计（个人排名 / 部门排名）
 *
 * 20261027-chenweihua：原型导出成 16 张图（个人排名 8 张 + 部门排名 8 张），
 * 实际是**两个页面 × 8 个指标集** —— 切「指标」下拉时统计条、排行条形图、
 * 表格列一起换口径，所以这里做 2 页 8 指标，不做 16 页。
 *
 * 20261027-chenweihua：统计条里「目标金额 / 完成率」没有数据源 ——
 * 库里没有业绩目标表；「成交金额 / 回款金额」可以从排行数据汇总出来；
 * 其余口径（线索转化率、利润率、呼出次数…）后端还没给，
 * 统一显示「—」并写明原因，不拿 0 冒充。
 *
 * 20261027-chenweihua：部门排名这一档后端目前仍按个人口径返回，
 * 切过去会看到提示 —— 先把结构做出来，数据随 BP-01 到位。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmRank } from '@/service/api/cmrs';
import { useAuth } from '@/hooks/business/auth';
import type { CrmRankVO } from '@/types/api/cmrs';
import { formatCrmAmount, formatCrmNumber, formatCrmPercent, formatCrmText } from '@/views/cmrs/utils/format';
import { useCrmUserOptions } from '@/views/cmrs/customer/components/useCrmUserOptions';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmExportDropdown from '@/views/cmrs/components/CrmExportDropdown.vue';
import { STAT_PERMS } from '@/views/cmrs/stat/perms';
import CrmBarList from '@/views/cmrs/stat/components/CrmBarList.vue';
import CrmStatCard from '@/views/cmrs/stat/components/CrmStatCard.vue';
import CrmStatPagination from '@/views/cmrs/stat/components/CrmStatPagination.vue';
import type { CrmBarItem } from '@/views/cmrs/stat/components/crmBar';
import { CRM_RANK_METRICS, buildRankMetricOptions } from '@/views/cmrs/stat/rank/rankMetrics';
import type { CrmRankDimension, CrmRankStat } from '@/views/cmrs/stat/rank/rankMetrics';

defineOptions({ name: 'CrmStatRank' });

const rows = ref<CrmRankVO[]>([]);
const loading = ref(false);
/** 排行维度：个人 / 部门 */
const dimension = ref<CrmRankDimension>('personal');
/** 指标 key */
const metricKey = ref<string>(CRM_RANK_METRICS[0].key);
/** 时间范围 */
const dateRange = ref<[string, string] | null>(null);
/** 年份 */
const year = ref<number | null>(null);
/** 归属人员 */
const ownerId = ref<string | null>(null);
/** 部门 */
const deptId = ref<string | null>(null);
const page = ref(1);
const pageSize = ref(10);

const { hasAuth } = useAuth();
const userOptions = useCrmUserOptions();

/** 无查看权限与「没有数据」必须分开显示：前者是权限问题，后者是业务事实 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

/** 指标下拉选项 */
const metricOptions = buildRankMetricOptions();

/** 当前指标 */
const metric = computed(() => CRM_RANK_METRICS.find(item => item.key === metricKey.value) ?? CRM_RANK_METRICS[0]);

/** 年份选项 */
const yearOptions = computed(() => {
  const current = new Date().getFullYear();
  return Array.from({ length: 5 }, (_item, index) => {
    const value = current - index;
    return { label: `${value}年`, value };
  });
});

/** 部门选项（从人员选项里推导；本仓没有部门选择器接口） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.options.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    if (!map.has(item.deptId)) map.set(item.deptId, item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/**
 * 哪些统计口径能从排行数据里汇总出来。
 *
 * 20261027-chenweihua：只给能从 rows 算出来的数，其余一律「—」——
 * 目标金额要业绩目标表、转化率要漏斗数据、利润率要费用数据，后端都还没有。
 */
const SUMMABLE: Record<string, Record<string, 'amount' | 'count'>> = {
  dealAmount: { dealAmount: 'amount' },
  dealOrder: { dealAmount: 'amount' },
  payment: { receivedAmount: 'amount' },
  profit: { dealAmount: 'amount' }
};

/** 统计条取值 */
function statValue(stat: CrmRankStat): string | null {
  const source = SUMMABLE[metric.value.key]?.[stat.key];
  if (!source) return null;
  const total = rows.value.reduce((acc, row) => acc + (source === 'amount' ? row.amount : row.count), 0);
  if (stat.format === 'money') return formatCrmAmount(total);
  if (stat.format === 'percent') return formatCrmPercent(total);
  return formatCrmNumber(total);
}

/** 统计条 */
const statItems = computed(() =>
  metric.value.stats.map(stat => ({
    key: stat.key,
    label: stat.label,
    value: statValue(stat) ?? '—',
    hint: statValue(stat) ? '按排行数据汇总' : '后端暂无该口径（BP-01 通用报表端点）'
  }))
);

/** 排行横条：取前 10 名 */
const barItems = computed<CrmBarItem[]>(() =>
  rows.value.slice(0, 10).map(row => ({
    label: `${row.rank}. ${dimension.value === 'dept' ? formatCrmText(row.deptName) : formatCrmText(row.ownerName)}`,
    value: row.amount,
    text: formatCrmAmount(row.amount),
    sub: `${formatCrmText(row.deptName)} · ${formatCrmNumber(row.count)} 单`
  }))
);

/** 前端分页切片 */
const pageRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

/** 表格列（按指标集切换） */
const columns = computed<DataTableColumns<CrmRankVO>>(() =>
  metric.value.columns.map(column => ({
    title: column.title,
    key: column.key,
    width: column.key === 'ownerName' || column.key === 'deptName' ? 140 : 110,
    align: column.key === 'rank' ? ('right' as const) : ('left' as const),
    render: (row: CrmRankVO) => {
      const raw = row[column.key as keyof CrmRankVO];
      if (column.format === 'money') return formatCrmAmount(Number(raw ?? 0));
      if (column.format === 'percent') return formatCrmPercent(Number(raw ?? 0));
      if (column.key === 'rank') return formatCrmNumber(Number(raw ?? 0));
      if (typeof raw === 'number') return formatCrmNumber(raw);
      return formatCrmText(raw as string | null);
    }
  }))
);

const rowKey = (row: CrmRankVO): string => row.ownerId;

/** 导出列（与表格列一致） */
const exportColumns = computed(() => metric.value.columns.map(column => ({ key: column.key, title: column.title })));

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchCrmRank({
      dimension: metric.value.key,
      dateStart: dateRange.value ? dateRange.value[0] : null,
      dateEnd: dateRange.value ? dateRange.value[1] : null
    });
    rows.value = applyLocalFilters(res);
    page.value = 1;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/**
 * 人员 / 部门筛选（前端侧）。
 *
 * 20261027-chenweihua：后端排行接口只收 dimension + 时间范围，没有人员 / 部门入参（BP-02）。
 * 这里不假装筛了 —— 没法传给后端的条件就**只对本次取回的数据**生效，
 * 页面上也写明了这一点。
 */
function applyLocalFilters(source: CrmRankVO[]): CrmRankVO[] {
  let result = source;
  if (ownerId.value) result = result.filter(row => row.ownerId === ownerId.value);
  if (deptId.value) {
    const deptName = userOptions.options.value.find(item => item.value === deptId.value)?.name;
    if (deptName) result = result.filter(row => row.deptName === deptName);
  }
  return result;
}

/** 排序：后端暂无排序参数，这里按当前页金额倒序重排（与其它页的「当前页排序」口径一致） */
function handleSort(): void {
  rows.value = [...rows.value].sort((a, b) => b.amount - a.amount);
}

/** 查询 */
function handleSearch(): void {
  // 20261027-chenweihua：年份没有独立接口参数，折算成时间范围传给后端。
  if (year.value && !dateRange.value) {
    dateRange.value = [`${year.value}-01-01`, `${year.value}-12-31`];
  }
  loadData().catch(() => undefined);
}

/** 重置 */
function handleReset(): void {
  dateRange.value = null;
  year.value = null;
  ownerId.value = null;
  deptId.value = null;
  metricKey.value = CRM_RANK_METRICS[0].key;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

onMounted(() => {
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="销售排名统计" description="按 8 个指标集给出的个人 / 部门销售名次">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看统计数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>

    <template v-else>
      <!-- 维度切换：个人排名 / 部门排名 -->
      <div class="crm-stat-rank__switcher">
        <NButton size="small" :type="dimension === 'personal' ? 'primary' : 'default'" @click="dimension = 'personal'">
          个人排名
        </NButton>
        <NButton size="small" :type="dimension === 'dept' ? 'primary' : 'default'" @click="dimension = 'dept'">
          部门排名
        </NButton>
      </div>

      <NAlert v-if="dimension === 'dept'" type="info" :bordered="false" class="crm-stat-rank__notice">
        后端目前只按个人口径返回排行，部门排名要等 BP-01 交付部门聚合后才有真实数据。
      </NAlert>
      <NAlert type="info" :bordered="false" class="crm-stat-rank__notice">
        「选择人员 / 选择部门」后端排行接口暂无对应入参（BP-02），当前只对本次取回的数据生效。
      </NAlert>

      <!-- 筛选行 -->
      <div class="crm-stat-rank__filter">
        <NSelect
          class="crm-stat-rank__field"
          :value="ownerId"
          :options="userOptions.options.value"
          :loading="userOptions.loading.value"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (ownerId = v)"
        />
        <NSelect
          class="crm-stat-rank__field"
          :value="deptId"
          :options="deptOptions"
          filterable
          clearable
          placeholder="选择部门"
          @update:value="v => (deptId = v)"
        />
        <NSelect
          class="crm-stat-rank__field"
          :value="metricKey"
          :options="metricOptions"
          placeholder="指标"
          @update:value="v => (metricKey = v ?? metricKey)"
        />
        <NDatePicker
          class="crm-stat-rank__date"
          :formatted-value="dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          placeholder="时间范围"
          @update:formatted-value="v => (dateRange = v)"
        />
        <NSelect
          class="crm-stat-rank__field"
          :value="year"
          :options="yearOptions"
          clearable
          placeholder="年份"
          @update:value="v => (year = v)"
        />
        <NButton size="small" @click="handleSort">⇅ 排序</NButton>
        <NButton type="primary" :loading="loading" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
        <CrmExportDropdown
          module="stat"
          :columns="exportColumns"
          :file-name="dimension === 'dept' ? '部门排名' : '个人排名'"
        />
      </div>

      <!-- 统计条 -->
      <div class="crm-stat-rank__cards">
        <CrmStatCard
          v-for="item in statItems"
          :key="item.key"
          :label="item.label"
          :value="item.value"
          :hint="item.hint"
        />
      </div>

      <NCard title="排行（前 10 名）" :bordered="false" size="small" class="crm-stat-rank__chart">
        <CrmBarList v-if="barItems.length" :items="barItems" />
        <NEmpty v-else-if="!loading" description="暂无排名数据" size="small" />
      </NCard>

      <NDataTable
        class="crm-stat-rank__table"
        size="small"
        :bordered="false"
        :columns="columns"
        :data="pageRows"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
      >
        <template #empty>
          <NEmpty description="暂无排名数据" size="small" />
        </template>
      </NDataTable>

      <CrmStatPagination
        :page="page"
        :page-size="pageSize"
        :item-count="rows.length"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-stat-rank__switcher {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.crm-stat-rank__notice {
  margin-bottom: 12px;
}

.crm-stat-rank__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.crm-stat-rank__field {
  width: 170px;
}

.crm-stat-rank__date {
  width: 240px;
}

.crm-stat-rank__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.crm-stat-rank__chart {
  margin-bottom: 12px;
}
</style>
