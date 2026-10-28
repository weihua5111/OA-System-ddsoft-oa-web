<script setup lang="ts">
/**
 * 业务增长统计
 *
 * 20261027-chenweihua：原型《业务增长统计》的筛选行是「指标 / 增长率口径 / 选择部门 / 年份多选 /
 * 查询 / 重置」，指标下拉八个选项与 Axure 注释一致：
 * 新增客户 / 新增商机 / 新增线索 / 新增订单 / 成交订单 / 成交总额 / 回款总额 / 费用支出；
 * 增长率口径只有「同比增长率 / 环比增长率」两项。
 * 原型注释里还写明了两个增长率的定义（同比 = 与去年同期比，环比 = 与上一周期比），
 * 这两段定义直接放到页面上，别让人猜。
 *
 * 20261027-chenweihua：原型的第 4 个筛选位显示成 2019年 / 2018年 / 2017年 三个标签，
 * 是一个多选年份控件（Axure 注释里写的是「人员选择组件」，与画面不符，按画面走）。
 * 这里给的是近 5 年，默认选中近 3 年。
 *
 * <p>后端没有「增长率」聚合端点，所以本页按原型把筛选行与图表区结构做出来，
 * 数据位置如实说明「接口未就绪」。
 *
 * 20261028-chenweihua：图表区改成真正的 ECharts 分组柱状图（坐标轴 / 图例都画出来），
 * 中间盖一层空态提示 —— 之前只有一块 NEmpty，版式全丢了。
 */
import { computed, ref } from 'vue';
import { useMessage } from 'naive-ui';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/cmrs/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/cmrs/stat/components/CrmStatChart.vue';
import { statYearOptions } from '@/views/cmrs/stat/report/analysisFilters';
import { buildChartOption } from '@/views/cmrs/stat/report/chartOptions';
import type { CrmReportChartDef } from '@/views/cmrs/stat/report/chartOptions';

/** 指标下拉选项（Axure 注释原文） */
const METRIC_OPTIONS = [
  { label: '新增客户', value: 'newCustomer' },
  { label: '新增商机', value: 'newOpportunity' },
  { label: '新增线索', value: 'newLead' },
  { label: '新增订单', value: 'newOrder' },
  { label: '成交订单', value: 'dealOrder' },
  { label: '成交总额', value: 'dealAmount' },
  { label: '回款总额', value: 'receivedAmount' },
  { label: '费用支出', value: 'expenseAmount' }
];

/** 增长率口径 */
const RATE_OPTIONS = [
  { label: '同比增长率', value: 'yoy' },
  { label: '环比增长率', value: 'mom' }
];

defineOptions({ name: 'CrmStatReportBizGrowth' });

const message = useMessage();

/** 指标 */
const metric = ref<string>('newCustomer');
/** 增长率口径 */
const rateType = ref<string>('yoy');
/** 加载中 */
const loading = ref(false);

/** 指标选项 */
const metricOptions = computed(() => METRIC_OPTIONS);
/** 增长率口径选项 */
const rateOptions = computed(() => RATE_OPTIONS);
/** 年份选项（近 5 年） */
const yearOptions = computed(() => statYearOptions());
/** 年份多选（默认近 3 年，与原型画面一致） */
const years = ref<number[]>(yearOptions.value.slice(0, 3).map(item => item.value));

/** 默认选中的近 3 年 */
function defaultYears(): number[] {
  return yearOptions.value.slice(0, 3).map(item => item.value);
}

/** 当前增长率口径的名称（图表标题与系列名都用它） */
const rateLabel = computed(() => RATE_OPTIONS.find(item => item.value === rateType.value)?.label ?? '');

/**
 * 图表声明。
 *
 * 20261028-chenweihua：原型是分组柱状图，一个被选中的年份一根系列
 * （图例写的是「2018年同比增长率%」「2019年同比增长率%」），横轴是 1~12 月。
 */
const chartDef = computed<CrmReportChartDef>(() => ({
  type: 'groupedBar',
  categoryKey: 'month',
  series: years.value.map(year => ({ key: `y${year}`, label: `${year}年${rateLabel.value}` }))
}));

/** 图表配置（后端聚合端点未就绪，取不到数据点） */
const chartOption = computed(() => buildChartOption(chartDef.value, []));

/** 查询：接口未就绪，如实说明 */
function handleSearch(): void {
  message.warning('业务增长统计聚合接口尚未就绪（后端包 BP-10），本页暂取不到数据');
}

/** 重置 */
function handleReset(): void {
  metric.value = 'newCustomer';
  rateType.value = 'yoy';
  years.value = defaultYears();
}
</script>

<template>
  <CrmPageShell title="业务增长统计" description="按年看各类业务指标的同比增长与环比增长">
    <CrmAnalysisFilterBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <NSelect
        :value="metric"
        :options="metricOptions"
        class="crm-biz-growth__control"
        @update:value="(v: string) => (metric = v)"
      />
      <NSelect
        :value="rateType"
        :options="rateOptions"
        class="crm-biz-growth__control"
        @update:value="(v: string) => (rateType = v)"
      />
      <NSelect :value="null" clearable disabled placeholder="选择部门" class="crm-biz-growth__control" />
      <NSelect
        :value="years"
        :options="yearOptions"
        multiple
        clearable
        placeholder="年份"
        class="crm-biz-growth__years"
        @update:value="(v: number[]) => (years = v)"
      />
    </CrmAnalysisFilterBar>

    <NAlert type="warning" :bordered="false" class="crm-biz-growth__notice">
      增长率聚合接口后端尚未提供（后端包 BP-10），本页先按原型把筛选行与图表区结构做出来， 数据位置留空待接口补齐。
    </NAlert>

    <NCard :bordered="false" size="small" class="crm-biz-growth__chart">
      <template #header>
        <span class="crm-biz-growth__chart-title">
          {{ metricOptions.find(i => i.value === metric)?.label }} · {{ rateLabel }}
        </span>
      </template>
      <CrmStatChart :option="chartOption" height="520px" empty="业务增长统计接口未就绪，暂无数据" />
    </NCard>

    <NAlert type="info" :bordered="false" class="crm-biz-growth__rule">
      同比增长率：当前周期与去年同时期的对比增长率，如 2019 年 3 月成交总额 150 元，2018 年 3 月成交总额为 100 元， 则
      2019 年 3 月同比增长率为：(150-100)/100*100% = 50%。
    </NAlert>
    <NAlert type="info" :bordered="false" class="crm-biz-growth__rule">
      环比增长率：当前周期与上一个周期的对比增长率，如 2019 年 3 月成交总额 150 元，2019 年 2 月成交总额为 100 元， 则
      2019 年 3 月环比增长率为：(150-100)/100*100% = 50%。
    </NAlert>
  </CrmPageShell>
</template>

<style scoped>
.crm-biz-growth__control {
  width: 170px;
}

.crm-biz-growth__years {
  width: 260px;
}

.crm-biz-growth__notice {
  margin-bottom: 12px;
}

.crm-biz-growth__chart {
  min-height: 520px;
  margin-bottom: 12px;
}

.crm-biz-growth__chart-title {
  font-size: 15px;
  font-weight: 600;
}

.crm-biz-growth__rule {
  margin-bottom: 8px;
  font-size: 12px;
}
</style>
