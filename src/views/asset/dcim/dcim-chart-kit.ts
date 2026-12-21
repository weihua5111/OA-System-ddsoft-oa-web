// DCIM 业务域图表公共件：配色映射、单位归一、聚合与小工具。
// 依赖：echarts 类型、chart-theme、dcim-model。被依赖：各 dcim-*-charts.ts。
// 约束：颜色一律来自 chart-theme 的主题变量；不生成不存在的采样点，不插值补值。
import type { EChartsOption } from 'echarts';
import { CHART_GRID, baseTooltip, categoryAxis, seriesColors, valueAxis } from '../components/chart-theme';

export interface ChartColors {
  mode: string;
  primary: string;
  success: string;
  warning: string;
  error: string;
  info: string;
  text1: string;
  text2: string;
  text3: string;
  line: string;
  surface: string;
}

/** 语义色：NTag 口径映射到图表主题色，避免各页各写一套颜色判断 */
export function toneColor(c: ChartColors, tone?: string): string {
  switch (tone) {
    case 'success':
      return c.success;
    case 'warning':
      return c.warning;
    case 'error':
      return c.error;
    case 'info':
      return c.info;
    case 'primary':
      return c.primary;
    default:
      return c.text3;
  }
}

/**
 * 负载率单位归一：演示种子是 0~1 比率，后台表单按 0~100 录入。
 * 旧页面直接把 0.667 显示成 0.67%，属于沉默逻辑错误，这里统一到百分数。
 */
export function percentOf(value?: number | string | null): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const pct = n > 0 && n <= 1 ? n * 100 : n;
  return Math.max(0, Math.min(100, Number(pct.toFixed(1))));
}

/** 从登记值文本里取首个数字（如「23.5 ℃（示意）」→ 23.5）；无数字返回 null，不猜值 */
export function numberInText(value?: string | null): number | null {
  if (!value) return null;
  const matched = String(value).match(/-?\d+(?:\.\d+)?/);
  if (!matched) return null;
  const n = Number(matched[0]);
  return Number.isFinite(n) ? n : null;
}

/** 只取 yyyy-MM-dd，缺失时间统一归入「未标注时间」，不伪造日期 */
export function dayKey(value?: string | null): string {
  if (!value) return '未标注时间';
  const matched = String(value).match(/\d{4}-\d{2}-\d{2}/);
  return matched ? matched[0] : '未标注时间';
}

export function countBy<T>(rows: T[], keyOf: (row: T) => string): Map<string, number> {
  const map = new Map<string, number>();
  rows.forEach(row => {
    const key = keyOf(row) || '未分类';
    map.set(key, (map.get(key) || 0) + 1);
  });
  return map;
}

export interface Slice {
  name: string;
  value: number;
  color?: string;
}

export interface BarItem {
  name: string;
  value: number;
  color?: string;
}

const legend = (c: ChartColors) => ({
  bottom: 0,
  itemWidth: 8,
  itemHeight: 8,
  textStyle: { color: c.text2, fontSize: 11 }
});

/** 环形图：只画传入切片，空数据由页面空态接管 */
export function donut(c: ChartColors, slices: Slice[], title = '项'): EChartsOption {
  return {
    tooltip: { trigger: 'item', ...baseTooltip(c), formatter: `{b}：{c} ${title}（{d}%）` },
    legend: legend(c),
    series: [
      {
        type: 'pie',
        radius: ['48%', '70%'],
        center: ['50%', '44%'],
        itemStyle: { borderColor: c.surface, borderWidth: 2 },
        label: { show: false },
        data: slices.map((s, i) => ({ ...s, itemStyle: { color: s.color || seriesColors[i % seriesColors.length] } }))
      }
    ]
  };
}

/** 横向条形图：名称长时仍可读，Top N 由调用方决定 */
export function hbar(c: ChartColors, items: BarItem[], options: { unit?: string; max?: number } = {}): EChartsOption {
  const unit = options.unit || '';
  return {
    grid: { ...CHART_GRID, left: 8, right: 26, top: 12, bottom: 4 },
    tooltip: { trigger: 'axis', ...baseTooltip(c), formatter: `{b}：{c}${unit}` },
    xAxis: { ...valueAxis(c, unit), ...(options.max === undefined ? {} : { max: options.max }) },
    yAxis: {
      ...categoryAxis(
        c,
        items.map(i => i.name)
      ),
      inverse: true
    },
    series: [
      {
        type: 'bar',
        barWidth: 12,
        label: { show: true, position: 'right', color: c.text2, fontSize: 11, formatter: `{c}${unit}` },
        data: items.map((item, i) => ({
          value: item.value,
          itemStyle: { color: item.color || seriesColors[i % seriesColors.length], borderRadius: [0, 4, 4, 0] }
        }))
      }
    ]
  };
}

export interface LineSeries {
  name: string;
  data: (number | null)[];
  color: string;
  axis?: number;
}

/** 多系列折线：series 里的 null 保持断点，不补零、不插值 */
export function multiLine(
  c: ChartColors,
  labels: string[],
  options: { series: LineSeries[]; names: string[] }
): EChartsOption {
  return {
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    legend: { top: 0, right: 0, itemWidth: 10, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
    grid: { ...CHART_GRID, top: 34, bottom: 26 },
    xAxis: categoryAxis(c, labels),
    yAxis: options.names.map((name, i) =>
      i === 0 ? valueAxis(c, name) : { ...valueAxis(c, name), splitLine: { show: false } }
    ),
    series: options.series.map(s => ({
      name: s.name,
      type: 'line' as const,
      yAxisIndex: s.axis ?? 0,
      smooth: false,
      symbol: 'circle' as const,
      symbolSize: 5,
      lineStyle: { width: 2, color: s.color },
      itemStyle: { color: s.color },
      data: s.data
    }))
  };
}

/** 填充进度条（用横向条模拟仪表，避免无采集数据时画假指针） */
export function gaugeBar(c: ChartColors, options: { value: number; name: string; max?: number }): EChartsOption {
  return {
    grid: { ...CHART_GRID, top: 16, bottom: 18 },
    tooltip: { trigger: 'axis', ...baseTooltip(c), formatter: `{b}：{c}%` },
    xAxis: { ...valueAxis(c, '%'), max: options.max ?? 100 },
    yAxis: categoryAxis(c, [options.name]),
    series: [
      {
        type: 'bar',
        barWidth: 18,
        itemStyle: { color: c.primary, borderRadius: [0, 6, 6, 0] },
        label: { show: true, position: 'right', color: c.text2, fontSize: 11, formatter: '{c}%' },
        data: [options.value]
      }
    ]
  };
}

export function sortedSlices(map: Map<string, number>, limit = 8, colorOf?: (name: string) => string): Slice[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, value]) => ({ name, value, color: colorOf?.(name) }));
}
