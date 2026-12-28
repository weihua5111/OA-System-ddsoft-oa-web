/**
 * props → ECharts option 构建（STUDIO-AI-02-B1-WP1）。
 *
 * 纯函数：输入节点 props 与主题令牌，输出经 optionValidator 白名单校验后的安全 option。
 * 任何非法内容（函数字符串/HTML/javascript: URL/未知字段）都会使 ok=false，
 * 返回 errors 供渲染层降级为空态并记录日志，绝不把非法 option 交给 echarts。
 */
import { type ChartType, normalizeChartThemeMode, normalizeChartType, normalizeLegendPosition } from './types';
import { type ChartCssTokenOverrides, type ChartThemeTokens, DARK_CHART_TOKENS, LIGHT_CHART_TOKENS } from './theme';
import { sanitizeChartOption } from './optionValidator';

export interface ChartBuildInput {
  chartType: ChartType;
  props?: Record<string, unknown> | null;
  theme?: Partial<ChartThemeTokens> | null;
}

export interface ChartBuildResult {
  ok: boolean;
  option: Record<string, unknown> | null;
  errors: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function asFinite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function textOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

/** 纯对象深合并（数组整体替换），非对象值原样返回交由白名单校验拒绝 */
function mergeOverride(base: unknown, override: unknown): unknown {
  if (override === undefined) return base;
  if (isPlainObject(base) && isPlainObject(override)) {
    const out: Record<string, unknown> = { ...base };
    for (const key of Object.keys(override)) {
      const prev = Object.hasOwn(out, key) ? out[key] : undefined;
      const value =
        isPlainObject(prev) && isPlainObject(override[key]) ? mergeOverride(prev, override[key]) : override[key];
      Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true });
    }
    return out;
  }
  return override;
}

function resolveTheme(theme: Partial<ChartThemeTokens> | null | undefined): ChartThemeTokens {
  const dark = theme?.dark === true;
  const base = dark ? DARK_CHART_TOKENS : LIGHT_CHART_TOKENS;
  const out: ChartThemeTokens = { ...base, palette: [...base.palette] };
  if (!theme) return out;
  if (Array.isArray(theme.palette) && theme.palette.length > 0) out.palette = [...theme.palette];
  const strKeys: (keyof ChartCssTokenOverrides)[] = ['textColor', 'tooltipBg', 'tooltipBorder'];
  for (const key of strKeys) {
    const val = theme[key];
    if (typeof val === 'string' && val.trim()) out[key] = val;
  }
  if (typeof theme.subTextColor === 'string' && theme.subTextColor.trim()) out.subTextColor = theme.subTextColor;
  if (typeof theme.axisColor === 'string' && theme.axisColor.trim()) out.axisColor = theme.axisColor;
  if (typeof theme.splitLineColor === 'string' && theme.splitLineColor.trim())
    out.splitLineColor = theme.splitLineColor;
  if (typeof theme.tooltipText === 'string' && theme.tooltipText.trim()) out.tooltipText = theme.tooltipText;
  return out;
}

function pickColor(palette: unknown, index: number, fallback: string[]): string {
  if (Array.isArray(palette) && palette.length > 0) {
    const c = palette[index % palette.length];
    if (typeof c === 'string' && c.trim()) return c;
  }
  return fallback[index % fallback.length] ?? '#2563eb';
}

function readUserSeries(props: Record<string, unknown>): unknown[] {
  return Array.isArray(props.series) ? props.series : [];
}

function isDefaultEmptyDataset(value: unknown): boolean {
  if (!isPlainObject(value)) return false;
  const keys = Object.keys(value);
  if (keys.length !== 2) return false;
  return (
    Array.isArray(value.dimensions) &&
    value.dimensions.length === 0 &&
    Array.isArray(value.source) &&
    value.source.length === 0
  );
}

interface DatasetView {
  dimensions: string[];
  rows: unknown[][];
}

