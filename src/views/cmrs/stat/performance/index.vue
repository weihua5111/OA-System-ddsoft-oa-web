<script setup lang="ts">
/**
 * 销售业绩统计
 *
 * 20261026-chenweihua：
 * - 业绩完成度用契约 §4.6 的 /crm/stat/performance，销售预测用 /crm/stat/forecast ——
 *   「业绩」既有已完成的账，也有还没落地的预期，两个接口合起来才是完整的业绩视图；
 * - 平均完成率按目标额加权：直接对每个人的完成率取平均，
 *   一个目标 1 万完成 100% 和一个目标 100 万完成 10% 会被当成同样重要，明显不对；
 * - 两个接口都返回全量数组、没有分页参数，分页在前端做。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmForecast, fetchCrmPerformance } from '@/service/api/cmrs';
import { useAuth } from '@/hooks/business/auth';
import type { CrmForecastVO, CrmPerformanceVO } from '@/types/api/cmrs';
import { formatCrmAmount, formatCrmPercent } from '@/views/cmrs/utils/format';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import { STAT_PERMS } from '@/views/cmrs/stat/perms';
import CrmBarList from '@/views/cmrs/stat/components/CrmBarList.vue';
import CrmStatCard from '@/views/cmrs/stat/components/CrmStatCard.vue';
import CrmStatPagination from '@/views/cmrs/stat/components/CrmStatPagination.vue';
import type { CrmBarItem } from '@/views/cmrs/stat/components/crmBar';

defineOptions({ name: 'CrmStatPerformance' });

const rows = ref<CrmPerformanceVO[]>([]);
const forecastRows = ref<CrmForecastVO[]>([]);
const loading = ref(false);
const year = ref<number | null>(new Date().getFullYear());
const quarter = ref<number | null>(null);
const page = ref(1);
const pageSize = ref(10);

const { hasAuth } = useAuth();

/** 无查看权限与「没有数据」必须分开显示：前者是权限问题，后者是业务事实 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const [performance, forecast] = await Promise.all([
      fetchCrmPerformance({ year: year.value, quarter: quarter.value }),
      fetchCrmForecast({ year: year.value })
    ]);
    rows.value = performance;
    forecastRows.value = forecast;
    page.value = 1;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

/** 目标总额 */
const totalTarget = computed(() => rows.value.reduce((acc, row) => acc + row.targetAmount, 0));

/** 完成总额 */
const totalAchieved = computed(() => rows.value.reduce((acc, row) => acc + row.achievedAmount, 0));

/** 加权平均完成率：按目标额加权 */
const avgCompletion = computed(() => {
  if (!totalTarget.value) return 0;
  return totalAchieved.value / totalTarget.value;
});

/** 预测金额合计 */
const totalForecast = computed(() => forecastRows.value.reduce((acc, row) => acc + row.forecastAmount, 0));

/** 完成度横条 */
const barItems = computed<CrmBarItem[]>(() =>
  rows.value.map(row => ({
    label: row.ownerName,
    value: row.achievedAmount,
    text: `${formatCrmAmount(row.achievedAmount)} / ${formatCrmAmount(row.targetAmount)}`,
    sub: `完成率 ${formatCrmPercent(row.completionRate)}`
  }))
);

/** 前端分页切片 */
const pageRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

const columns: DataTableColumns<CrmPerformanceVO> = [
  { title: '姓名', key: 'ownerName', width: 140 },
  {
    title: '目标额',
    key: 'targetAmount',
    width: 150,
    align: 'right',
    render: row => formatCrmAmount(row.targetAmount)
  },
  {
    title: '完成额',
    key: 'achievedAmount',
    width: 150,
    align: 'right',
    render: row => formatCrmAmount(row.achievedAmount)
  },
  {
    title: '完成率',
    key: 'completionRate',
    width: 110,
    align: 'right',
    render: row => formatCrmPercent(row.completionRate)
  }
];

const forecastColumns: DataTableColumns<CrmForecastVO> = [
  { title: '月份', key: 'month', width: 120 },
  {
    title: '预计金额',
    key: 'forecastAmount',
    width: 150,
    align: 'right',
    render: row => formatCrmAmount(row.forecastAmount)
  },
  {
    title: '概率金额',
    key: 'probabilityAmount',
    width: 150,
    align: 'right',
    render: row => formatCrmAmount(row.probabilityAmount)
  }
];

const rowKey = (row: CrmPerformanceVO): string => row.ownerId;
const forecastRowKey = (row: CrmForecastVO): string => row.month;

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <CrmPageShell title="销售业绩统计" description="成员目标的完成情况与销售预测">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看统计数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>
    <template v-else>
      <NSpace :size="8" align="center" class="crm-stat-performance__filter">
        <NInputNumber
          :value="year"
          :min="1970"
          :max="9999"
          :precision="0"
          :show-button="false"
          placeholder="年份"
          class="crm-stat-performance__year"
          @update:value="v => (year = v)"
        />
        <NSelect
          :value="quarter"
          :options="[
            { label: '第一季度', value: 1 },
            { label: '第二季度', value: 2 },
            { label: '第三季度', value: 3 },
            { label: '第四季度', value: 4 }
          ]"
          clearable
          placeholder="季度（留空为全年）"
          class="crm-stat-performance__quarter"
          @update:value="v => (quarter = v)"
        />
        <NButton type="primary" :loading="loading" @click="loadData">查询</NButton>
      </NSpace>

      <div class="crm-stat-performance__cards">
        <CrmStatCard label="目标总额" :value="formatCrmAmount(totalTarget)" hint="所选范围内成员目标之和" />
        <CrmStatCard
          label="完成总额"
          :value="formatCrmAmount(totalAchieved)"
          accent="primary"
          hint="所选范围内已完成金额"
        />
        <CrmStatCard label="平均完成率" :value="formatCrmPercent(avgCompletion)" accent="success" hint="按目标额加权" />
        <CrmStatCard label="预测金额" :value="formatCrmAmount(totalForecast)" accent="warning" hint="销售预测合计" />
      </div>

      <NCard title="目标完成度" :bordered="false" size="small" class="crm-stat-performance__chart">
        <CrmBarList v-if="barItems.length" :items="barItems" />
        <NEmpty v-else-if="!loading" description="暂无业绩数据" size="small" />
      </NCard>

      <NDataTable
        class="crm-stat-performance__table"
        size="small"
        :bordered="false"
        :columns="columns"
        :data="pageRows"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
      >
        <template #empty>
          <NEmpty description="暂无业绩数据" size="small" />
        </template>
      </NDataTable>

      <CrmStatPagination
        :page="page"
        :page-size="pageSize"
        :item-count="rows.length"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />

      <NCard title="销售预测" :bordered="false" size="small" class="crm-stat-performance__forecast">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="forecastColumns"
          :data="forecastRows"
          :loading="loading"
          :pagination="false"
          :row-key="forecastRowKey"
        >
          <template #empty>
            <NEmpty description="暂无预测数据" size="small" />
          </template>
        </NDataTable>
      </NCard>
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-stat-performance__filter {
  margin-bottom: 12px;
}

.crm-stat-performance__year {
  width: 120px;
}

.crm-stat-performance__quarter {
  width: 140px;
}

.crm-stat-performance__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.crm-stat-performance__chart {
  margin-bottom: 12px;
}

.crm-stat-performance__forecast {
  margin-top: 12px;
}
</style>
