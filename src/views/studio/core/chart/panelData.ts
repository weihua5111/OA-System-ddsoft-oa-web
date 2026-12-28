/**
 * 图表属性面板的数据字段配置与解析（纯函数，便于单测）。
 */
import type { ChartType } from './types';

export type ChartDataFieldKind = 'csv' | 'json' | 'number' | 'text';

export interface ChartDataField {
  key: string;
  label: string;
  kind: ChartDataFieldKind;
  multiline?: boolean;
  hint?: string;
}

const SERIES_JSON: ChartDataField = {
  key: 'series',
  label: '系列数据（JSON）',
  kind: 'json',
  multiline: true,
  hint: '数组项的 data 字段决定每系列数据'
};

const CATEGORIES_CSV: ChartDataField = {
  key: 'categories',
  label: '类目（逗号分隔）',
  kind: 'csv',
  hint: '与系列数据逐项对应'
};

const FIELDS_BY_TYPE: Readonly<Record<ChartType, ChartDataField[]>> = {
  line: [CATEGORIES_CSV, SERIES_JSON],
  bar: [CATEGORIES_CSV, SERIES_JSON],
  area: [CATEGORIES_CSV, SERIES_JSON],
  pie: [CATEGORIES_CSV, SERIES_JSON],
  funnel: [CATEGORIES_CSV, SERIES_JSON],
  scatter: [{ ...SERIES_JSON, hint: 'data 为 [x, y] 坐标数组' }],
  radar: [{ key: 'indicators', label: '维度指标（JSON）', kind: 'json', multiline: true }, SERIES_JSON],
  gauge: [
    { key: 'value', label: '当前值', kind: 'number' },
    { key: 'min', label: '最小值', kind: 'number' },
    { key: 'max', label: '最大值', kind: 'number' },
    { key: 'unit', label: '单位', kind: 'text' }
  ],
  heatmap: [
    { key: 'xCategories', label: 'X 轴类目（逗号分隔）', kind: 'csv' },
    { key: 'yCategories', label: 'Y 轴类目（逗号分隔）', kind: 'csv' },
    { ...SERIES_JSON, hint: 'data 为 [x序号, y序号, 数值] 数组' }
  ],
  treemap: [SERIES_JSON],
  sankey: [
    { key: 'nodes', label: '节点（JSON）', kind: 'json', multiline: true },
    { key: 'links', label: '连线（JSON）', kind: 'json', multiline: true }
  ],
  graph: [
    { key: 'nodeCategories', label: '节点分类（逗号分隔）', kind: 'csv' },
    { key: 'nodes', label: '节点（JSON）', kind: 'json', multiline: true },
    { key: 'links', label: '连线（JSON）', kind: 'json', multiline: true }
  ]
};

export function chartPanelDataFields(chartType: ChartType): ChartDataField[] {
  return FIELDS_BY_TYPE[chartType] ?? FIELDS_BY_TYPE.line;
}

/** 回显：把 props 值格式化为输入框文本 */
export function formatChartFieldValue(value: unknown, kind: ChartDataFieldKind): string {
  if (kind === 'csv') return Array.isArray(value) ? value.map(item => String(item)).join(', ') : '';
  if (kind === 'json') {
    try {
      return JSON.stringify(value ?? null, null, 2);
    } catch {
      return '';
    }
  }
  if (kind === 'number') return typeof value === 'number' && Number.isFinite(value) ? String(value) : '';
  return typeof value === 'string' ? value : '';
}

export type ChartFieldParseResult = { ok: true; value: unknown } | { ok: false; error: string };

/** 解析用户输入并返回应写入 props 的值 */
export function parseChartFieldInput(kind: ChartDataFieldKind, raw: string): ChartFieldParseResult {
  if (kind === 'csv') {
    const items = raw
      .split(/[,，\n]/)
      .map(item => item.trim())
      .filter(item => item.length > 0);
    return { ok: true, value: items };
  }
  if (kind === 'json') {
    const text = raw.trim();
    if (!text) return { ok: false, error: '数据不能为空' };
    try {
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed)) return { ok: false, error: '请输入 JSON 数组（[...]）' };
      return { ok: true, value: parsed };
    } catch {
      return { ok: false, error: 'JSON 格式不正确' };
    }
  }
  if (kind === 'number') {
    const text = raw.trim();
    if (text === '') return { ok: false, error: '请输入数值' };
    const num = Number(text);
    if (!Number.isFinite(num)) return { ok: false, error: '请输入有限数值' };
    return { ok: true, value: num };
  }
  return { ok: true, value: raw };
}

/** 解析面板「主题色」自定义输入（逗号分隔色值）；空串=默认主题色 */
export function parsePaletteInput(raw: string): string[] {
  return raw
    .split(/[,，\s]+/)
    .map(item => item.trim())
    .filter(item => item.length > 0);
}