function extractDataset(raw: unknown): DatasetView | null {
  if (!isPlainObject(raw)) return null;
  const dims = raw.dimensions;
  const source = raw.source;
  if (!Array.isArray(dims) || !Array.isArray(source) || dims.length === 0 || source.length === 0) return null;
  if (!dims.every(d => typeof d === 'string' || typeof d === 'number')) return null;
  if (!source.every(row => Array.isArray(row))) return null;
  return { dimensions: dims.map(String), rows: source as unknown[][] };
}

function toAxisCell(cell: unknown): string | number {
  return typeof cell === 'string' || typeof cell === 'number' ? cell : '';
}

/** 是否有可渲染数据（用于空态判定；非全量校验） */
export function hasChartData(chartType: ChartType, props: unknown): boolean {
  const p = isPlainObject(props) ? props : {};
  const type = normalizeChartType(chartType);
  if (type === 'gauge') return typeof p.value === 'number' && Number.isFinite(p.value);
  if (type === 'sankey') {
    return Array.isArray(p.nodes) && p.nodes.length > 0 && Array.isArray(p.links) && p.links.length > 0;
  }
  if (type === 'graph') return Array.isArray(p.nodes) && p.nodes.length > 0;
  const datasetView = extractDataset(p.dataset);
  if (datasetView && (type === 'line' || type === 'bar' || type === 'area' || type === 'scatter')) return true;
  const series = Array.isArray(p.series) ? p.series : [];
  return series.some(item => isPlainObject(item) && Array.isArray(item.data) && item.data.length > 0);
}

/* ------------------------------------------------------------------ */
/* 公共段落                                                             */
/* ------------------------------------------------------------------ */

function buildLegendBase(
  chartType: ChartType,
  props: Record<string, unknown>,
  theme: ChartThemeTokens
): Record<string, unknown> {
  const pos = normalizeLegendPosition(props.legendPosition);
  const show = asBool(props.showLegend, true);
  const vertical = pos === 'left' || pos === 'right';
  const legend: Record<string, unknown> = {
    show,
    type: 'scroll',
    orient: vertical ? 'vertical' : 'horizontal',
    itemWidth: 10,
    itemHeight: 10,
    itemGap: 8,
    textStyle: { color: theme.textColor, fontSize: 11 }
  };
  if (pos === 'top') {
    legend.top = 4;
    legend.left = 'center';
  } else if (pos === 'bottom') {
    legend.bottom = 4;
    legend.left = 'center';
  } else if (pos === 'left') {
    legend.left = 4;
    legend.top = 'middle';
  } else {
    legend.right = 4;
    legend.top = 'middle';
  }
  if ((chartType === 'pie' || chartType === 'funnel') && props.categories !== undefined) {
    legend.data = props.categories;
  }
  return legend;
}

function buildTooltipBase(
  chartType: ChartType,
  props: Record<string, unknown>,
  theme: ChartThemeTokens
): Record<string, unknown> {
  const axisLike = chartType === 'line' || chartType === 'bar' || chartType === 'area' || chartType === 'scatter';
  return {
    show: asBool(props.showTooltip, true),
    trigger: axisLike ? 'axis' : 'item',
    confine: true,
    renderMode: 'richText',
    backgroundColor: theme.tooltipBg,
    borderColor: theme.tooltipBorder,
    borderWidth: 1,
    textStyle: { color: theme.tooltipText, fontSize: 12 }
  };
}

function buildGridBase(
  chartType: ChartType,
  props: Record<string, unknown>,
  hasTitle: boolean
): Record<string, unknown> {
  const pos = normalizeLegendPosition(props.legendPosition);
  const showLegend = asBool(props.showLegend, true);
  const isHeat = chartType === 'heatmap';
  const top = (hasTitle ? 34 : 12) + (showLegend && pos === 'top' ? 22 : 0);
  const bottom = (showLegend && pos === 'bottom' ? 30 : 12) + (isHeat && pos !== 'bottom' ? 20 : 0);
  const left = showLegend && pos === 'left' ? 56 : 12;
  const right = showLegend && pos === 'right' ? 28 : 16;
  return { left, right, top, bottom, containLabel: true };
}

