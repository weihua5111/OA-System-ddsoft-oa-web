<script setup lang="ts">
/**
 * OKR · 跨周期趋势图（9b 周期统计图）
 *
 * 20261110-chenweihua：
 * - 数据源是 `GET /okr/stat/trend`，后端逐周期复用 summary + radar，所以这里的每个点
 *   与该周期的单周期视角**必然是同一个数**，组件不再做任何二次推算；
 * - 左轴放两个比率（达成率 / 打卡率，后端 0-1 → ×100 显示成百分比），
 *   右轴放两个计数（目标数 / KR 数）。🔴 计数与比率不同轴：把它们塞进 0-100 的百分比轴，
 *   「本季 60 条 KR」会被读成「达成率 60%」；
 * - `avgScore` 与 `openBlockerCount` 不进折线：前者是 0-1 引擎分、后者是无量纲计数，
 *   和百分比轴都不同单位，画在一起只是把轴解释清楚搞混。它们放在 tooltip 里，
 *   鼠标移上去照样能看到，且不占图例；
 * - 🔴 null 与 0 分开：后端对「这个周期没有 KR 样本」返回 null，这里用 `connectNulls: false`
 *   让线在该点断开。若按 0 画，换季的空周期会在曲线上砸出一个「达成率归零」的假深谷，
 *   而真实含义是「无从计算」；
 * - 沿用仓内通用 ECharts 壳（`useEcharts` 已注册 Line/Bar + 主题切换 + resize），
 *   不为此再造一个 canvas 生命周期。列表行内的迷你图才走纯 CSS（几十个 canvas 实例会拖慢首屏）。
 */
import { computed } from 'vue';
import type { ECOption } from '@/hooks/common/echarts';
import EChartBox from '@/views/collab-task/components/EChartBox.vue';
import { OKR_ACCENT, OKR_COLOR, OKR_SEMANTIC } from '@/views/okr/tokens';
import { PLACEHOLDER, formatDate, formatPercent, formatScore } from '@/views/okr/utils/format';
import { CYCLE_STATUS_LABEL } from '@/types/api/okr';
import type { OkrCycleTrendRow } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 后端按周期开始日期升序返回的趋势点，空数组由父级渲染 EmptyState */
    rows: OkrCycleTrendRow[];
    /** 图表高度，透传给 EChartBox */
    height?: string;
  }>(),
  { height: '300px' }
);

/** 系列名同时用作图例文案，tooltip 也按这几个名字对位取值 */
const NAME_ACHIEVEMENT = '达成率';
const NAME_CHECKIN = '打卡率';
const NAME_OBJECTIVES = '目标数';
const NAME_KEY_RESULTS = 'KR 数';

/** 0-1 比率 → 百分比轴的数值；🔴 null 原样传下去，交给 connectNulls 断线，不能 `?? 0` */
function toAxisPercent(ratio: number | null): number | null {
  return ratio === null ? null : ratio * 100;
}

/** tooltip 的一行：色块 + 标签 + 右对齐数值 */
function tipRow(color: string, label: string, value: string): string {
  return `<div style="display:flex;gap:8px;align-items:center">
    <span style="width:8px;height:8px;border-radius:2px;background:${color}"></span>
    <span style="flex:1">${label}</span>
    <b style="font-variant-numeric:tabular-nums">${value}</b>
  </div>`;
}

/**
 * tooltip 完全自绘：axis trigger 只能告诉我们是第几个点，取 `rows[dataIndex]` 的原始行渲染，
 * 才能把「平均得分（引擎分 0-1）」「未了结阻塞」这两个不进折线的口径也带上，
 * 并顺手补上周期起止日与状态——归档周期的点和进行中的周期点，读法本来就该不一样。
 */
