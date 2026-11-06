<script setup lang="ts">
/**
 * 财务数据分析
 *
 * 20261028-chenweihua：原型《财务数据分析》不是一张表 —— 它是「年份 / 选择部门 / 选择人员 /
 * 查询 / 重置」加**一张堆叠面积图**（横轴 1~12 月，三个系列：成交金额 / 销售成本 / 销售利润）。
 *
 * 20261106-chenweihua：接上真实聚合端点 GET /crm/stat/finance-analysis，
 * 页面从「静态示例数据」切换成真实统计结果；部门 / 人员筛选同步解禁。
 * 口径与《业务综合统计》的成交金额 / 销售成本 / 销售利润同源（后端恒给 12 行，当月无数据为 0）。
 */
import { computed, onMounted, ref } from 'vue';
import { fetchCrmFinanceAnalysis } from '@/service/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/crms/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import { statYearOptions } from '@/views/crms/stat/report/analysisFilters';
import { buildChartOption, monthCategory, toChartPoints } from '@/views/crms/stat/report/chartOptions';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmFinanceAnalysisVO } from '@/types/api/crms';
import type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

defineOptions({ name: 'CrmStatReportMoneyFinance' });

/** 年份 */
const year = ref<number | null>(null);
/** 部门 */
const deptId = ref<string | null>(null);
/** 人员 */
const ownerId = ref<string | null>(null);
/** 加载中 */
const loading = ref(false);
/** 真实统计结果 */
const rows = ref<CrmFinanceAnalysisVO[]>([]);
/** 人员选项（自己与可视下属） */
const userOptions = ref<CrmPickerOption[]>([]);

/** 年份选项（近 5 年） */
const yearOptions = computed(() => statYearOptions());

/** 部门选项（从人员目录去重生成，不写死） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptId && item.deptName) map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** 图表声明（系列按原型的图例文案写） */
const chartDef: CrmReportChartDef = {
  type: 'area',
  categoryKey: 'period',
  series: [
    { key: 'dealAmount', label: '成交金额' },
    { key: 'costAmount', label: '销售成本' },
    { key: 'profitAmount', label: '销售利润' }
  ]
};

/** 图表配置 */
const chartOption = computed(() =>
  buildChartOption(
    chartDef,
    toChartPoints(rows.value, chartDef).map(point => ({
      category: monthCategory(point.category),
      values: point.values
    }))
  )
);

/** 空态遮罩：有数据行就必须撤掉 —— 遮罩是无条件渲染的，写死文案会让真数据显示成「暂无数据」 */
const chartEmpty = computed(() => (rows.value.length ? '' : '暂无数据'));

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchCrmFinanceAnalysis({
      year: year.value,
      deptId: deptId.value,
      ownerId: ownerId.value
    });
  } catch {
    // 20261106-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组。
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
      // 20261106-chenweihua：失败已冒泡，人员 / 部门下拉暂时为空。
    });
});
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
      <NSelect
        :value="deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-money-finance__control"
        @update:value="(v: string | null) => (deptId = v)"
      />
      <NSelect
        :value="ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择人员"
        class="crm-money-finance__control"
        @update:value="(v: string | null) => (ownerId = v)"
      />
    </CrmAnalysisFilterBar>

    <NCard :bordered="false" size="small" class="crm-money-finance__chart">
      <CrmStatChart :option="chartOption" height="520px" :empty="chartEmpty" />
    </NCard>
  </CrmPageShell>
</template>

<style scoped>
.crm-money-finance__control {
  width: 170px;
}

.crm-money-finance__chart {
  min-height: 520px;
}
</style>
