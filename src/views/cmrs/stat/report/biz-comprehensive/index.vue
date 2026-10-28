<script setup lang="ts">
/**
 * 业务综合统计
 *
 * 20261027-chenweihua：原型《业务综合统计》的筛选行是「指标 / 按月统计 / 选择部门 / 选择人员 /
 * 查询 / 重置」，指标下拉的九个选项与 Axure 注释完全一致：
 * 跟进次数 / 跟进客户数 / 成交订单 / 成交金额 / 成交产品总数 / 销售成本 / 销售利润 / 退款总额 / 回款总额。
 * 内容区是一张 1260×740 的柱状图（Axhub Charts 图片，坐标轴与分组口径在导出 HTML 里读不出来）。
 *
 * <p>后端没有「按月 + 按指标」的业务综合聚合端点，所以本页按原型把筛选行与图表区结构做出来，
 * 数据位置如实说明「接口未就绪」，不拿别的口径（比如 /crm/stat/summary 的八个总数）凑数 ——
 * 那八个数是全量累计，不是按月按指标，拿来画柱图会得到一张完全错误的图。
 *
 * 20261028-chenweihua：图表区改成真正的 ECharts 柱状图（坐标轴 / 图例都画出来），
 * 中间盖一层空态提示 —— 之前只有一块 NEmpty，坐标轴与图例的位置全丢了，
 * 接口落地后还要重新做一遍版式。
 */
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/cmrs/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/cmrs/stat/components/CrmStatChart.vue';
import {
  CRM_STAT_DEFAULT_GRANULARITY,
  CRM_STAT_GRANULARITY_OPTIONS,
  defaultStatRange
} from '@/views/cmrs/stat/report/analysisFilters';
import { buildChartOption } from '@/views/cmrs/stat/report/chartOptions';
import type { CrmReportChartDef } from '@/views/cmrs/stat/report/chartOptions';

/** 指标下拉选项（Axure 注释原文） */
const METRIC_OPTIONS = [
  { label: '跟进次数', value: 'followup' },
  { label: '跟进客户数', value: 'followupCustomer' },
  { label: '成交订单', value: 'dealOrder' },
  { label: '成交金额', value: 'dealAmount' },
  { label: '成交产品总数', value: 'dealProduct' },
  { label: '销售成本', value: 'cost' },
  { label: '销售利润', value: 'profit' },
  { label: '退款总额', value: 'refund' },
  { label: '回款总额', value: 'received' }
];

defineOptions({ name: 'CrmStatReportBizComprehensive' });

const message = useMessage();

/** 指标 */
const metric = ref<string>('followup');
/** 统计粒度 */
const granularity = ref<string>(CRM_STAT_DEFAULT_GRANULARITY);
/** 日期区间 */
const dateRange = ref<[number, number] | null>(defaultStatRange(CRM_STAT_DEFAULT_GRANULARITY));
/** 加载中 */
const loading = ref(false);

/** 指标选项 */
const metricOptions = computed(() => METRIC_OPTIONS);

/** 当前指标的名称（图表标题与图例都用它） */
const metricLabel = computed(() => METRIC_OPTIONS.find(item => item.value === metric.value)?.label ?? '');

/**
 * 图表声明。
 *
 * 20261028-chenweihua：原型是单系列柱状图（横轴 1~12 月，纵轴计数），
 * 系列名跟着指标走 —— 换指标时图例跟着换。
 */
const chartDef = computed<CrmReportChartDef>(() => ({
  type: 'bar',
  categoryKey: 'month',
  series: [{ key: 'value', label: metricLabel.value }]
}));

/** 图表配置（后端聚合端点未就绪，取不到数据点） */
const chartOption = computed(() => buildChartOption(chartDef.value, []));

/** 查询：接口未就绪，如实说明 */
function handleSearch(): void {
  message.warning('业务综合统计聚合接口尚未就绪（后端包 BP-10），本页暂取不到数据');
}

/** 重置 */
function handleReset(): void {
  metric.value = 'followup';
  granularity.value = CRM_STAT_DEFAULT_GRANULARITY;
  dateRange.value = defaultStatRange(CRM_STAT_DEFAULT_GRANULARITY);
}
</script>

<template>
  <CrmPageShell title="业务综合统计" description="按月看跟进、成交、成本与回款等业务指标">
    <CrmAnalysisFilterBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <NSelect
        :value="metric"
        :options="metricOptions"
        class="crm-biz-comprehensive__control"
        @update:value="(v: string) => (metric = v)"
      />
      <NSelect
        :value="granularity"
        :options="CRM_STAT_GRANULARITY_OPTIONS"
        class="crm-biz-comprehensive__control"
        @update:value="(v: string) => (granularity = v)"
      />
      <NSelect :value="null" clearable disabled placeholder="选择部门" class="crm-biz-comprehensive__control" />
      <NSelect :value="null" clearable disabled placeholder="选择人员" class="crm-biz-comprehensive__control" />
    </CrmAnalysisFilterBar>

    <NAlert type="warning" :bordered="false" class="crm-biz-comprehensive__notice">
      「按月 + 按指标」的业务综合聚合接口后端尚未提供（后端包 BP-10），
      本页先按原型把筛选行与图表区结构做出来，数据位置留空待接口补齐。
    </NAlert>

    <NCard :bordered="false" size="small" class="crm-biz-comprehensive__chart">
      <template #header>
        <span class="crm-biz-comprehensive__chart-title">{{ metricLabel }}趋势</span>
      </template>
      <CrmStatChart :option="chartOption" height="520px" empty="业务综合统计接口未就绪，暂无数据" />
    </NCard>
  </CrmPageShell>
</template>

<style scoped>
.crm-biz-comprehensive__control {
  width: 170px;
}

.crm-biz-comprehensive__notice {
  margin-bottom: 12px;
}

.crm-biz-comprehensive__chart {
  min-height: 520px;
}

.crm-biz-comprehensive__chart-title {
  font-size: 15px;
  font-weight: 600;
}
</style>