function axisLabelStyle(theme: ChartThemeTokens): Record<string, unknown> {
  return { show: true, color: theme.subTextColor, fontSize: 11 };
}

function buildXAxis(chartType: ChartType, categories: unknown, theme: ChartThemeTokens): Record<string, unknown> {
  const axis: Record<string, unknown> = {
    show: true,
    type: chartType === 'scatter' ? 'value' : 'category',
    boundaryGap: chartType === 'bar' || chartType === 'scatter',
    axisLine: { show: true, lineStyle: { color: theme.axisColor } },
    axisTick: { show: false },
    axisLabel: axisLabelStyle(theme),
    splitLine: { show: false }
  };
  if (chartType !== 'scatter') axis.data = categories;
  return axis;
}

function buildYAxis(props: Record<string, unknown>, theme: ChartThemeTokens): Record<string, unknown> {
  return {
    show: true,
    type: 'value',
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: axisLabelStyle(theme),
    splitLine: {
      show: asBool(props.showGrid, true),
      lineStyle: { color: theme.splitLineColor, type: 'dashed' }
    }
  };
}

/* ------------------------------------------------------------------ */
/* 各图表 series / 结构                                                 */
/* ------------------------------------------------------------------ */

function buildCartesianSeries(
  chartType: ChartType,
  props: Record<string, unknown>,
  palette: unknown,
  theme: ChartThemeTokens,
  datasetSeries: unknown[] | null
): unknown[] {
  const list = datasetSeries ?? readUserSeries(props);
  const items = list.length > 0 ? list : [{ name: '系列1', data: [] }];
  return items.map((item, index) => {
    if (!isPlainObject(item)) return { __invalidSeries: item };
    const raw = item;
    const color = pickColor(palette, index, theme.palette);
    const name = textOr(raw.name, `系列${index + 1}`);
    const data = raw.data !== undefined ? raw.data : [];
    if (chartType === 'bar') {
      return {
        ...raw,
        type: 'bar',
        name,
        data,
        barMaxWidth: asFinite(raw.barMaxWidth, 28),
        itemStyle: mergeOverride({ color, borderRadius: [4, 4, 0, 0] }, raw.itemStyle)
      };
    }
    const series: Record<string, unknown> = {
      ...raw,
      type: 'line',
      name,
      data,
      smooth: asBool(raw.smooth, asBool(props.smooth, true)),
      symbol: textOr(raw.symbol, 'circle'),
      symbolSize: asFinite(raw.symbolSize, 6),
      lineStyle: mergeOverride({ width: 2, color }, raw.lineStyle),
      itemStyle: mergeOverride({ color }, raw.itemStyle)
    };
    if (chartType === 'area') series.areaStyle = mergeOverride({ color, opacity: 0.22 }, raw.areaStyle);
    return series;
  });
}

function buildPieSeries(props: Record<string, unknown>): unknown[] {
  const list = readUserSeries(props);
  const items = list.length > 0 ? list : [{ name: '占比', data: [] }];
  const cats = Array.isArray(props.categories) ? props.categories : null;
  return items.map(item => {
    if (!isPlainObject(item)) return { __invalidSeries: item };
    const raw = item;
    const rawData = raw.data !== undefined ? raw.data : [];
    let data: unknown = rawData;
    if (Array.isArray(rawData) && !rawData.every(entry => isPlainObject(entry))) {
      data = rawData.map((value, idx) => ({
        name: cats ? String(cats[idx] ?? `项${idx + 1}`) : `项${idx + 1}`,
        value
      }));
    }
    return {
      ...raw,
      type: 'pie',
      name: textOr(raw.name, '占比'),
      radius: raw.radius !== undefined ? raw.radius : asBool(props.donut, false) ? ['42%', '68%'] : ['0%', '68%'],
      center: raw.center !== undefined ? raw.center : ['50%', '54%'],
      data
    };
  });
}

