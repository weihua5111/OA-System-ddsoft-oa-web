// 制造效能页 option 集中计算：页面只编排数据与操作，图表按主题变量在这里生成。
// 依赖：chart-theme、f1-types。被依赖：mfg.vue。
/* eslint-disable prettier/prettier */
import { type ComputedRef, computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { CHART_GRID, baseTooltip, categoryAxis, seriesColors, useChartColors, valueAxis } from './components/chart-theme';
import type { PmPlan } from './demo/f1-types';

export interface RelTrendPoint { label: string; mtbf: number | null; mttr: number }
export interface ParetoPoint { name: string; value: number; cum: number }
export interface ReliabilityPoint { assetId: string; assetName: string; mtbf: number; mttr: number; availability: number }
export interface BudgetSlice { name: string; value: number }
export interface LossSummary { plan: number; downtime: number; speed: number; quality: number; good: number }
export interface MfgChartSources {
  relTrend: ComputedRef<RelTrendPoint[]>;
  paretoRows: ComputedRef<ParetoPoint[]>;
  reliabilityRows: ComputedRef<ReliabilityPoint[]>;
  budgetDist: ComputedRef<BudgetSlice[]>;
  pmRows: ComputedRef<PmPlan[]>;
  lossSummary: ComputedRef<LossSummary>;
}
export function useMfgCharts(s: MfgChartSources) {
  const colors = useChartColors();
  const legend = (c: { text2: string }) => ({ bottom: 0, itemWidth: 8, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } });
  function line(o: { name: string; data: (number | null)[]; color: string; axis?: number; width?: number }) {
    return { name: o.name, type: 'line' as const, yAxisIndex: o.axis ?? 0, smooth: false, symbol: 'circle' as const, symbolSize: 5, lineStyle: { width: o.width ?? 2, color: o.color }, itemStyle: { color: o.color }, data: o.data };
  }
  // 样本只有数张工单，月度聚合无意义；横轴按工单发生顺序，首点无前序间隔。
  const relOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = s.relTrend.value;
    return {
      grid: { ...CHART_GRID, bottom: 30 }, legend: legend(c), tooltip: { trigger: 'axis', ...baseTooltip(c) },
      xAxis: categoryAxis(c, rows.map(r => r.label)),
      yAxis: [{ ...valueAxis(c, 'MTBF h'), min: 0 }, { ...valueAxis(c, 'MTTR h'), min: 0, splitLine: { show: false } }],
      series: [line({ name: 'MTBF', data: rows.map(r => r.mtbf), color: c.primary, width: 3 }), line({ name: 'MTTR', data: rows.map(r => r.mttr), color: c.warning, axis: 1 })]
    };
  });
  // 契约没有故障次数与损失分类字段，帕累托只画真实可算的停机分钟与累计占比。
  const paretoOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = s.paretoRows.value;
    return {
      grid: CHART_GRID, tooltip: { trigger: 'axis', ...baseTooltip(c) },
      xAxis: categoryAxis(c, rows.map(r => r.name)),
      yAxis: [valueAxis(c, '停机(分)'), { ...valueAxis(c, '累计%'), min: 0, max: 100, splitLine: { show: false } }],
      series: [
        { name: '停机分钟', type: 'bar', barWidth: 22, itemStyle: { color: seriesColors[2], borderRadius: [4, 4, 0, 0] }, data: rows.map(r => r.value) },
        line({ name: '累计占比', data: rows.map(r => Number(r.cum.toFixed(1))), color: c.warning, axis: 1 })
      ]
    };
  });
  const availOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = [...s.reliabilityRows.value].sort((a, b) => b.availability - a.availability);
    return {
      grid: { ...CHART_GRID, right: 40 }, tooltip: { trigger: 'axis', ...baseTooltip(c), valueFormatter: (v: unknown) => `${String(v)}%` },
      xAxis: { ...valueAxis(c, '%'), max: 100 }, yAxis: { ...categoryAxis(c, rows.map(r => r.assetName)), inverse: true },
      series: [{
        type: 'bar', barWidth: 14, itemStyle: { color: seriesColors[4], borderRadius: [0, 4, 4, 0] },
        label: { show: true, position: 'right', color: c.text2, fontSize: 11, formatter: (p: unknown) => `${String((p as { value: number }).value)}%` },
        markLine: { symbol: 'none', label: { formatter: '目标 95%', color: c.text3, fontSize: 11 }, lineStyle: { color: c.warning, type: 'dashed' }, data: [{ xAxis: 95 }] },
        data: rows.map(r => Number((r.availability * 100).toFixed(1)))
      }]
    };
  });
  const budgetDistOption = computed<EChartsOption>(() => {
    const c = colors.value;
    return {
      tooltip: { trigger: 'item', ...baseTooltip(c), formatter: '{b}：{c} 元（{d}%）' }, legend: legend(c),
      series: [{
        type: 'pie', radius: ['46%', '68%'], center: ['50%', '44%'], itemStyle: { borderColor: c.surface, borderWidth: 2 },
        label: { color: c.text2, fontSize: 11, formatter: '{b} {d}%' },
        data: s.budgetDist.value.map((r, i) => ({ name: r.name, value: r.value, itemStyle: { color: seriesColors[i % seriesColors.length] } }))
      }]
    };
  });
  // OEE 损失瀑布：计划工时 → 停机/速度/质量损失 → 有效产出工时，透明占位系列撑起悬浮阶梯。
  const lossOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const l = s.lossSummary.value;
    const rest1 = Math.max(0, l.plan - l.downtime);
    const rest2 = Math.max(0, rest1 - l.speed);
    const rest3 = Math.max(0, rest2 - l.quality);
    const steps = [
      { name: '计划工时', base: 0, val: l.plan, color: c.primary },
      { name: '停机损失', base: rest1, val: l.downtime, color: c.error },
      { name: '速度损失', base: rest2, val: l.speed, color: c.warning },
      { name: '质量损失', base: rest3, val: l.quality, color: seriesColors[3] },
      { name: '有效产出工时', base: 0, val: l.good, color: c.success }
    ];
    return {
      grid: { ...CHART_GRID, bottom: 24 }, tooltip: {
        trigger: 'axis', ...baseTooltip(c),
        formatter: (params: unknown) => {
          const arr = params as { dataIndex: number }[];
          const idx = arr[0]?.dataIndex ?? 0;
          const step = steps[idx];
          return `${step.name}<br/>${step.val.toFixed(1)} 分钟`;
        }
      },
      xAxis: categoryAxis(c, steps.map(r => r.name)),
      yAxis: valueAxis(c, '分钟'),
      series: [
        { name: '占位', type: 'bar', stack: 'loss', barWidth: 26, silent: true, itemStyle: { color: 'transparent' }, tooltip: { show: false }, data: steps.map(r => r.base) },
        { name: '工时', type: 'bar', stack: 'loss', barWidth: 26, itemStyle: { borderRadius: [3, 3, 0, 0] }, label: { show: true, position: 'top', color: c.text2, fontSize: 11, formatter: (p: unknown) => `${Number((p as { value: number }).value).toFixed(0)}` }, data: steps.map(r => ({ value: Number(r.val.toFixed(1)), itemStyle: { color: r.color } })) }
      ]
    };
  });
  // 到期天数图放在定修组件内；此处只保留页面级图表，避免重复渲染。
  return { relOption, paretoOption, availOption, budgetDistOption, lossOption };
}
