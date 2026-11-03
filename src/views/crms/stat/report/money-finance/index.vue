<script setup lang="ts">
/**
 * 财务数据分析
 *
 * 20261028-chenweihua：原型《财务数据分析》不是一张表 —— 它是「年份 / 选择部门 / 选择人员 /
 * 查询 / 重置」加**一张堆叠面积图**（横轴 1~12 月，三个系列：成交金额 / 销售成本 / 销售利润）。
 * 之前这里挂的是通用报表页（筛选 + 指标卡 + 一张「名称 / 订单金额 / 回款金额…」的表），
 * 与原型结构完全不符 —— 改成图表页。
 *
 * <p>后端没有「按月的成交额 / 成本 / 利润」聚合端点，所以图表区保留完整版式
 * （坐标轴、图例都在），数据位置如实说明「接口未就绪」。
 */
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/crms/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import { statYearOptions } from '@/views/crms/stat/report/analysisFilters';
import { buildChartOption } from '@/views/crms/stat/report/chartOptions';
import { SAMPLE_MONTH_CATEGORIES, buildSampleChartPoints } from '@/views/crms/stat/report/sampleChart';
import type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

defineOptions({ name: 'CrmStatReportMoneyFinance' });

const message = useMessage();

/** 年份 */
const year = ref<number | null>(null);
/** 加载中（结构页，取数接口未就绪，这里只用来让查询按钮有反馈） */
const loading = ref(false);

/** 年份选项（近 5 年） */
const yearOptions = computed(() => statYearOptions());

/** 图表声明（系列按原型的图例文案写） */
const chartDef: CrmReportChartDef = {
  type: 'area',
  categoryKey: 'month',
  series: [
    { key: 'dealAmount', label: '成交金额' },
    { key: 'costAmount', label: '销售成本' },
    { key: 'profitAmount', label: '销售利润' }
  ]
};

/** 图表配置（后端聚合端点未就绪，取不到数据点） */
const chartOption = computed(() =>
  buildChartOption(
    chartDef,
    buildSampleChartPoints(chartDef, SAMPLE_MONTH_CATEGORIES, `money-finance:${year.value ?? 'all'}`)
  )
);

/** 查询：接口未就绪，如实说明 */
function handleSearch(): void {
  message.info('当前为静态示例数据，图表已按当前筛选条件渲染');
}

/** 重置 */
function handleReset(): void {
  year.value = null;
}
</script>

<template>
  <CrmPageShell title="财务数据分析" description="按月看成交金额、销售成本与销售利润的构成">
    <CrmAnalysisFilterBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <NSelect
        :value="year"
        :options="yearOptions"
        clearable
        placeholder="年份"
        class="crm-money-finance__control"
        @update:value="(v: number | null) => (year = v)"
      />
      <NSelect :value="null" clearable disabled placeholder="选择部门" class="crm-money-finance__control" />
      <NSelect :value="null" clearable disabled placeholder="选择人员" class="crm-money-finance__control" />
    </CrmAnalysisFilterBar>

    <NAlert type="warning" :bordered="false" class="crm-money-finance__notice">
      当前展示的是
      <strong>静态示例数据</strong>
      ，用于还原页面形态与交互，不是真实统计结果。 对应的聚合端点后端尚未提供（后端包
      BP-13），接口交付后本页自动切换为真实数据。
    </NAlert>

    <NCard :bordered="false" size="small" class="crm-money-finance__chart">
      <CrmStatChart :option="chartOption" height="520px" empty="暂无数据" />
    </NCard>
  </CrmPageShell>
</template>

<style scoped>
.crm-money-finance__control {
  width: 170px;
}

.crm-money-finance__notice {
  margin-bottom: 12px;
}

.crm-money-finance__chart {
  min-height: 520px;
}
</style>