function buildScatterSeries(
  props: Record<string, unknown>,
  palette: unknown,
  theme: ChartThemeTokens,
  datasetSeries: unknown[] | null
): unknown[] {
  const list = datasetSeries ?? readUserSeries(props);
  const items = list.length > 0 ? list : [{ name: '系列1', data: [] }];
  return items.map((item, index) => {
    if (!isPlainObject(item)) return { __invalidSeries: item };
    const raw = item;
    return {
      ...raw,
      type: 'scatter',
      name: textOr(raw.name, `系列${index + 1}`),
      data: raw.data !== undefined ? raw.data : [],
      symbolSize: asFinite(raw.symbolSize, 8),
      itemStyle: mergeOverride({ color: pickColor(palette, index, theme.palette) }, raw.itemStyle)
    };
  });
}

function buildRadarParts(
  props: Record<string, unknown>,
  palette: unknown,
  theme: ChartThemeTokens
): { radar: Record<string, unknown>; series: unknown[] } {
  const indicatorsRaw = props.indicators !== undefined ? props.indicators : [];
  let indicators: unknown = indicatorsRaw;
  if (Array.isArray(indicatorsRaw)) {
    indicators = indicatorsRaw.map((ind, index) =>
      isPlainObject(ind) ? { ...ind, name: textOr(ind.name, `维度${index + 1}`), max: asFinite(ind.max, 100) } : ind
    );
  }
  const radar = {
    indicator: indicators,
    shape: 'polygon',
    splitNumber: 4,
    axisName: { color: theme.subTextColor, fontSize: 11 },
    splitLine: { lineStyle: { color: theme.splitLineColor } },
    splitArea: { show: false },
    axisLine: { show: true, lineStyle: { color: theme.axisColor } }
  };
  const list = readUserSeries(props);
  const items = list.length > 0 ? list : [{ name: '系列1', data: [] }];
  const data = items.map((item, index) => {
    if (!isPlainObject(item)) return { name: `系列${index + 1}`, value: item };
    const { data: rawData, areaStyle, lineStyle, itemStyle, ...rest } = item;
    return {
      ...rest,
      name: textOr(item.name, `系列${index + 1}`),
      value: rawData !== undefined ? rawData : [],
      areaStyle: mergeOverride({ opacity: 0.18 }, areaStyle),
      lineStyle: mergeOverride({ color: pickColor(palette, index, theme.palette), width: 2 }, lineStyle),
      itemStyle: mergeOverride({ color: pickColor(palette, index, theme.palette) }, itemStyle)
    };
  });
  return { radar, series: [{ type: 'radar', data }] };
}

function buildGaugeSeries(props: Record<string, unknown>, theme: ChartThemeTokens): unknown[] {
  const unit = textOr(props.unit, '');
  const title = textOr(props.title, '');
  return [
    {
      type: 'gauge',
      min: asFinite(props.min, 0),
      max: asFinite(props.max, 100),
      startAngle: 210,
      endAngle: -30,
      splitNumber: 5,
      progress: { show: true, width: 10 },
      axisLine: { show: true, lineStyle: { width: 10, color: [[1, theme.splitLineColor]] } },
      axisTick: { show: true, length: 4, lineStyle: { color: theme.axisColor } },
      splitLine: { show: true, lineStyle: { color: theme.axisColor } },
      axisLabel: { show: true, color: theme.subTextColor, fontSize: 10 },
      pointer: { show: true, width: 4 },
      detail: {
        show: true,
        color: theme.textColor,
        fontSize: 20,
        fontWeight: 600,
        formatter: `{value}${unit}`
      },
      data: [{ value: asFinite(props.value, 0), name: title }]
    }
  ];
}