function formatTip(row: OkrCycleTrendRow): string {
  const header = `<div style="font-weight:600;margin-bottom:4px">${row.cycleName}</div>`;
  const sub = `<div style="color:${OKR_COLOR.textTertiary};margin-bottom:6px">
    ${formatDate(row.startDate)} ~ ${formatDate(row.endDate)} · ${CYCLE_STATUS_LABEL[row.status] ?? row.status}
  </div>`;
  return [
    header,
    sub,
    tipRow(
      OKR_ACCENT.primary,
      NAME_ACHIEVEMENT,
      row.achievementRate === null ? PLACEHOLDER : formatPercent(row.achievementRate, 1)
    ),
    tipRow(
      OKR_SEMANTIC.success,
      NAME_CHECKIN,
      row.checkinRate === null ? PLACEHOLDER : formatPercent(row.checkinRate, 1)
    ),
    tipRow(OKR_COLOR.borderStrong, NAME_OBJECTIVES, String(row.objectiveCount)),
    tipRow(OKR_ACCENT.chart3, NAME_KEY_RESULTS, String(row.krCount)),
    `<div style="color:${OKR_COLOR.textTertiary};margin-top:4px">平均得分 ${formatScore(row.avgScore)}（引擎分 0-1）· 未了结阻塞 ${row.openBlockerCount}</div>`
  ].join('');
}

const option = computed<ECOption>(() => ({
  tooltip: {
    trigger: 'axis',
    // 自绘内容，禁用默认的值列表拼接；axisPointer 用竖直虚线，方便对齐类目
    formatter: (params: unknown) => {
      const first = Array.isArray(params) ? params[0] : params;
      const index = Number((first as { dataIndex?: number } | undefined)?.dataIndex ?? -1);
      const row = props.rows[index];
      return row ? formatTip(row) : '';
    },
    axisPointer: {
      type: 'line',
      lineStyle: { color: OKR_COLOR.borderStrong, type: 'dashed' }
    }
  },
  legend: {
    top: 0,
    data: [NAME_ACHIEVEMENT, NAME_CHECKIN, NAME_OBJECTIVES, NAME_KEY_RESULTS]
  },
  grid: { left: 8, right: 8, top: 42, bottom: 8, containLabel: true },
  xAxis: {
    type: 'category',
    data: props.rows.map(row => row.cycleName),
    axisTick: { alignWithLabel: true },
    // 周期名可能较长（如「2026 年第三季度」），重叠时自动隐藏而不是挤压换行
    axisLabel: { interval: 0, hideOverlap: true, fontSize: 11 }
  },
  yAxis: [
    {
      type: 'value',
      name: '比率',
      min: 0,
      max: 100,
      axisLabel: { formatter: '{value}%', fontSize: 11 },
      nameTextStyle: { fontSize: 11 },
      splitLine: { lineStyle: { type: 'dashed' } }
    },
    {
      type: 'value',
      name: '数量',
      min: 0,
      // 计数轴不允许出现 0.5 条 KR 这种刻度
      minInterval: 1,
      axisLabel: { fontSize: 11 },
      nameTextStyle: { fontSize: 11 },
      splitLine: { show: false }
    }
  ],
  series: [
    {
      name: NAME_OBJECTIVES,
      type: 'bar',
      yAxisIndex: 1,
      data: props.rows.map(row => row.objectiveCount),
      // 柱子只作体量背景色，压到 35% 透明度，避免和折线抢视觉重心
      itemStyle: {
        color: OKR_COLOR.borderStrong,
        opacity: 0.5,
        borderRadius: [3, 3, 0, 0]
      },
      barMaxWidth: 26
    },
    {
      name: NAME_KEY_RESULTS,
      type: 'bar',
      yAxisIndex: 1,
      data: props.rows.map(row => row.krCount),
      itemStyle: {
        color: OKR_ACCENT.chart3,
        opacity: 0.35,
        borderRadius: [3, 3, 0, 0]
      },
      barMaxWidth: 26
    },
    {
      name: NAME_ACHIEVEMENT,
      type: 'line',
      data: props.rows.map(row => toAxisPercent(row.achievementRate)),
      connectNulls: false,
      symbolSize: 7,
      lineStyle: { width: 2, color: OKR_ACCENT.primary },
      itemStyle: { color: OKR_ACCENT.primary }
    },
    {
      name: NAME_CHECKIN,
      type: 'line',
      data: props.rows.map(row => toAxisPercent(row.checkinRate)),
      connectNulls: false,
      symbolSize: 7,
      lineStyle: { width: 2, type: 'dashed', color: OKR_SEMANTIC.success },
      itemStyle: { color: OKR_SEMANTIC.success }
    }
  ]
}));
</script>

<template>
  <EChartBox :option="option" :height="height" />
</template>
