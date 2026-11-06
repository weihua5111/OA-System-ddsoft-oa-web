<script setup lang="ts">
/**
 * 客户属性分析
 *
 * 20261027-chenweihua：原型《客户属性分析》是五块纵向堆叠的「饼图 + 分布表」——
 * 客户状态 / 客户星级 / 客户来源 / 所在城市 / 所属行业，每块右上角一个「更多」入口。
 * 区块顺序按原型截图排（截图是地面真相，Axure 的 DOM 顺序把「所在城市」排在最前，
 * 与画面不符）。
 *
 * 20261027-chenweihua：五块的数据都来自同一个端点 `/crm/stat/customer`，只是 dimension 不同，
 * 所以这里一次并发取五个维度，不是五个端点 —— 逐块串行取会让首屏等五趟往返。
 *
 * 20261027-chenweihua：原型第 5 列表头是「成交次数」，后端统计端点只提供「成交金额」。
 * 列位保留、列名按实际口径改成「成交金额」——
 * 挂着一个「成交次数」的表头下面放金额，看的人只会以为后端算错了。
 *
 * 20261027-chenweihua：「选择部门 / 选择人员」后端统计端点没有这两个入参（只有 dimension 与日期区间），
 * 筛选位保留但禁用并写明原因，不做一个点了没反应的控件。
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmCustomerStat } from '@/service/api/crms';
import type { ECOption } from '@/hooks/common/echarts';
import type { CrmCustomerStatVO } from '@/types/api/crms';
import { formatCrmAmount, formatCrmNumber, formatCrmPercent } from '@/views/crms/utils/format';
import { formatCrmDateOnly } from '@/views/crms/utils/date-range';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAnalysisFilterBar from '@/views/crms/stat/components/CrmAnalysisFilterBar.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import {
  CRM_STAT_DEFAULT_GRANULARITY,
  CRM_STAT_GRANULARITY_OPTIONS,
  defaultStatRange
} from '@/views/crms/stat/report/analysisFilters';
import { buildChartOption, toChartPoints } from '@/views/crms/stat/report/chartOptions';
import type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

/** 一个维度区块 */
interface AttributeBlock {
  /** 区块标题（原型文案） */
  title: string;
  /** 后端维度 code */
  dimension: string;
  /** 「更多」跳转的报表路由 */
  moreTo: string;
  /** 是否带成交金额列（原型只有「客户状态」块是四列） */
  withDealAmount: boolean;
  /** 图表类型（原型前三块是饼图，后两块是柱状图） */
  chartType: 'pie' | 'bar';
}

defineOptions({ name: 'CrmStatReportCustomerAttribute' });

/** 五个区块（顺序按原型截图） */
const BLOCKS: AttributeBlock[] = [
  {
    title: '客户状态',
    dimension: 'status',
    moreTo: '/crms/stat/report/dim-status',
    withDealAmount: false,
    chartType: 'pie'
  },
  {
    title: '客户星级',
    dimension: 'level',
    moreTo: '/crms/stat/report/dim-level',
    withDealAmount: true,
    chartType: 'pie'
  },
  {
    title: '客户来源',
    dimension: 'source',
    moreTo: '/crms/stat/report/dim-source',
    withDealAmount: true,
    chartType: 'pie'
  },
  {
    title: '所在城市',
    dimension: 'city',
    moreTo: '/crms/stat/report/dim-city',
    withDealAmount: true,
    chartType: 'bar'
  },
  {
    title: '所属行业',
    dimension: 'industry',
    moreTo: '/crms/stat/report/dim-industry',
    withDealAmount: true,
    chartType: 'bar'
  }
];

const router = useRouter();

/** 统计粒度 */
const granularity = ref<string>(CRM_STAT_DEFAULT_GRANULARITY);
/** 日期区间（毫秒时间戳对） */
const dateRange = ref<[number, number] | null>(defaultStatRange(CRM_STAT_DEFAULT_GRANULARITY));
/** 加载中 */
const loading = ref(false);
/** 各维度的数据：key = dimension */
const rowsByDimension = ref<Record<string, CrmCustomerStatVO[]>>({});

/** 取某个维度的数据 */
function blockRows(dimension: string): CrmCustomerStatVO[] {
  return rowsByDimension.value[dimension] ?? [];
}

/**
 * 某个维度区块的空态文案。
 *
 * 20261106-chenweihua：遮罩在 CrmStatChart 里是「传了文案就无条件显示」，
 * 判空必须留在知道数据的调用方 —— 这里按维度判，某一块没数据只遮那一块。
 */
function blockChartEmpty(dimension: string): string {
  return blockRows(dimension).length ? '' : '暂无数据';
}

/** 区块表格列 */
function blockColumns(withDealAmount: boolean): DataTableColumns<CrmCustomerStatVO> {
  const base: DataTableColumns<CrmCustomerStatVO> = [
    { title: '名称', key: 'groupName', width: 140, ellipsis: { tooltip: true } },
    { title: '新增客户', key: 'newCount', width: 110, align: 'right', render: row => formatCrmNumber(row.newCount) },
    { title: '新增占比', key: 'newRatio', width: 110, align: 'right', render: row => formatCrmPercent(row.newRatio) },
    {
      title: '跟进次数',
      key: 'followupCount',
      width: 110,
      align: 'right',
      render: row => formatCrmNumber(row.followupCount)
    }
  ];
  if (!withDealAmount) return base;
  return [
    ...base,
    {
      title: '成交金额',
      key: 'dealAmount',
      width: 140,
      align: 'right',
      render: row => formatCrmAmount(row.dealAmount)
    }
  ];
}

