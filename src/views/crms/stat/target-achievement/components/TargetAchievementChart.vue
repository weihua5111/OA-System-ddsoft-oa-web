<script setup lang="ts">
/**
 * 目标达成统计的分组柱状图
 *
 * 20261028-chenweihua：复用统计域共用的 CrmEChart 容器（统一主题切换与尺寸自适应），
 * 原型是双系列分组柱图：X 轴 12 个月（2019年1月 ~ 2019年12月），图例两个系列。
 *
 * <p>20261028-chenweihua：没有目标记录的月份给 null 而不是 0 ——
 * 画成 0 会被读成「这个月的目标是 0」，null 才是「这个月没有目标」。
 */
import { computed } from 'vue';
import type { ECOption } from '@/hooks/common/echarts';
import CrmEChart from '@/views/crms/stat/components/CrmEChart.vue';
import { hasAnyData } from '../targetAggregation';
import type { TargetAchievementRow } from '../targetAggregation';

interface Props {
  /** 按月聚合后的达成数据 */
  rows: TargetAchievementRow[];
  /** 年份 */
  year: number;
  /** 目标系列名（图例用） */
  targetTitle: string;
  /** 完成系列名（图例用） */
  achievedTitle: string;
  /** 空态文案 */
  emptyText?: string;
}

const props = withDefaults(defineProps<Props>(), { emptyText: '暂无目标数据' });

/** 目标系列 */
const targetSeries = computed(() => props.rows.map(row => (row.hasData ? row.target : null)));

/** 完成系列 */
const achievedSeries = computed(() => props.rows.map(row => (row.hasData ? row.achieved : null)));

/** X 轴文案：2019年1月 ~ 2019年12月 */
const axisLabels = computed(() => props.rows.map(row => `${props.year}年${row.month}月`));

/** 有没有数据（没有就不画图，改画空态） */
const hasData = computed(() => hasAnyData(props.rows));

/** 图表配置 */
const chartOption = computed<ECOption>(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  legend: { bottom: 0, left: 'center', data: [props.targetTitle, props.achievedTitle] },
  grid: { left: 60, right: 24, top: 24, bottom: 56 },
  xAxis: {
    type: 'category',
    data: axisLabels.value,
    axisLabel: { interval: 0, fontSize: 12 }
  },
  yAxis: { type: 'value', min: 0 },
  series: [
    {
      name: props.targetTitle,
      type: 'bar',
      data: targetSeries.value,
      itemStyle: { color: '#2080f0' },
      barMaxWidth: 18
    },
    {
      name: props.achievedTitle,
      type: 'bar',
      data: achievedSeries.value,
      itemStyle: { color: '#52c41a' },
      barMaxWidth: 18
    }
  ]
}));
</script>

<template>
  <NCard :bordered="false" size="small" class="crm-target-chart">
    <CrmEChart v-if="hasData" :option="chartOption" height="380px" />
    <NEmpty v-else :description="props.emptyText" size="small" class="crm-target-chart__empty" />
  </NCard>
</template>

<style scoped>
.crm-target-chart {
  margin-bottom: 12px;
}

.crm-target-chart__empty {
  padding: 48px 0;
}
</style>
