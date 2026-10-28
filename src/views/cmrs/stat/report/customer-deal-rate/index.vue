<script setup lang="ts">
/**
 * 客户成交率分析
 *
 * 20261027-chenweihua：原型《客户成交率分析》的版面是「年份 / 选择部门 / 选择人员 / 查询 / 重置」
 * 加一张堆叠面积图（横轴 1~12 月，三个系列：首次成交率% / 续约率% / 流失率%）。
 * Axure 里这张图是 Axhub Charts 的图片资源，坐标轴与分组口径在导出后的 HTML 里读不出来 ——
 * 原型本身没给机器可读的规格。
 *
 * 20261028-chenweihua：之前按「主图 + 堆叠图」写了两块空卡片，
 * 但原型截图上只有**一张**堆叠面积图 —— 删掉多余的那块，改成真正的 ECharts 面积图。
 *
 * <p>后端也还没有「成交率」这个聚合端点（成交率 = 成交客户数 ÷ 客户总数，
 * 且要按维度分组），所以本页按原型把筛选行与图表区结构做出来，
 * 数据位置如实说明「接口未就绪」，不拿别的口径凑数。
 */
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/cmrs/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/cmrs/stat/components/CrmStatChart.vue';
import { statYearOptions } from '@/views/cmrs/stat/report/analysisFilters';
import { buildChartOption } from '@/views/cmrs/stat/report/chartOptions';
import type { CrmReportChartDef } from '@/views/cmrs/stat/report/chartOptions';

defineOptions({ name: 'CrmStatReportCustomerDealRate' });

const message = useMessage();

/** 年份 */
const year = ref<number | null>(null);
/** 加载中（结构页，取数接口未就绪，这里只用来让查询按钮有反馈） */
const loading = ref(false);

/** 年份选项（近 5 年） */
const yearOptions = computed(() => statYearOptions());

/**
 * 图表声明。
 *
 * 20261028-chenweihua：三个系列按原型的图例文案写（带 %），
 * 堆叠面积图（原型是三层叠在一起的颜色带）。
 */
const chartDef: CrmReportChartDef = {
  type: 'area',
  categoryKey: 'month',
  series: [
    { key: 'firstDealRate', label: '首次成交率%' },
    { key: 'renewRate', label: '续约率%' },
    { key: 'churnRate', label: '流失率%' }
  ]
};

/** 图表配置（后端聚合端点未就绪，取不到数据点） */
const chartOption = computed(() => buildChartOption(chartDef, []));

/** 查询：接口未就绪，如实说明，不做假 loading */
function handleSearch(): void {
  message.warning('成交率聚合接口尚未就绪（后端包 BP-10），本页暂取不到数据');
}

/** 重置 */
function handleReset(): void {
  year.value = null;
}
</script>

<template>
  <CrmPageShell title="客户成交率分析" description="按年份与维度看客户成交率">
    <CrmAnalysisFilterBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <NSelect
        :value="year"
        :options="yearOptions"
        clearable
        placeholder="年份"
        class="crm-deal-rate__control"
        @update:value="(v: number | null) => (year = v)"
      />
      <NSelect :value="null" clearable disabled placeholder="选择部门" class="crm-deal-rate__control" />
      <NSelect :value="null" clearable disabled placeholder="选择人员" class="crm-deal-rate__control" />
    </CrmAnalysisFilterBar>

    <NAlert type="warning" :bordered="false" class="crm-deal-rate__notice">
      成交率聚合接口（按维度分组统计成交客户数 ÷ 客户总数）后端尚未提供，
      本页先按原型把筛选行与图表区结构做出来，数据位置留空待接口补齐。
    </NAlert>

    <NCard :bordered="false" size="small" class="crm-deal-rate__chart">
      <template #header>
        <span class="crm-deal-rate__chart-title">成交率分布</span>
      </template>
      <CrmStatChart :option="chartOption" height="520px" empty="成交率接口未就绪，暂无数据" />
    </NCard>
  </CrmPageShell>
</template>

<style scoped>
.crm-deal-rate__control {
  width: 170px;
}

.crm-deal-rate__notice {
  margin-bottom: 12px;
}

.crm-deal-rate__chart {
  min-height: 520px;
}

.crm-deal-rate__chart-title {
  font-size: 15px;
  font-weight: 600;
}
</style>
