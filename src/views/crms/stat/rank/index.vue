<script setup lang="ts">
/**
 * 销售排名统计（个人排名 / 部门排名）
 *
 * 20261027-chenweihua：原型导出成 16 张图（个人排名 8 张 + 部门排名 8 张），
 * 实际是**两个页面 × 8 个指标集** —— 切「指标」下拉时统计条、排行条形图、
 * 表格列一起换口径，所以这里做 2 页 8 指标，不做 16 页。
 *
 * 20261031-chenweihua：8 个指标集原来有 7 个拿不到自己的口径 ——
 * 后端只认成交额 / 订单数 / 新增客户数三个，其余全部回落成成交额排行，
 * 页面看上去有 8 套指标，其实只有 1 套。现在后端按指标分派取数
 * （见 CrmRankMetricEnum），每个指标集有自己的统计条、条形图与表格列。
 *
 * 20261031-chenweihua：部门排名与人员 / 部门筛选改成后端聚合与后端过滤，
 * 切维度、换筛选都会重新取数；「签到次数」的事实源在宿主 attendance 模块，
 * BP-05 收尾后已接上真实打卡条数。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmRank } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmRankVO } from '@/types/api/crms';
import { formatCrmAmount, formatCrmNumber, formatCrmPercent, formatCrmText } from '@/views/crms/utils/format';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import { STAT_PERMS } from '@/views/crms/stat/perms';
import CrmBarList from '@/views/crms/stat/components/CrmBarList.vue';
import CrmStatCard from '@/views/crms/stat/components/CrmStatCard.vue';
import CrmStatPagination from '@/views/crms/stat/components/CrmStatPagination.vue';
import type { CrmBarItem } from '@/views/crms/stat/components/crmBar';
import { CRM_RANK_METRICS, buildRankMetricOptions } from '@/views/crms/stat/rank/rankMetrics';
import type { CrmRankDimension, CrmRankNumericField, CrmRankStat } from '@/views/crms/stat/rank/rankMetrics';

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
/**
 * 排序方向。
 * 20261031-chenweihua：排序按钮以前只按金额倒序重排一次，
 * 对「线索转化率」这类指标集排的根本不是同一个数。
 */
const sortAsc = ref(false);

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
 * 统计条取值。
 *
 * 20261031-chenweihua：每个统计项在 rankMetrics.ts 里指明了自己的来源字段
 * （source 直接求和，numerator + denominator 是两个数相除），
 * 这里只负责按定义求和 —— 口径写在定义表里，改口径不用改页面。
 */
function statValue(stat: CrmRankStat): string | null {
  if (stat.source) {
    const total = sumField(stat.source);
    if (total === null) return null;
    return formatStatValue(total, stat.format);
  }
  if (stat.numerator && stat.denominator) {
    const part = sumField(stat.numerator);
    const whole = sumField(stat.denominator);
    if (part === null || whole === null || whole === 0) return null;
    return formatStatValue((part / whole) * 100, stat.format);
  }
  return null;
}

/**
 * 求和。
 * 所有行上这个字段都没有值时返回 null（不是 0）——
 * 「没有这个口径」和「这个口径是 0」在页面上必须分开。
 */
function sumField(field: CrmRankNumericField): number | null {
  let total = 0;
  let found = false;
  rows.value.forEach(row => {
    const value = row[field];
    if (typeof value === 'number') {
      total += value;
      found = true;
    }
  });
  return found ? total : null;
}

/** 按统计项声明的格式输出 */
function formatStatValue(value: number, format?: CrmRankStat['format']): string {
  if (format === 'money') return formatCrmAmount(value);
  if (format === 'percent') return formatCrmPercent(value);
  return formatCrmNumber(value);
}

/** 统计条 */
const statItems = computed(() =>
  metric.value.stats.map(stat => ({
    key: stat.key,
    // 20261030-chenweihua：个人 / 部门两套原型对同一个指标的措辞有出入（开票金额 / 开票数量）
    label: stat.labelByDimension?.[dimension.value] ?? stat.label,
    value: statValue(stat) ?? '—',
    hint: statValue(stat) ? '按排行数据汇总' : '该口径暂无数据'
  }))
);

/** 排行横条：取前 10 名 */
const barItems = computed<CrmBarItem[]>(() =>
  rows.value.slice(0, 10).map(row => {
    // 20261031-chenweihua：条形图按当前指标集的主数值画 ——
    // 以前固定用 amount，线索转化率 / 利润率这些指标集没有 amount，图直接画不出来。
    const value = Number(row[metric.value.primaryField] ?? 0);
    return {
      label: `${row.rank}. ${dimension.value === 'dept' ? formatCrmText(row.deptName) : formatCrmText(row.ownerName)}`,
      value,
      text: formatStatValue(value, metric.value.primaryFormat),
      sub: formatCrmText(row.deptName)
    };
  })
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

const rowKey = (row: CrmRankVO): string =>
  // 部门排名的行没有归属人（ownerId 为空），拿它做行键会整列撞 key
  dimension.value === 'dept' ? row.deptId || row.deptName || '' : row.ownerId;

/** 导出列（与表格列一致） */
const exportColumns = computed(() => metric.value.columns.map(column => ({ key: column.key, title: column.title })));

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchCrmRank({
      // dimension 是指标口径（8 个指标集的 key），groupBy 是分组维度（个人 / 部门）
      dimension: metric.value.key,
      groupBy: dimension.value,
      ownerId: ownerId.value,
      deptId: deptId.value,
      dateStart: dateRange.value ? dateRange.value[0] : null,
      dateEnd: dateRange.value ? dateRange.value[1] : null
    });
    rows.value = res;
    page.value = 1;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/**
 * 切换个人 / 部门排名。
 *
 * 20261031-chenweihua：以前切维度只改了本地变量、不重新取数 ——
 * 切过去看到的还是同一份按人的数据。现在部门排名由后端按部门聚合，切维度就重查。
 */
function handleDimensionChange(next: CrmRankDimension): void {
  if (dimension.value === next) return;
  dimension.value = next;
  loadData().catch(() => undefined);
}

/** 切换指标集：指标变了口径就变了，必须重新取数 */
function handleMetricChange(next: string | null): void {
  const value = next ?? metricKey.value;
  if (value === metricKey.value) return;
  metricKey.value = value;
  loadData().catch(() => undefined);
}

/** 排序：按当前指标集的主数值升 / 降序切换 */
function handleSort(): void {
  sortAsc.value = !sortAsc.value;
  const field = metric.value.primaryField;
  rows.value = [...rows.value].sort((a, b) => {
    const left = Number(a[field] ?? 0);
    const right = Number(b[field] ?? 0);
    return sortAsc.value ? left - right : right - left;
  });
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
        <NButton
          size="small"
          :type="dimension === 'personal' ? 'primary' : 'default'"
          @click="handleDimensionChange('personal')"
        >
          个人排名
        </NButton>
        <NButton
          size="small"
          :type="dimension === 'dept' ? 'primary' : 'default'"
          @click="handleDimensionChange('dept')"
        >
          部门排名
        </NButton>
      </div>

      <!-- 筛选行 -->
      <div class="crm-stat-rank__filter crm-filter-row">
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
          @update:value="handleMetricChange"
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
