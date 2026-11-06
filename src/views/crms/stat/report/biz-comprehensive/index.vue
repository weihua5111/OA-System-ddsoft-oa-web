<script setup lang="ts">
/**
 * 业务综合统计
 *
 * 20261027-chenweihua：原型《业务综合统计》的筛选行是「指标 / 按月统计 / 选择部门 / 选择人员 /
 * 查询 / 重置」，指标下拉的九个选项与 Axure 注释完全一致：
 * 跟进次数 / 跟进客户数 / 成交订单 / 成交金额 / 成交产品总数 / 销售成本 / 销售利润 / 退款总额 / 回款总额。
 * 内容区是一张 1260×740 的柱状图（Axhub Charts 图片，坐标轴与分组口径在导出 HTML 里读不出来）。
 *
 * 20261028-chenweihua：图表区改成真正的 ECharts 柱状图（坐标轴 / 图例都画出来），
 * 中间盖一层空态提示 —— 之前只有一块 NEmpty，坐标轴与图例的位置全丢了，
 * 接口落地后还要重新做一遍版式。
 *
 * 20261031-chenweihua（BP-13）：接上真实聚合端点 GET /crm/stat/biz-comprehensive，
 * 页面从「静态示例数据」切换成真实统计结果，「按月统计」粒度落到日期区间下发。
 *
 * <p><b>粒度与日期区间</b>：后端只认日期区间，没有「粒度」入参 ——
 * 所以粒度在前端落地成「按粒度算出默认区间再下发」，不是发一个后端不认的参数。
 */
import { computed, onMounted, ref } from 'vue';
import { fetchCrmBizComprehensive } from '@/service/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/crms/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import {
  CRM_STAT_DEFAULT_GRANULARITY,
  CRM_STAT_GRANULARITY_OPTIONS,
  defaultStatRange
} from '@/views/crms/stat/report/analysisFilters';
import { buildChartOption, monthCategory, toChartPoints } from '@/views/crms/stat/report/chartOptions';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmBizComprehensiveVO } from '@/types/api/crms';
import type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

/** 指标下拉选项（Axure 注释原文；value 与后端指标 code 一一对应） */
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

/** 指标 */
const metric = ref<string>('followup');
/** 统计粒度 */
const granularity = ref<string>(CRM_STAT_DEFAULT_GRANULARITY);
/** 部门 */
const deptId = ref<string | null>(null);
/** 人员 */
const ownerId = ref<string | null>(null);
/** 加载中 */
const loading = ref(false);
/** 真实统计结果 */
const rows = ref<CrmBizComprehensiveVO[]>([]);
/** 人员选项（自己与可视下属） */
const userOptions = ref<CrmPickerOption[]>([]);

/** 指标选项 */
const metricOptions = computed(() => METRIC_OPTIONS);

/** 当前指标的名称（图表标题与图例都用它） */
const metricLabel = computed(() => METRIC_OPTIONS.find(item => item.value === metric.value)?.label ?? '');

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
 * 20261028-chenweihua：原型是单系列柱状图（横轴 1~12 月，纵轴计数），
 * 系列名跟着指标走 —— 换指标时图例跟着换。
 */
const chartDef = computed<CrmReportChartDef>(() => ({
  type: 'bar',
  categoryKey: 'period',
  series: [{ key: 'value', label: metricLabel.value }]
}));

/** 图表配置 */
const chartOption = computed(() =>
  buildChartOption(
    chartDef.value,
    toChartPoints(rows.value, chartDef.value).map(point => ({
      category: monthCategory(point.category),
      values: point.values
    }))
  )
);

/** 空态遮罩：有数据行就必须撤掉 —— 遮罩是无条件渲染的，写死文案会让真数据显示成「暂无数据」 */
const chartEmpty = computed(() => (rows.value.length ? '' : '暂无数据'));

/** 时间戳 → yyyy-MM-dd */
function toDateText(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  const [start, end] = defaultStatRange(granularity.value);
  try {
    rows.value = await fetchCrmBizComprehensive({
      metric: metric.value,
      dateStart: toDateText(start),
      dateEnd: toDateText(end),
      deptId: deptId.value,
      ownerId: ownerId.value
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
  metric.value = 'followup';
  granularity.value = CRM_STAT_DEFAULT_GRANULARITY;
  deptId.value = null;
  ownerId.value = null;
  loadData().catch(() => undefined);
}

onMounted(() => {
  loadData().catch(() => undefined);
  fetchCrmUserOptions()
    .then(options => {
      userOptions.value = options;
    })
    .catch(() => {
      // 20261031-chenweihua：失败已冒泡，人员 / 部门下拉暂时为空。
    });
});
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
      <NSelect
        :value="deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-biz-comprehensive__control"
        @update:value="(v: string | null) => (deptId = v)"
      />
      <NSelect
        :value="ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择人员"
        class="crm-biz-comprehensive__control"
        @update:value="(v: string | null) => (ownerId = v)"
      />
    </CrmAnalysisFilterBar>

    <NCard :bordered="false" size="small" class="crm-biz-comprehensive__chart">
      <template #header>
        <span class="crm-biz-comprehensive__chart-title">{{ metricLabel }}趋势</span>
      </template>
      <CrmStatChart :option="chartOption" height="520px" :empty="chartEmpty" />
    </NCard>
  </CrmPageShell>
</template>

<style scoped>
.crm-biz-comprehensive__control {
  width: 170px;
}

.crm-biz-comprehensive__chart {
  min-height: 520px;
}

.crm-biz-comprehensive__chart-title {
  font-size: 15px;
  font-weight: 600;
}
</style>
