<script setup lang="ts">
/**
 * 销售漏斗分析
 *
 * 20261027-chenweihua：原型《销售漏斗分析》版面是「筛选行 → 汇总条 + 导出 → 漏斗表」，
 * 没有画漏斗图 —— 漏斗本身就是那张表（销售阶段 / 商机数量 / 转化率 / 预计销售金额 / 概率金额）。
 * 这里按原型照做，不额外加一张图。
 *
 * 20261027-chenweihua：口径全部来自后端 `/crm/stat/funnel` ——
 * 转化率 = 本阶段数量 ÷ 上一阶段数量、首阶段 100%，「流失商机」是「产品报价」的旁支，
 * 这些都在后端算好了，前端只做展示，不自己再算一遍（两处口径对不上最难排查）。
 *
 * 20261027-chenweihua：「总计」行是前端汇总的，后端只给阶段行；
 * 汇总行的转化率按原型显示「-」（各阶段转化率之间不可加，合计没有意义）。
 *
 * 20261027-chenweihua：「选择部门 / 选择人员」后端统计端点没有这两个入参，保留但禁用。
 */
import { computed, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmFunnel } from '@/service/api/cmrs';
import type { CrmFunnelVO } from '@/types/api/cmrs';
import { formatCrmMoney, formatCrmNumber, formatCrmPercent } from '@/views/cmrs/utils/format';
import { formatCrmDateOnly } from '@/views/cmrs/utils/date-range';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/cmrs/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/cmrs/stat/components/CrmStatChart.vue';
import {
  CRM_STAT_DEFAULT_GRANULARITY,
  CRM_STAT_GRANULARITY_OPTIONS,
  defaultStatRange
} from '@/views/cmrs/stat/report/analysisFilters';
import { buildChartOption, toChartPoints } from '@/views/cmrs/stat/report/chartOptions';
import type { CrmReportChartDef } from '@/views/cmrs/stat/report/chartOptions';

/** 表格行（阶段行 + 末尾的总计行） */
interface FunnelRow {
  key: string;
  label: string;
  count: number;
  /** 转化率（百分数）；总计行为 null */
  conversionRate: number | null;
  amount: number;
  probabilityAmount: number;
  isTotal: boolean;
}

defineOptions({ name: 'CrmStatReportSalesFunnelAnalysis' });

const message = useMessage();

/** 统计粒度 */
const granularity = ref<string>(CRM_STAT_DEFAULT_GRANULARITY);
/** 日期区间 */
const dateRange = ref<[number, number] | null>(defaultStatRange(CRM_STAT_DEFAULT_GRANULARITY));
/** 加载中 */
const loading = ref(false);
/** 后端返回的阶段行 */
const stages = ref<CrmFunnelVO[]>([]);

/** 表格数据：阶段行 + 总计行 */
const rows = computed<FunnelRow[]>(() => {
  const list = stages.value.map(item => ({
    key: item.stage,
    label: item.label,
    count: item.count,
    conversionRate: item.conversionRate,
    amount: item.amount,
    probabilityAmount: item.probabilityAmount,
    isTotal: false
  }));
  const total = list.reduce(
    (acc, item) => ({
      count: acc.count + item.count,
      amount: acc.amount + item.amount,
      probabilityAmount: acc.probabilityAmount + item.probabilityAmount
    }),
    { count: 0, amount: 0, probabilityAmount: 0 }
  );
  return [
    ...list,
    {
      key: 'total',
      label: '总计',
      count: total.count,
      conversionRate: null,
      amount: total.amount,
      probabilityAmount: total.probabilityAmount,
      isTotal: true
    }
  ];
});

/** 汇总条：商机数量 / 预计销售金额 / 概率金额 */
const summary = computed(() => {
  const total = rows.value.find(item => item.isTotal);
  return {
    count: total?.count ?? 0,
    amount: total?.amount ?? 0,
    probabilityAmount: total?.probabilityAmount ?? 0
  };
});