/**
 * 区块图表声明。
 *
 * 20261028-chenweihua：原型前三块（客户状态 / 客户星级 / 客户来源）是饼图，
 * 后两块（所在城市 / 所属行业）是柱状图 —— 之前五块一律画饼图，
 * 所在城市与所属行业这两块画出来跟原型不一样。
 */
function blockChartDef(block: AttributeBlock): CrmReportChartDef {
  return {
    type: block.chartType,
    categoryKey: 'groupName',
    series: [{ key: 'newCount', label: '新增客户' }]
  };
}

/** 区块图表配置（新增客户占比） */
function blockChartOption(block: AttributeBlock): ECOption {
  const def = blockChartDef(block);
  return buildChartOption(def, toChartPoints(blockRows(block.dimension), def));
}

/** 实际下发的日期区间：没选就用粒度算出来的默认跨度 */
function effectiveRange(): [number, number] | null {
  return dateRange.value ?? defaultStatRange(granularity.value);
}

/** 取数 */
async function loadData(): Promise<void> {
  loading.value = true;
  const range = effectiveRange();
  const params = {
    dateStart: range ? formatCrmDateOnly(range[0]) : null,
    dateEnd: range ? formatCrmDateOnly(range[1]) : null
  };
  try {
    // 20261027-chenweihua：五个维度并发取；用 allSettled 而不是 all ——
    // 某一个维度失败不该让另外四个已经取到的维度一起变成空表。
    const settled = await Promise.allSettled(
      BLOCKS.map(block => fetchCrmCustomerStat({ dimension: block.dimension, ...params }))
    );
    const next: Record<string, CrmCustomerStatVO[]> = {};
    settled.forEach((item, index) => {
      const dimension = BLOCKS[index].dimension;
      next[dimension] = item.status === 'fulfilled' ? item.value : [];
    });
    rowsByDimension.value = next;
  } finally {
    loading.value = false;
  }
}

/** 查询 */
function handleSearch(): void {
  loadData().catch(() => undefined);
}

/** 重置：粒度回到默认、日期区间清空（下次查询按粒度算默认跨度） */
function handleReset(): void {
  granularity.value = CRM_STAT_DEFAULT_GRANULARITY;
  dateRange.value = defaultStatRange(CRM_STAT_DEFAULT_GRANULARITY);
  loadData().catch(() => undefined);
}

/** 跳到对应维度的明细报表 */
function handleMore(path: string): void {
  router.push(path);
}

/** 区块说明（原型没有，这里把口径差异说清楚） */
const BLOCK_HINT = '第 5 列原型为「成交次数」，后端统计端点提供的是成交金额，列名按实际口径标注';

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="客户属性分析" description="按客户状态 / 星级 / 来源 / 城市 / 行业看新增、占比与跟进">
    <template #extra>
      <NText depth="3" class="crm-attribute__hint">{{ BLOCK_HINT }}</NText>
    </template>

    <CrmAnalysisFilterBar :loading="loading" @search="handleSearch" @reset="handleReset">
      <NSelect
        :value="granularity"
        :options="CRM_STAT_GRANULARITY_OPTIONS"
        class="crm-attribute__control"
        @update:value="(v: string) => (granularity = v)"
      />
      <NDatePicker
        type="daterange"
        clearable
        :value="dateRange"
        class="crm-attribute__range"
        @update:value="(v: [number, number] | null) => (dateRange = v)"
      />
      <NTooltip>
        <template #trigger>
          <NSelect :value="null" clearable disabled placeholder="选择部门" class="crm-attribute__control" />
        </template>
        统计端点只接受维度与日期区间，暂不支持按部门过滤
      </NTooltip>
      <NTooltip>
        <template #trigger>
          <NSelect :value="null" clearable disabled placeholder="选择人员" class="crm-attribute__control" />
        </template>
        统计端点只接受维度与日期区间，暂不支持按人员过滤
      </NTooltip>
    </CrmAnalysisFilterBar>

    <NCard v-for="block in BLOCKS" :key="block.dimension" :bordered="false" size="small" class="crm-attribute__block">
      <template #header>
        <div class="crm-attribute__block-header">
          <span class="crm-attribute__block-title">{{ block.title }}</span>
          <NButton text type="primary" @click="handleMore(block.moreTo)">更多 ▸</NButton>
        </div>
      </template>

      <div class="crm-attribute__block-body">
        <div class="crm-attribute__chart">
          <CrmStatChart :option="blockChartOption(block)" height="320px" :empty="blockChartEmpty(block.dimension)" />
        </div>
        <div class="crm-attribute__table">
          <NDataTable
            size="small"
            :bordered="false"
            :columns="blockColumns(block.withDealAmount)"
            :data="blockRows(block.dimension)"
            :loading="loading"
            :pagination="false"
            :row-key="(row: CrmCustomerStatVO) => `${block.dimension}-${row.groupName}`"
          >
            <template #empty>
              <NEmpty description="暂无数据" size="small" />
            </template>
          </NDataTable>
        </div>
      </div>
    </NCard>
  </CrmPageShell>
</template>

<style scoped>
.crm-attribute__hint {
  font-size: 12px;
}

.crm-attribute__control {
  width: 170px;
}

.crm-attribute__range {
  width: 260px;
}

.crm-attribute__block {
  margin-bottom: 12px;
}

.crm-attribute__block-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.crm-attribute__block-title {
  font-size: 15px;
  font-weight: 600;
}

.crm-attribute__block-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}

.crm-attribute__chart {
  min-height: 320px;
}

.crm-attribute__table {
  min-height: 320px;
}
</style>
