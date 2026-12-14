import type { EChartsOption } from './echarts';

export const CHART_AXIS_COLOR = '#94a3b8';
export const CHART_SPLIT_COLOR = '#e2e8f0';

/** 部门/分类配色（柱状与折线共用） */
export const DEPT_PALETTE = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#f43f5e'];

/** 金额转「万元/亿元」可读文案（图表 tooltip 用） */
export function formatWan(v: number): string {
  const n = Number(v ?? 0);
  if (Math.abs(n) >= 1e8) return `${(n / 1e8).toFixed(2)} 亿元`;
  return `${(n / 1e4).toFixed(2)} 万元`;
}

/** 通用 tooltip 数值格式化（金额万元展示） */
export function moneyTooltip(unit = '万元'): (params: unknown) => string {
  return params => {
    const p = params as { name?: string; seriesName?: string; value?: number | number[] };
    const v = Array.isArray(p.value) ? p.value[1] : p.value;
    return `${p.name ?? ''}<br/>${p.seriesName ?? ''}：<b>¥${(Number(v ?? 0) / 10000).toFixed(2)} ${unit}</b>`;
  };
}

/** 签约/生效趋势图（双轴：数量 + 金额） */
export function trendOption(opts: {
  months: string[];
  counts: number[];
  amounts: number[];
  title?: string;
}): EChartsOption {
  const { months, counts, amounts, title = '近 12 个月趋势' } = opts;
  return {
    title: { text: title, left: 'center', textStyle: { fontSize: 13, color: '#475569' }, show: false },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' },
      formatter: (params: unknown) => {
        const ps = params as Array<{ axisValue?: string; seriesName?: string; value?: number }>;
        if (!ps?.length) return '';
        const lines = ps.map(p => {
          const unit = p.seriesName?.includes('金额')
            ? `¥${(Number(p.value ?? 0) / 10000).toFixed(2)} 万元`
            : `${p.value ?? 0} 份`;
          return `${p.seriesName}：<b>${unit}</b>`;
        });
        return `${ps[0].axisValue ?? ''}<br/>${lines.join('<br/>')}`;
      }
    },
    legend: {
      data: ['合同数量', '合同金额'],
      bottom: 0,
      left: 'center',
      itemWidth: 14,
      itemHeight: 10,
      textStyle: { fontSize: 12 }
    },
    grid: { left: 16, right: 60, top: 36, bottom: 36, containLabel: true },
    xAxis: {
      type: 'category',
      data: months,
      axisLine: { lineStyle: { color: CHART_SPLIT_COLOR } },
      axisTick: { show: false },
      axisLabel: { color: CHART_AXIS_COLOR, fontSize: 11 }
    },
    yAxis: [
      {
        type: 'value',
        name: '数量/份',
        axisLabel: { color: CHART_AXIS_COLOR, fontSize: 11 },
        splitLine: { lineStyle: { color: CHART_SPLIT_COLOR, type: 'dashed' } }
      },
      {
        type: 'value',
        name: '金额/万元',
        axisLabel: {
          color: CHART_AXIS_COLOR,
          fontSize: 11,
          formatter: (v: number) => (v / 10000).toFixed(0)
        },
        splitLine: { show: false }
      }
    ],
    series: [
      {
        name: '合同数量',
        type: 'bar',
        data: counts,
        barWidth: '40%',
        itemStyle: { color: '#2563eb', borderRadius: [4, 4, 0, 0] },
        emphasis: { itemStyle: { color: '#1d4ed8' } }
      },
      {
        name: '合同金额',
        type: 'line',
        yAxisIndex: 1,
        data: amounts,
        smooth: true,
        symbolSize: 6,
        itemStyle: { color: '#f59e0b' },
        lineStyle: { width: 2.5 },
        areaStyle: { color: 'rgba(245,158,11,0.08)' }
      }
    ]
  };
}

/** 部门/分类对比图（柱=数量，折线=金额，双轴） */
export function barLineOption(
  rows: Array<{ name: string; value: number; amount: number }>,
  palette: string[] = DEPT_PALETTE
): EChartsOption {
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: unknown) => {
        const ps = params as Array<{ axisValue?: string; seriesName?: string; value?: number }>;
        if (!ps?.length) return '';
        const count = ps.find(p => p.seriesName === '合同数量')?.value ?? 0;
        const amount = ps.find(p => p.seriesName === '合同金额')?.value ?? 0;
        return `${ps[0].axisValue}<br/>合同数量：<b>${count} 份</b><br/>合同金额：<b>¥${formatWan(amount)}</b>`;
      }
    },
    legend: {
      data: ['合同数量', '合同金额'],
      bottom: 0,
      left: 'center',
      itemWidth: 14,
      itemHeight: 10,
      textStyle: { fontSize: 12 }
    },
    grid: { left: 12, right: 12, top: 30, bottom: 34, containLabel: true },
    xAxis: {
      type: 'category',
      data: rows.map(r => r.name),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: CHART_SPLIT_COLOR } },
      axisLabel: { color: CHART_AXIS_COLOR, fontSize: 11, interval: 0, hideOverlap: true }
    },
    yAxis: [
      {
        type: 'value',
        name: '份',
        nameTextStyle: { color: CHART_AXIS_COLOR, fontSize: 11 },
        minInterval: 1,
        axisLabel: { color: CHART_AXIS_COLOR, fontSize: 11 },
        splitLine: { lineStyle: { color: CHART_SPLIT_COLOR, type: 'dashed' } }
      },
      {
        type: 'value',
        name: '万元',
        nameTextStyle: { color: CHART_AXIS_COLOR, fontSize: 11 },
        axisLabel: { color: CHART_AXIS_COLOR, fontSize: 11, formatter: (v: number) => (v / 10000).toFixed(0) },
        splitLine: { show: false }
      }
    ],
    series: [
      {
        name: '合同数量',
        type: 'bar',
        barMaxWidth: 34,
        data: rows.map((r, i) => ({
          value: r.value,
          itemStyle: { color: palette[i % palette.length], borderRadius: [5, 5, 0, 0] }
        })),
        label: { show: true, position: 'top', color: '#526079', fontSize: 11, fontWeight: 600, formatter: '{c} 份' }
      },
      {
        name: '合同金额',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        symbolSize: 6,
        data: rows.map(r => r.amount),
        itemStyle: { color: '#f59e0b' },
        lineStyle: { width: 2.5 }
      }
    ]
  };
}

/** 环形分布图 */
export function donutOption(data: Array<{ name: string; value: number }>, palette: string[]): EChartsOption {
  return {
    tooltip: { trigger: 'item', formatter: '{b}<br/>{c} 份（{d}%）' },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'middle',
      textStyle: { fontSize: 12, color: '#475569' },
      itemWidth: 10,
      itemHeight: 10
    },
    series: [
      {
        type: 'pie',
        radius: ['52%', '74%'],
        center: ['38%', '50%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        label: { show: false },
        emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold' } },
        data: data.map((d, i) => ({ ...d, itemStyle: { color: palette[i % palette.length] } }))
      }
    ]
  };
}

export const TYPE_PALETTE = ['#2563eb', '#0891b2', '#7c3aed', '#c026d3', '#ca8a04', '#dc2626', '#4b5563', '#64748b'];