function buildFunnelSeries(props: Record<string, unknown>): unknown[] {
  const list = readUserSeries(props);
  const first: unknown = list.length > 0 ? list[0] : { name: '转化', data: [] };
  if (!isPlainObject(first)) return [{ __invalidSeries: first }];
  const raw = first;
  const rawData = raw.data !== undefined ? raw.data : [];
  const cats = Array.isArray(props.categories) ? props.categories : [];
  let data: unknown = rawData;
  if (Array.isArray(rawData) && !rawData.every(entry => isPlainObject(entry))) {
    data = rawData.map((value, idx) => ({ name: String(cats[idx] ?? `项${idx + 1}`), value }));
  }
  return [
    {
      ...raw,
      type: 'funnel',
      name: textOr(raw.name, '转化'),
      left: raw.left !== undefined ? raw.left : '10%',
      top: raw.top !== undefined ? raw.top : 48,
      bottom: raw.bottom !== undefined ? raw.bottom : 16,
      width: raw.width !== undefined ? raw.width : '80%',
      sort: raw.sort !== undefined ? raw.sort : 'descending',
      gap: asFinite(raw.gap, 2),
      funnelAlign: raw.funnelAlign !== undefined ? raw.funnelAlign : 'center',
      label: mergeOverride({ show: true, position: 'inside', color: '#ffffff', fontSize: 12 }, raw.label),
      data
    }
  ];
}

function computeHeatRange(props: Record<string, unknown>): { min: number; max: number } {
  let max = 0;
  const list = Array.isArray(props.series) ? props.series : [];
  for (const item of list) {
    if (!isPlainObject(item) || !Array.isArray(item.data)) continue;
    for (const point of item.data) {
      if (Array.isArray(point) && typeof point[2] === 'number' && Number.isFinite(point[2])) {
        max = Math.max(max, point[2]);
      }
    }
  }
  return { min: 0, max: max > 0 ? max : 10 };
}

function buildHeatmapSeries(props: Record<string, unknown>, theme: ChartThemeTokens): unknown[] {
  const list = readUserSeries(props);
  const items = list.length > 0 ? list : [{ name: '热力', data: [] }];
  return items.map((item, index) => {
    if (!isPlainObject(item)) return { __invalidSeries: item };
    const raw = item;
    return {
      ...raw,
      type: 'heatmap',
      name: textOr(raw.name, `热力${index + 1}`),
      data: raw.data !== undefined ? raw.data : [],
      label: mergeOverride({ show: false, color: theme.textColor }, raw.label),
      itemStyle: mergeOverride({ borderColor: theme.tooltipBg, borderWidth: 1 }, raw.itemStyle)
    };
  });
}

function buildTreemapSeries(props: Record<string, unknown>, theme: ChartThemeTokens): unknown[] {
  const list = readUserSeries(props);
  const items = list.length > 0 ? list : [{ name: '', data: [] }];
  return items.map((item, index) => {
    if (!isPlainObject(item)) return { __invalidSeries: item };
    const raw = item;
    return {
      ...raw,
      type: 'treemap',
      name: textOr(raw.name, `树图${index + 1}`),
      roam: asBool(raw.roam, asBool(props.roam, false)),
      breadcrumb: mergeOverride({ show: false }, raw.breadcrumb),
      label: mergeOverride({ show: true, color: '#ffffff', fontSize: 12 }, raw.label),
      itemStyle: mergeOverride({ borderColor: theme.tooltipBg, borderWidth: 1 }, raw.itemStyle),
      data: raw.data !== undefined ? raw.data : []
    };
  });
}

function mapNamedItems(raw: unknown, prefix: string): unknown {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return raw;
  return raw.map((item, index) => {
    if (isPlainObject(item)) return { ...item, name: textOr(item.name, `${prefix}${index + 1}`) };
    if (typeof item === 'string' || typeof item === 'number') return { name: item };
    return item;
  });
}

function mapLinks(raw: unknown): unknown {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return raw;
  return raw.map(item => {
    if (!isPlainObject(item)) return item;
    return {
      ...item,
      source: item.source !== undefined ? item.source : '',
      target: item.target !== undefined ? item.target : '',
      value: typeof item.value === 'number' ? item.value : 1
    };
  });
}

