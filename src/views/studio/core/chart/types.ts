/**
 * Studio 图表族类型定义（STUDIO-AI-02-B1-WP1）。
 *
 * 设计：统一 chart 组件类型 + props.chartType 枚举覆盖 12 类，
 * 12 个素材入口（materials/index.ts）各自携带对应 chartType 的默认数据。
 * 依赖：无（纯常量/类型，不引 Vue/echarts，可被 Catalog 脚本安全导入）
 */

/** 图表族 12 类（首期全量） */
export type ChartType =
  | 'line'
  | 'bar'
  | 'pie'
  | 'area'
  | 'scatter'
  | 'radar'
  | 'gauge'
  | 'funnel'
  | 'heatmap'
  | 'treemap'
  | 'sankey'
  | 'graph';

/** 固定声明顺序（素材注册 / 面板下拉 / Catalog options 共用） */
export const CHART_TYPES: readonly ChartType[] = [
  'line',
  'bar',
  'pie',
  'area',
  'scatter',
  'radar',
  'gauge',
  'funnel',
  'heatmap',
  'treemap',
  'sankey',
  'graph'
];

export const CHART_TYPE_LABELS: Readonly<Record<ChartType, string>> = {
  line: '折线图',
  bar: '柱状图',
  pie: '饼图',
  area: '面积图',
  scatter: '散点图',
  radar: '雷达图',
  gauge: '仪表盘',
  funnel: '漏斗图',
  heatmap: '热力图',
  treemap: '矩形树图',
  sankey: '桑基图',
  graph: '关系图'
};

/** ECharts series.type 白名单（area 映射为 line + areaStyle） */
export const CHART_SERIES_TYPES = [
  'line',
  'bar',
  'pie',
  'scatter',
  'radar',
  'gauge',
  'funnel',
  'heatmap',
  'treemap',
  'sankey',
  'graph'
] as const;

export type ChartSeriesType = (typeof CHART_SERIES_TYPES)[number];

/** 统一组件类型常量 */
export const CHART_COMPONENT_TYPE = 'chart' as const;

export function isChartType(value: unknown): value is ChartType {
  return typeof value === 'string' && (CHART_TYPES as readonly string[]).includes(value);
}

export function normalizeChartType(value: unknown): ChartType {
  return isChartType(value) ? value : 'line';
}

/** 由节点 type 判定是否图表节点 */
export function isChartComponentType(type: unknown): boolean {
  return type === CHART_COMPONENT_TYPE;
}

/** 从节点 props 读取 chartType（非法/缺失回退 line） */
export function chartTypeOfProps(props: unknown): ChartType {
  if (!props || typeof props !== 'object' || Array.isArray(props)) return 'line';
  return normalizeChartType((props as Record<string, unknown>).chartType);
}

/** chartType → echarts series.type（area 使用 line） */
export function seriesTypeOf(chartType: ChartType): ChartSeriesType {
  return chartType === 'area' ? 'line' : chartType;
}

/** 使用类目横轴的笛卡尔图表（line/bar/area） */
export function isCartesianCategoryChart(chartType: ChartType): boolean {
  return chartType === 'line' || chartType === 'bar' || chartType === 'area';
}

/** 使用 xAxis/yAxis 的图表 */
export function isAxisChart(chartType: ChartType): boolean {
  return isCartesianCategoryChart(chartType) || chartType === 'scatter' || chartType === 'heatmap';
}

/** 面板/文档下拉选项 */
export const CHART_TYPE_OPTIONS: ReadonlyArray<{ value: ChartType; label: string }> = CHART_TYPES.map(value => ({
  value,
  label: CHART_TYPE_LABELS[value]
}));

export const CHART_THEME_MODES = ['auto', 'light', 'dark'] as const;
export type ChartThemeMode = (typeof CHART_THEME_MODES)[number];

export function normalizeChartThemeMode(value: unknown): ChartThemeMode {
  return value === 'light' || value === 'dark' || value === 'auto' ? value : 'auto';
}

/** 图表元素点击事件载荷（StudioChart emit('chartClick') 与 DOM studio-chart-click 共用） */
export interface ChartClickDetail {
  chartType: ChartType;
  name: string;
  seriesName: string;
  dataIndex: number | null;
  seriesIndex: number | null;
  value: unknown;
}

export const CHART_LEGEND_POSITIONS = ['top', 'bottom', 'left', 'right'] as const;
export type ChartLegendPosition = (typeof CHART_LEGEND_POSITIONS)[number];

export function normalizeLegendPosition(value: unknown): ChartLegendPosition {
  return value === 'bottom' || value === 'left' || value === 'right' || value === 'top' ? value : 'top';
}