/** 表格列 */
const columns: DataTableColumns<FunnelRow> = [
  { title: '销售阶段', key: 'label', width: 160 },
  {
    title: '商机数量',
    key: 'count',
    width: 120,
    align: 'right',
    render: row => formatCrmNumber(row.count)
  },
  {
    title: '转化率',
    key: 'conversionRate',
    width: 120,
    align: 'right',
    render: row => (row.conversionRate === null ? '-' : formatCrmPercent(row.conversionRate))
  },
  {
    title: '预计销售金额',
    key: 'amount',
    width: 160,
    align: 'right',
    render: row => formatCrmMoney(row.amount)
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
 * 漏斗图声明。
 *
 * 20261028-chenweihua：原型表格上方是一张漏斗图（格子里是占比，右侧是阶段名与数量），
 * 之前只有下面那张表 —— 补上。
 */
const chartDef: CrmReportChartDef = {
  type: 'funnel',
  categoryKey: 'label',
  series: [{ key: 'count', label: '商机数量' }]
};

/** 漏斗图配置（数据与下面的表同源：/crm/stat/funnel） */
const chartOption = computed(() => buildChartOption(chartDef, toChartPoints(stages.value, chartDef)));

/** 实际下发的日期区间 */
function effectiveRange(): [number, number] {
  return dateRange.value ?? defaultStatRange(granularity.value);
}

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  const range = effectiveRange();
  try {
    stages.value = await fetchCrmFunnel({
      dateStart: formatCrmDateOnly(range[0]),
      dateEnd: formatCrmDateOnly(range[1])
    });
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
  granularity.value = CRM_STAT_DEFAULT_GRANULARITY;
  dateRange.value = defaultStatRange(CRM_STAT_DEFAULT_GRANULARITY);
  loadData().catch(() => undefined);
}

/**
 * 导出。
 * 20261027-chenweihua：统计报表的导出模块后端还没提供（BP-09），
 * 点下去如实说明，不发一个必然 404 的请求。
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
  <CrmPageShell title="销售漏斗分析" description="按销售阶段看商机数量、转化率与金额">
    <CrmAnalysisFilterBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <NSelect
        :value="granularity"
        :options="CRM_STAT_GRANULARITY_OPTIONS"
        class="crm-funnel__control"
        @update:value="(v: string) => (granularity = v)"
      />
      <NDatePicker
        type="daterange"
        clearable
        :value="dateRange"
        class="crm-funnel__range"
        @update:value="(v: [number, number] | null) => (dateRange = v)"
      />
      <NTooltip>
        <template #trigger>
          <NSelect :value="null" clearable disabled placeholder="选择部门" class="crm-funnel__control" />
        </template>
        统计端点只接受日期区间，暂不支持按部门过滤
      </NTooltip>
      <NTooltip>
        <template #trigger>
          <NSelect :value="null" clearable disabled placeholder="选择人员" class="crm-funnel__control" />
        </template>
        统计端点只接受日期区间，暂不支持按人员过滤
      </NTooltip>
    </CrmAnalysisFilterBar>

    <NCard :bordered="false" size="small" class="crm-funnel__chart">
      <CrmStatChart :option="chartOption" height="400px" :empty="stages.length ? '' : '暂无数据'" />
    </NCard>

    <div class="crm-funnel__summary">
      <span class="crm-funnel__summary-text">
        商机数量: {{ formatCrmNumber(summary.count) }}， 预计销售金额：{{ formatCrmMoney(summary.amount) }}，
        概率金额：{{ formatCrmMoney(summary.probabilityAmount) }}
      </span>
      <NDropdown :options="exportOptions" @select="(key: string) => handleExport(key)">
        <NButton>导出 ▾</NButton>
      </NDropdown>
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :pagination="false"
      :row-key="(row: FunnelRow) => row.key"
      :row-class-name="(row: FunnelRow) => (row.isTotal ? 'crm-funnel__total-row' : '')"
    >
      <template #empty>
        <NEmpty description="暂无数据" size="small" />
      </template>
    </NDataTable>

    <NAlert type="info" :bordered="false" class="crm-funnel__tip">
      概率金额 = 预计签单金额 × 成交机率；转化率 = 本阶段商机数量 ÷ 上一阶段商机数量（首阶段为 100%）。
    </NAlert>
  </CrmPageShell>
</template>

<style scoped>
.crm-funnel__control {
  width: 170px;
}

.crm-funnel__range {
  width: 260px;
}

.crm-funnel__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border-radius: 4px;
  background: rgb(var(--n-color-hover));
}

.crm-funnel__chart {
  margin-bottom: 12px;
}

.crm-funnel__summary-text {
  font-size: 13px;
}

.crm-funnel__tip {
  margin-top: 12px;
  font-size: 12px;
}

:deep(.crm-funnel__total-row) {
  font-weight: 600;
}
</style>