function buildSankeySeries(props: Record<string, unknown>, theme: ChartThemeTokens): unknown[] {
  return [
    {
      type: 'sankey',
      left: 12,
      right: 16,
      top: 48,
      bottom: 16,
      data: mapNamedItems(props.nodes, '节点'),
      links: mapLinks(props.links),
      label: { show: true, color: theme.textColor, fontSize: 11 },
      lineStyle: { color: theme.axisColor, opacity: 0.35 }
    }
  ];
}

function buildGraphSeries(props: Record<string, unknown>, theme: ChartThemeTokens): unknown[] {
  const rawCats = props.nodeCategories !== undefined ? props.nodeCategories : [];
  const catNames = Array.isArray(rawCats) ? rawCats.filter((c): c is string => typeof c === 'string') : [];
  const catIndex = new Map(catNames.map((name, i) => [name, i]));
  const rawNodes = props.nodes;
  let nodes: unknown = rawNodes === undefined ? [] : rawNodes;
  if (Array.isArray(rawNodes)) {
    nodes = rawNodes.map((item, index) => {
      if (!isPlainObject(item)) return item;
      const next: Record<string, unknown> = { ...item, name: textOr(item.name, `节点${index + 1}`) };
      if (typeof item.category === 'string' && catIndex.has(item.category)) next.category = catIndex.get(item.category);
      return next;
    });
  }
  const categories = Array.isArray(rawCats) ? rawCats.map(name => ({ name: String(name) })) : rawCats;
  return [
    {
      type: 'graph',
      layout: 'force',
      roam: asBool(props.roam, false),
      categories,
      data: nodes,
      links: mapLinks(props.links),
      label: { show: true, color: theme.textColor, fontSize: 11 },
      lineStyle: { color: theme.axisColor, opacity: 0.5 },
      itemStyle: { opacity: 0.9 }
    }
  ];
}

function buildSeriesFromDataset(chartType: ChartType, view: DatasetView): unknown[] {
  if (chartType === 'scatter') {
    return [{ name: view.dimensions[1] ?? 'Y', data: view.rows.map(row => [row[0] ?? null, row[1] ?? null]) }];
  }
  return view.dimensions.slice(1).map((dim, idx) => ({
    name: dim,
    data: view.rows.map(row => (idx + 1 < row.length ? row[idx + 1] : null))
  }));
}

/* ------------------------------------------------------------------ */
/* 入口                                                                 */
/* ------------------------------------------------------------------ */

