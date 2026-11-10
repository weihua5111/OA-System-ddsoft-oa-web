<script setup lang="ts">
/**
 * OKR · 目标逐周进度曲线（9b 周期统计图 · 目标详情「周期」tab）
 *
 * 20261110-chenweihua：
 * - 数据源 `GET /okr/stat/objectiveTrend`：后端把本目标下每条 KR 的**周卡**按周次喂进
 *   与列表页同一个加权算法（`ObjectiveApplicationService.weightedProgress`），
 *   所以这条线的最后一个点与详情页顶部的「当前进度」必然对得上，不是另算一套；
 * - 🔴 只画后端返回的周次。后端对未来的周直接不返回（`weekStart.isAfter(today)` 就 break），
 *   前端若自己补齐到 `weekCount`，曲线尾部会凭空拖一段没有依据的水平线；
 * - `progress` 为 null 表示「该周之前一条周卡都没有」，用 `connectNulls: false` 断开，
 *   画成 0 就成了「进度倒退到零」，是完全相反的结论；
 * - 打卡条数放右轴：它是「这周有没有人报」，与「报到哪儿了」不同量纲，
 *   同轴会把 0-13 的柱子和 0-100 的百分比挤成一条贴地的线。
 */
import { computed } from 'vue';
import type { ECOption } from '@/hooks/common/echarts';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';
import { OKR_ACCENT, OKR_COLOR } from '@/views/okr/tokens';
import { PLACEHOLDER, formatDate } from '@/views/okr/utils/format';
import type { OkrWeeklyProgressRow } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 后端按周次升序返回的进度点；空数组由父级渲染 EmptyState */
    rows: OkrWeeklyProgressRow[];
    height?: string;
  }>(),
  {
    height: '280px'
  }
);

/** 「第 3 周」而不是裸数字：横轴一屏十几格，不带「周」字容易和进度刻度混读 */
const weekLabels = computed(() => props.rows.map(row => `第${row.cycleWeek}周`));

const option = computed<ECOption>(() => ({
  tooltip: {
    trigger: 'axis',
    formatter: (params: unknown) => {
      const first = Array.isArray(params) ? params[0] : params;
      const index = Number((first as { dataIndex?: number } | undefined)?.dataIndex ?? -1);
      const row = props.rows[index];
      if (!row) return '';
      const progress = row.progress === null ? PLACEHOLDER : `${row.progress}%`;
      return [
        `<div style="font-weight:600">${weekLabels.value[index]} · ${formatDate(row.weekStart)}</div>`,
        `<div style="display:flex;gap:8px"><span style="flex:1">目标进度</span>` +
          `<b style="font-variant-numeric:tabular-nums">${progress}</b></div>`,
        `<div style="display:flex;gap:8px"><span style="flex:1">本周周卡</span>` +
          `<b style="font-variant-numeric:tabular-nums">${row.checkinCount}</b></div>`,
        row.progress === null
          ? `<div style="color:${OKR_COLOR.textTertiary}">该周之前没有任何周卡，进度无从计算（不是 0%）</div>`
          : ''
      ].join('');
    },
    axisPointer: { type: 'line', lineStyle: { color: OKR_COLOR.borderStrong, type: 'dashed' } }
  },
  legend: { top: 0, data: ['目标进度', '周卡数'] },
  grid: { left: 8, right: 8, top: 42, bottom: 8, containLabel: true },
  xAxis: {
    type: 'category',
    data: weekLabels.value,
    axisTick: { alignWithLabel: true },
    axisLabel: { interval: 0, hideOverlap: true, fontSize: 11 }
  },
  yAxis: [
    {
      type: 'value',
      name: '进度',
      min: 0,
      max: 100,
      axisLabel: { formatter: '{value}%', fontSize: 11 },
      nameTextStyle: { fontSize: 11 },
      splitLine: { lineStyle: { type: 'dashed' } }
    },
    {
      type: 'value',
      name: '周卡',
      min: 0,
      minInterval: 1,
      axisLabel: { fontSize: 11 },
      nameTextStyle: { fontSize: 11 },
      splitLine: { show: false }
    }
  ],
  series: [
    {
      name: '周卡数',
      type: 'bar',
      yAxisIndex: 1,
      data: props.rows.map(row => row.checkinCount),
      // 柱子只是背景信息，压透明度让进度线始终是视觉主语
      itemStyle: { color: OKR_COLOR.borderStrong, opacity: 0.55, borderRadius: [3, 3, 0, 0] },
      barMaxWidth: 18
    },
    {
      name: '目标进度',
      type: 'line',
      data: props.rows.map(row => row.progress),
      connectNulls: false,
      symbolSize: 7,
      lineStyle: { width: 2, color: OKR_ACCENT.primary },
      itemStyle: { color: OKR_ACCENT.primary }
    }
  ]
}));
</script>

<template>
  <EChartBox :option="option" :height="height" />
</template>
