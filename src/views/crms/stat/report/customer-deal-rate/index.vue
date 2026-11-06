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
 * 20261031-chenweihua（BP-13）：接上真实聚合端点 GET /crm/stat/deal-rate，
 * 页面从「静态示例数据」切换成真实统计结果。
 *
 * <p><b>三个比率的口径</b>（后端算，页面只画）：
 * <ul>
 *   <li>首次成交率 = 当月首次成交客户数 ÷ 当月新增客户数；</li>
 *   <li>续约率 = 当月续约客户数 ÷ 截至上月有过成交的客户数；</li>
 *   <li>流失率 = 当月流失客户数 ÷ 截至当月累计客户数。</li>
 * </ul>
 * 分母为 0 时后端返回 null —— 「没有分母」和「比率真的是 0」是两回事，
 * 页面把 null 画成 0 会把两者混为一谈，所以这里保留 null，图表上按 0 画但表头说明。
 */
import { computed, onMounted, ref } from 'vue';
import { fetchCrmDealRate } from '@/service/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/crms/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import { statYearOptions } from '@/views/crms/stat/report/analysisFilters';
import { buildChartOption, monthCategory, toChartPoints } from '@/views/crms/stat/report/chartOptions';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmDealRateVO } from '@/types/api/crms';
import type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

defineOptions({ name: 'CrmStatReportCustomerDealRate' });

/** 年份 */
const year = ref<number | null>(null);
/** 部门 */
const deptId = ref<string | null>(null);
/** 人员 */
const ownerId = ref<string | null>(null);
/** 加载中 */
const loading = ref(false);
/** 真实统计结果 */
const rows = ref<CrmDealRateVO[]>([]);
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
    rows.value = await fetchCrmDealRate({
      year: year.value,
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
      // 20261031-chenweihua：失败已冒泡，人员 / 部门下拉暂时为空。
    });
});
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
      <NSelect
        :value="deptId"
        :options="deptOptions"
        filterable
        clearable
        placeholder="选择部门"
        class="crm-deal-rate__control"
        @update:value="(v: string | null) => (deptId = v)"
      />
      <NSelect
        :value="ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="选择人员"
        class="crm-deal-rate__control"
        @update:value="(v: string | null) => (ownerId = v)"
      />
    </CrmAnalysisFilterBar>

    <NCard :bordered="false" size="small" class="crm-deal-rate__chart">
      <template #header>
        <span class="crm-deal-rate__chart-title">成交率分布</span>
      </template>
      <CrmStatChart :option="chartOption" height="520px" :empty="chartEmpty" />
    </NCard>

    <NAlert type="info" :bordered="false" class="crm-deal-rate__notice">
      口径：首次成交率 = 当月首次成交客户数 ÷ 当月新增客户数；续约率 = 当月续约客户数 ÷ 截至上月有过成交的客户数；流失率
      = 当月流失客户数 ÷ 截至当月累计客户数。分母为 0 时该月不参与计算。
    </NAlert>
  </CrmPageShell>
</template>

<style scoped>
.crm-deal-rate__control {
  width: 170px;
}

.crm-deal-rate__notice {
  margin-top: 12px;
  font-size: 12px;
}

.crm-deal-rate__chart {
  min-height: 520px;
}

.crm-deal-rate__chart-title {
  font-size: 15px;
  font-weight: 600;
}
</style>