export function buildChartOption(input: ChartBuildInput): ChartBuildResult {
  const chartType = normalizeChartType(input.chartType);
  const props: Record<string, unknown> = isPlainObject(input.props) ? input.props : {};
  const theme = resolveTheme(input.theme);
  const option: Record<string, unknown> = {};

  // 调色板
  if (props.palette !== undefined) {
    option.color = Array.isArray(props.palette) && props.palette.length > 0 ? props.palette : [...theme.palette];
  } else {
    option.color = [...theme.palette];
  }
  if (props.color !== undefined) option.color = props.color;

  // 背景：空串表示透明（节点自身填充由外观面板控制）
  if (props.backgroundColor === undefined) {
    option.backgroundColor = 'transparent';
  } else {
    option.backgroundColor =
      typeof props.backgroundColor === 'string' && props.backgroundColor.trim() === ''
        ? 'transparent'
        : props.backgroundColor;
  }

  // 标题
  const titleProp = props.title;
  if (isPlainObject(titleProp)) {
    option.title = titleProp;
  } else if (asBool(props.showTitle, true) && titleProp !== undefined && titleProp !== '') {
    option.title = {
      text: titleProp,
      left: 'center',
      top: 6,
      textStyle: { color: theme.textColor, fontSize: 14, fontWeight: 600 }
    };
  }

  // tooltip / legend
  const tooltipBase = buildTooltipBase(chartType, props, theme);
  option.tooltip = mergeOverride(tooltipBase, props.tooltip);
  const legendBase = buildLegendBase(chartType, props, theme);
  option.legend = mergeOverride(legendBase, props.legend);

  // dataset（非默认空结构时一并交给白名单校验，确保未知字段/危险内容被拒）
  const datasetView = extractDataset(props.dataset);
  if (props.dataset !== undefined && !isDefaultEmptyDataset(props.dataset)) option.dataset = props.dataset;

  // 网格（坐标轴图表）
  if (
    chartType === 'line' ||
    chartType === 'bar' ||
    chartType === 'area' ||
    chartType === 'scatter' ||
    chartType === 'heatmap'
  ) {
    option.grid = buildGridBase(chartType, props, option.title !== undefined);
  }

  if (chartType === 'line' || chartType === 'bar' || chartType === 'area' || chartType === 'scatter') {
    const useDataset = datasetView !== null;
    const categories =
      useDataset && chartType !== 'scatter'
        ? datasetView.rows.map(row => toAxisCell(row[0]))
        : props.categories !== undefined
          ? props.categories
          : [];
    option.xAxis = buildXAxis(chartType, categories, theme);
    option.yAxis = buildYAxis(props, theme);
    const datasetSeries = useDataset ? buildSeriesFromDataset(chartType, datasetView) : null;
    option.series =
      chartType === 'scatter'
        ? buildScatterSeries(props, option.color, theme, datasetSeries)
        : buildCartesianSeries(chartType, props, option.color, theme, datasetSeries);
  } else if (chartType === 'pie') {
    option.series = buildPieSeries(props);
  } else if (chartType === 'radar') {
    const parts = buildRadarParts(props, option.color, theme);
    option.radar = parts.radar;
    option.series = parts.series;
  } else if (chartType === 'gauge') {
    option.series = buildGaugeSeries(props, theme);
  } else if (chartType === 'funnel') {
    option.series = buildFunnelSeries(props);
  } else if (chartType === 'heatmap') {
    const xCats = props.xCategories !== undefined ? props.xCategories : [];
    const yCats = props.yCategories !== undefined ? props.yCategories : [];
    option.xAxis = {
      show: true,
      type: 'category',
      data: xCats,
      axisLine: { show: true, lineStyle: { color: theme.axisColor } },
      axisTick: { show: false },
      axisLabel: axisLabelStyle(theme),
      splitLine: { show: false }
    };
    option.yAxis = {
      show: true,
      type: 'category',
      data: yCats,
      axisLine: { show: true, lineStyle: { color: theme.axisColor } },
      axisTick: { show: false },
      axisLabel: axisLabelStyle(theme),
      splitLine: { show: false }
    };
    const range = computeHeatRange(props);
    option.visualMap = {
      min: range.min,
      max: range.max,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 2,
      itemWidth: 12,
      itemHeight: 10,
      inRange: { color: ['#dbeafe', pickColor(option.color, 0, theme.palette)] },
      textStyle: { color: theme.subTextColor, fontSize: 11 }
    };
    option.series = buildHeatmapSeries(props, theme);
  } else if (chartType === 'treemap') {
    option.series = buildTreemapSeries(props, theme);
  } else if (chartType === 'sankey') {
    option.series = buildSankeySeries(props, theme);
  } else if (chartType === 'graph') {
    option.series = buildGraphSeries(props, theme);
  }

  // 通用覆盖：非法值/未知字段交由白名单拒绝
  if (props.grid !== undefined) option.grid = mergeOverride(option.grid, props.grid);
  if (props.xAxis !== undefined) option.xAxis = mergeOverride(option.xAxis, props.xAxis);
  if (props.yAxis !== undefined) option.yAxis = mergeOverride(option.yAxis, props.yAxis);
  if (props.series !== undefined && !Array.isArray(props.series)) option.series = props.series;

  const result = sanitizeChartOption(option);
  if (!result.ok || !result.option) return { ok: false, option: null, errors: result.errors };
  return { ok: true, option: result.option, errors: [] };
}

/** 读取 props.theme（'auto'|'light'|'dark'） */
export function chartThemeModeOfProps(props: unknown): ReturnType<typeof normalizeChartThemeMode> {
  if (!isPlainObject(props)) return 'auto';
  return normalizeChartThemeMode(props.theme);
}
