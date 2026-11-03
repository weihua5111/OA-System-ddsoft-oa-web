<script setup lang="ts">
/**
 * 销售预测分析
 *
 * 20261027-chenweihua：原型《销售预测分析》版面是「筛选行 → 汇总条 + 统计说明 + 导出 → 预测表」，
 * 表格四列：时间 / 商机数量 / 预计销售金额 / 概率金额，行是 2019-01 ~ 2019-12 这样的月份。
 *
 * 20261027-chenweihua：数据来自后端 `/crm/stat/forecast`，按**预计成交日期**落在哪个月分组，
 * 不是按创建时间 —— 预测看的是「这个月预计签多少单」，这一点在页面说明里写明，
 * 否则用户会以为是「这个月新建了多少商机」。
 *
 * 20261027-chenweihua：原型的筛选行只有「选择部门 / 选择人员」，没有日期区间，
 * 年份由后端按 year 入参决定，所以这里不额外加年份下拉（加了会让人以为它生效）。
 */
import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmForecast } from '@/service/api/crms';
import type { CrmForecastVO } from '@/types/api/crms';
import { formatCrmMoney, formatCrmNumber } from '@/views/crms/utils/format';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/crms/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import { statYearOptions } from '@/views/crms/stat/report/analysisFilters';
import { buildChartOption, toChartPoints } from '@/views/crms/stat/report/chartOptions';
import type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

/** 表格行 */
interface ForecastRow {
  key: string;
  month: string;
  count: number;
  forecastAmount: number;
  probabilityAmount: number;
}

defineOptions({ name: 'CrmStatReportSalesForecastAnalysis' });

const message = useMessage();

/** 年份 */
const year = ref<number | null>(null);
/** 加载中 */
const loading = ref(false);
/** 后端返回的月度预测 */
const months = ref<CrmForecastVO[]>([]);

/** 年份选项（近 5 年） */
const yearOptions = computed(() => statYearOptions());

/** 表格数据 */
const rows = computed<ForecastRow[]>(() =>
  months.value.map(item => ({
    key: item.month,
    month: item.month,
    count: item.count,
    forecastAmount: item.forecastAmount,
    probabilityAmount: item.probabilityAmount
  }))
);

/** 汇总条 */
const summary = computed(() =>
  rows.value.reduce(
    (acc, item) => ({
      count: acc.count + item.count,
      forecastAmount: acc.forecastAmount + item.forecastAmount,
      probabilityAmount: acc.probabilityAmount + item.probabilityAmount
    }),
    { count: 0, forecastAmount: 0, probabilityAmount: 0 }
  )
);

/** 表格列 */
const columns: DataTableColumns<ForecastRow> = [
  { title: '时间', key: 'month', width: 140 },
  { title: '商机数量', key: 'count', width: 120, align: 'right', render: row => formatCrmNumber(row.count) },
  {
    title: '预计销售金额',
    key: 'forecastAmount',
    width: 160,
    align: 'right',
    render: row => formatCrmMoney(row.forecastAmount)
  },
  {
    title: '概率金额',
    key: 'probabilityAmount',
    width: 160,
    align: 'right',
    render: row => formatCrmMoney(row.probabilityAmount)
  }
];

/** 导出下拉项（原型：当前分类 / 选中数据） */
const exportOptions = [
  { label: '当前分类', key: 'category' },
  { label: '选中数据', key: 'selected', disabled: true }
];

/**
 * 柱状图声明。
 *
 * 20261028-chenweihua：原型表格上方是一张分组柱状图（横轴月份，两根系列：
 * 预计销售金额 / 概率金额）—— 之前只有下面那张表，补上。
 */
const chartDef: CrmReportChartDef = {
  type: 'groupedBar',
  categoryKey: 'month',
  series: [
    { key: 'forecastAmount', label: '预计销售金额' },
    { key: 'probabilityAmount', label: '概率金额' }
  ]
};

/** 柱状图配置（数据与下面的表同源：/crm/stat/forecast） */
const chartOption = computed(() => buildChartOption(chartDef, toChartPoints(months.value, chartDef)));

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    months.value = await fetchCrmForecast({ year: year.value });
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 查询 */
function handleSearch(): void {
  loadData().catch(() => undefined);
}

/** 重置 */
function handleReset(): void {
  year.value = null;
  loadData().catch(() => undefined);
}

/**
 * 导出。
 * 20261027-chenweihua：统计报表的导出模块后端还没提供（BP-09），点下去如实说明。
 */
function handleExport(key: string): void {
  if (key !== 'category') return;
  message.warning('统计报表导出模块后端尚未提供（后端包 BP-09），本页暂不能导出');
}

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="销售预测分析" description="按预计成交月份看商机数量、预计销售金额与概率金额">
    <CrmAnalysisFilterBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <NTooltip>
        <template #trigger>
          <NSelect :value="null" clearable disabled placeholder="选择部门" class="crm-forecast__control" />
        </template>
        统计端点只接受年份，暂不支持按部门过滤
      </NTooltip>
      <NTooltip>
        <template #trigger>
          <NSelect :value="null" clearable disabled placeholder="选择人员" class="crm-forecast__control" />
        </template>
        统计端点只接受年份，暂不支持按人员过滤
      </NTooltip>
      <!--
      20261027-chenweihua：原型的筛选行只有「选择部门 / 选择人员」，但这两个后端都不支持（已禁用），
      而后端唯一认的入参是 year。不补这个下拉，这张页就一个能用的筛选都没有；
      补了之后原型那两个控件的位置不变，只在按钮前多一个年份。
      -->
      <NSelect
        :value="year"
        :options="yearOptions"
        clearable
        placeholder="年份"
        class="crm-forecast__year-select"
        @update:value="(v: number | null) => (year = v)"
      />
    </CrmAnalysisFilterBar>

    <NCard :bordered="false" size="small" class="crm-forecast__chart">
      <CrmStatChart :option="chartOption" height="400px" :empty="months.length ? '' : '暂无数据'" />
    </NCard>

    <div class="crm-forecast__summary">
      <span class="crm-forecast__summary-text">
        商机数量: {{ formatCrmNumber(summary.count) }}， 预计销售金额：{{ formatCrmMoney(summary.forecastAmount) }}，
        概率金额：{{ formatCrmMoney(summary.probabilityAmount) }}
      </span>
      <NSpace :size="8" align="center">
        <NTooltip>
          <template #trigger>
            <NButton>统计说明</NButton>
          </template>
          预计销售金额 = 商机金额合计；概率金额 = 预计签单金额 × 成交机率
        </NTooltip>
        <NDropdown :options="exportOptions" @select="(key: string) => handleExport(key)">
          <NButton>导出 ▾</NButton>
        </NDropdown>
      </NSpace>
    </div>

    <NSpace :size="8" align="center" class="crm-forecast__year">
      <NText depth="3">统计口径：按预计成交日期所在月份分组</NText>
    </NSpace>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :pagination="false"
      :row-key="(row: ForecastRow) => row.key"
    >
      <template #empty>
        <NEmpty description="暂无数据" size="small" />
      </template>
    </NDataTable>
  </CrmPageShell>
</template>

<style scoped>
.crm-forecast__control {
  width: 170px;
}

.crm-forecast__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border-radius: 4px;
  background: rgb(var(--n-color-hover));
}

.crm-forecast__chart {
  margin-bottom: 12px;
}

.crm-forecast__summary-text {
  font-size: 13px;
}

.crm-forecast__year {
  margin-bottom: 8px;
}

.crm-forecast__year-select {
  width: 140px;
}
</style>
