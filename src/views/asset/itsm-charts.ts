// SLA 图表 option：从 SlaClock 抽出以保持单文件行数，配色仍走 chart-theme，不硬编码色值。
// 依赖：chart-theme、demo/f1-types。被依赖：SlaClock.vue。约束：option computed 由组件持有，缺失字段中性处理。
import type { EChartsOption } from 'echarts';
import {
  CHART_GRID,
  baseTooltip,
  categoryAxis,
  seriesColors,
  useChartColors,
  valueAxis
} from './components/chart-theme';
import type { SlaPolicy, SlaRecord } from './demo/f1-types';

const barSeries = (name: string, color: string, data: number[]) => ({
  name,
  type: 'bar' as const,
  data,
  barWidth: 14,
  itemStyle: { color, borderRadius: [3, 3, 0, 0] }
});

export function attainOption(records: SlaRecord[]): EChartsOption {
  const c = useChartColors().value;
  const rate = records.length
    ? Number(((records.filter(r => !r.breachFlag).length / records.length) * 100).toFixed(1))
    : 0;
  return {
    series: [
      {
        type: 'gauge',
        startAngle: 205,
        endAngle: -25,
        min: 0,
        max: 100,
        center: ['50%', '62%'],
        radius: '88%',
        progress: { show: true, width: 14, roundCap: true, itemStyle: { color: c.primary } },
        axisLine: { lineStyle: { width: 14, color: [[1, c.line]] } },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: false },
        anchor: { show: false },
        title: { show: false },
        detail: { fontSize: 30, fontWeight: 600, color: c.text1, formatter: '{value}%' },
        data: [{ value: rate }]
      }
    ]
    // 说明文字由 AsPanel 的 extra 展示；图表内再画一份会与中心数值重叠。
  };
}

export function breachDayOption(records: SlaRecord[]): EChartsOption {
  const c = useChartColors().value;
  const g = new Map<string, { total: number; breach: number }>();
  records.forEach(r => {
    const d = r.startTime.slice(0, 10);
    const cur = g.get(d) ?? { total: 0, breach: 0 };
    cur.total += 1;
    if (r.breachFlag) cur.breach += 1;
    g.set(d, cur);
  });
  const sorted = [...g.keys()].sort();
  // 连续日期补零，避免稀疏日期让坐标轴跳日误读趋势
  const days: string[] = [];
  if (sorted.length) {
    const startMs = new Date(`${sorted[0]}T00:00:00`).getTime();
    const endMs = new Date(`${sorted[sorted.length - 1]}T00:00:00`).getTime();
    const count = Math.min(31, Math.round((endMs - startMs) / 86400000) + 1);
    for (let i = 0; i < count; i += 1) {
      const dt = new Date(startMs + i * 86400000);
      days.push(
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
      );
    }
  }
  return {
    grid: { ...CHART_GRID, top: 36 },
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    legend: { top: 0, itemWidth: 10, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
    xAxis: categoryAxis(
      c,
      days.map(d => d.slice(5))
    ),
    yAxis: valueAxis(c, '条'),
    series: [
      barSeries(
        '超时数',
        c.error,
        days.map(d => g.get(d)?.breach ?? 0)
      ),
      {
        name: '计时总数',
        type: 'line' as const,
        data: days.map(d => g.get(d)?.total ?? 0),
        smooth: true,
        symbolSize: 5,
        lineStyle: { width: 1.6, color: c.primary },
        itemStyle: { color: c.primary }
      }
    ]
  };
}

/** 按 SLA 优先级（P1-P4）聚合达成率/超时率；同一维度对比，避免优先级与业务线混轴 */
export function compareOption(records: SlaRecord[], policies: SlaPolicy[]): EChartsOption {
  const c = useChartColors().value;
  const policyMap = new Map(policies.map(p => [p.id, p]));
  const grades = ['P1', 'P2', 'P3', 'P4'];
  const groups = new Map<string, { total: number; breach: number }>();
  grades.forEach(p => groups.set(p, { total: 0, breach: 0 }));
  records.forEach(r => {
    const grade = policyMap.get(r.policyId)?.priority ?? 'P4';
    const g = groups.get(grade) ?? { total: 0, breach: 0 };
    g.total += 1;
    if (r.breachFlag) g.breach += 1;
    groups.set(grade, g);
  });
  const keys = grades.filter(p => (groups.get(p)?.total ?? 0) > 0);
  const rate = (key: string, ok: boolean): number => {
    const g = groups.get(key) ?? { total: 0, breach: 0 };
    if (!g.total) return 0;
    return Number((((ok ? g.total - g.breach : g.breach) / g.total) * 100).toFixed(1));
  };
  return {
    grid: { ...CHART_GRID, top: 36 },
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    legend: { top: 0, itemWidth: 10, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
    xAxis: categoryAxis(c, keys),
    yAxis: { ...valueAxis(c, '%'), max: 100 },
    series: [
      barSeries(
        '达成率',
        seriesColors[0],
        keys.map(k => rate(k, true))
      ),
      barSeries(
        '超时率',
        seriesColors[7],
        keys.map(k => rate(k, false))
      )
    ]
  };
}
