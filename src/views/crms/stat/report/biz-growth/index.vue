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
 * 20261028-chenweihua：图表区改成真正的 ECharts 分组柱状图（坐标轴 / 图例都画出来），
 * 中间盖一层空态提示 —— 之前只有一块 NEmpty，版式全丢了。
 *
 * 20261031-chenweihua（BP-13）：接上真实聚合端点 GET /crm/stat/biz-growth，
 * 页面从「静态示例数据」切换成真实统计结果。
 *
 * <p><b>增长率的口径</b>（后端算）：同比 = 与去年同期比，环比 = 与上一周期比；
 * 基数为 0 时后端返回 null ——「去年是 0，算不出增长率」和「增长率是 0」是两回事，
 * 图表上画成 0，但页面下方写明这条。
 */
import { computed, onMounted, ref } from 'vue';
import { fetchCrmBizGrowth } from '@/service/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/crms/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import { statYearOptions } from '@/views/crms/stat/report/analysisFilters';
import { buildChartOption } from '@/views/crms/stat/report/chartOptions';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmBizGrowthVO } from '@/types/api/crms';
import type { CrmChartPoint, CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

/** 指标下拉选项（Axure 注释原文；value 与后端指标 code 一一对应） */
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

/** 指标 */
const metric = ref<string>('newCustomer');
/** 增长率口径 */
const rateType = ref<string>('yoy');
/** 部门 */
const deptId = ref<string | null>(null);
/** 加载中 */
const loading = ref(false);
/** 真实统计结果 */
const rows = ref<CrmBizGrowthVO[]>([]);
/** 人员选项（自己与可视下属） */
const userOptions = ref<CrmPickerOption[]>([]);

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

/** 部门选项（从人员目录去重生成，不写死） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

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

/**
 * 图表数据点。
 *
 * 20261031-chenweihua：后端一行是「年份 + 月份 + 增长率」，
 * 而图表要的是「一个月份一根柱子、每个年份一根系列」——
 * 所以这里按月份横着拼，而不是直接用通用转换函数（那个是「一行一个类目」的形状）。
 */
const chartPoints = computed<CrmChartPoint[]>(() => {
  const points: CrmChartPoint[] = [];
  for (let month = 1; month <= 12; month += 1) {
    const values: Record<string, number> = {};
    years.value.forEach(year => {
      const hit = rows.value.find(item => item.year === year && item.month === month);
      values[`y${year}`] = hit?.value ?? 0;
    });
    points.push({ category: `${month}月`, values });
  }
  return points;
});

/** 图表配置 */
const chartOption = computed(() => buildChartOption(chartDef.value, chartPoints.value));

/** 空态遮罩：有数据行就必须撤掉 —— 遮罩是无条件渲染的，写死文案会让真数据显示成「暂无数据」 */
const chartEmpty = computed(() => (rows.value.length ? '' : '暂无数据'));

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchCrmBizGrowth({
      metric: metric.value,
      rateType: rateType.value,
      years: years.value,
      deptId: deptId.value
    });
  } catch {
    // 20261031-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组。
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
  metric.value = 'newCustomer';
  rateType.value = 'yoy';
  deptId.value = null;
  years.value = defaultYears();
  loadData().catch(() => undefined);
}

onMounted(() => {
  loadData().catch(() => undefined);
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261031-chenweihua：失败已冒泡，部门下拉暂时为空。
    });
});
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
      <NSelect
        :value="deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-biz-growth__control"
        @update:value="(v: string | null) => (deptId = v)"
      />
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

    <NCard :bordered="false" size="small" class="crm-biz-growth__chart">
      <template #header>
        <span class="crm-biz-growth__chart-title">
          {{ metricOptions.find(i => i.value === metric)?.label }} · {{ rateLabel }}
        </span>
      </template>
      <CrmStatChart :option="chartOption" height="520px" :empty="chartEmpty" />
    </NCard>

    <NAlert type="info" :bordered="false" class="crm-biz-growth__rule">
      同比增长率：当前周期与去年同时期的对比增长率，如 2019 年 3 月成交总额 150 元，2018 年 3 月成交总额为 100 元， 则
      2019 年 3 月同比增长率为：(150-100)/100*100% = 50%。
    </NAlert>
    <NAlert type="info" :bordered="false" class="crm-biz-growth__rule">
      环比增长率：当前周期与上一个周期的对比增长率，如 2019 年 3 月成交总额 150 元，2019 年 2 月成交总额为 100 元， 则
      2019 年 3 月环比增长率为：(150-100)/100*100% = 50%。
    </NAlert>
    <NAlert type="info" :bordered="false" class="crm-biz-growth__rule">
      基数（去年同期 / 上一周期）为 0 时该月算不出增长率，图表上按 0 绘制 —— 这一档不参与统计。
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
