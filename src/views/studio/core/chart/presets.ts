/**
 * 图表默认 props 与 12 类素材元信息（STUDIO-AI-02-B1-WP1）。
 *
 * 约束：
 *   1. 全部默认值必须是纯可序列化数据（Catalog 导出会 assertSerializable，函数/Symbol 直接拒绝）；
 *   2. 所有图表共用同一份字段全集（propsSchema 稳定），仅 chartType 与示例数据不同；
 *   3. 每次调用返回全新对象，避免素材 create / 多个节点共享同一引用。
 */
import { CHART_TYPE_LABELS, type ChartType } from './types';

export interface ChartMaterialMeta {
  chartType: ChartType;
  /** 素材 key 名（category.chart 下唯一） */
  name: string;
  label: string;
  /** lucide 图标类名（字面量，供 UnoCSS 静态扫描） */
  icon: string;
  width: number;
  height: number;
}

/** 12 类图表的素材展示元信息（顺序即左侧面板/素材数组顺序，line 在首位） */
export const CHART_MATERIAL_META: readonly ChartMaterialMeta[] = [
  {
    chartType: 'line',
    name: 'line',
    label: CHART_TYPE_LABELS.line,
    icon: 'i-lucide-chart-line',
    width: 480,
    height: 300
  },
  {
    chartType: 'bar',
    name: 'bar',
    label: CHART_TYPE_LABELS.bar,
    icon: 'i-lucide-chart-column',
    width: 480,
    height: 300
  },
  { chartType: 'pie', name: 'pie', label: CHART_TYPE_LABELS.pie, icon: 'i-lucide-chart-pie', width: 360, height: 300 },
  {
    chartType: 'area',
    name: 'area',
    label: CHART_TYPE_LABELS.area,
    icon: 'i-lucide-chart-area',
    width: 480,
    height: 300
  },
  {
    chartType: 'scatter',
    name: 'scatter',
    label: CHART_TYPE_LABELS.scatter,
    icon: 'i-lucide-chart-scatter',
    width: 420,
    height: 300
  },
  {
    chartType: 'radar',
    name: 'radar',
    label: CHART_TYPE_LABELS.radar,
    icon: 'i-lucide-radar',
    width: 360,
    height: 320
  },
  {
    chartType: 'gauge',
    name: 'gauge',
    label: CHART_TYPE_LABELS.gauge,
    icon: 'i-lucide-gauge',
    width: 300,
    height: 300
  },
  {
    chartType: 'funnel',
    name: 'funnel',
    label: CHART_TYPE_LABELS.funnel,
    icon: 'i-lucide-filter',
    width: 380,
    height: 320
  },
  {
    chartType: 'heatmap',
    name: 'heatmap',
    label: CHART_TYPE_LABELS.heatmap,
    icon: 'i-lucide-grid-3x3',
    width: 480,
    height: 300
  },
  {
    chartType: 'treemap',
    name: 'treemap',
    label: CHART_TYPE_LABELS.treemap,
    icon: 'i-lucide-layout-grid',
    width: 480,
    height: 300
  },
  {
    chartType: 'sankey',
    name: 'sankey',
    label: CHART_TYPE_LABELS.sankey,
    icon: 'i-lucide-workflow',
    width: 520,
    height: 320
  },
  {
    chartType: 'graph',
    name: 'graph',
    label: CHART_TYPE_LABELS.graph,
    icon: 'i-lucide-share-2',
    width: 480,
    height: 320
  }
];

/** 每类图表的示例数据（纯数据，不含任何函数） */
function sampleData(chartType: ChartType): Record<string, unknown> {
  const months = ['1月', '2月', '3月', '4月', '5月', '6月'];
  const sales = [120, 160, 140, 210, 240, 280];
  const profit = [60, 80, 72, 110, 126, 150];
  switch (chartType) {
    case 'pie':
      return {
        categories: ['直接访问', '搜索引擎', '社交媒体', '外部链接'],
        series: [{ name: '访问来源', data: [335, 310, 234, 135] }]
      };
    case 'scatter':
      return {
        categories: [],
        series: [
          {
            name: '样本A',
            data: [
              [10, 20],
              [15, 28],
              [20, 35],
              [25, 42],
              [30, 38],
              [35, 52]
            ]
          }
        ]
      };
    case 'radar':
      return {
        categories: [],
        indicators: [
          { name: '性能', max: 100 },
          { name: '可用性', max: 100 },
          { name: '安全', max: 100 },
          { name: '易用', max: 100 },
          { name: '扩展', max: 100 },
          { name: '成本', max: 100 }
        ],
        series: [{ name: '当前版本', data: [85, 75, 90, 70, 80, 88] }]
      };
    case 'gauge':
      return { categories: [], series: [], value: 72, min: 0, max: 100, unit: '%' };
    case 'funnel':
      return {
        categories: ['访问', '咨询', '下单', '支付'],
        series: [{ name: '转化', data: [100, 72, 45, 28] }]
      };
    case 'heatmap':
      return {
        categories: [],
        xCategories: ['周一', '周二', '周三', '周四', '周五'],
        yCategories: ['上午', '下午', '晚上'],
        series: [
          {
            name: '活跃度',
            data: [
              [0, 0, 5],
              [1, 0, 7],
              [2, 0, 6],
              [3, 0, 8],
              [4, 0, 4],
              [0, 1, 9],
              [1, 1, 6],
              [2, 1, 8],
              [3, 1, 5],
              [4, 1, 7],
              [0, 2, 3],
              [1, 2, 5],
              [2, 2, 4],
              [3, 2, 6],
              [4, 2, 8]
            ]
          }
        ]
      };
    case 'treemap':
      return {
        categories: [],
        series: [
          {
            name: '',
            data: [
              {
                name: '分类A',
                value: 40,
                children: [
                  { name: 'A1', value: 24 },
                  { name: 'A2', value: 16 }
                ]
              },
              { name: '分类B', value: 30 },
              { name: '分类C', value: 20 },
              { name: '分类D', value: 10 }
            ]
          }
        ]
      };
    case 'sankey':
      return {
        categories: [],
        series: [],
        nodes: [
          { name: '来源' },
          { name: '浏览器' },
          { name: '搜索' },
          { name: '首页' },
          { name: '详情页' },
          { name: '下单' }
        ],
        links: [
          { source: '来源', target: '浏览器', value: 40 },
          { source: '来源', target: '搜索', value: 60 },
          { source: '浏览器', target: '首页', value: 40 },
          { source: '搜索', target: '首页', value: 60 },
          { source: '首页', target: '详情页', value: 55 },
          { source: '首页', target: '下单', value: 20 },
          { source: '详情页', target: '下单', value: 30 }
        ]
      };
    case 'graph':
      return {
        categories: [],
        series: [],
        nodeCategories: ['核心', '节点'],
        nodes: [
          { name: '首页', category: '核心', value: 20 },
          { name: '图表', category: '节点', value: 12 },
          { name: '表格', category: '节点', value: 10 },
          { name: '表单', category: '节点', value: 8 },
          { name: '设置', category: '节点', value: 6 }
        ],
        links: [
          { source: '首页', target: '图表', value: 5 },
          { source: '首页', target: '表格', value: 4 },
          { source: '首页', target: '表单', value: 3 },
          { source: '首页', target: '设置', value: 2 },
          { source: '图表', target: '表格', value: 2 }
        ]
      };
    case 'line':
    case 'bar':
    case 'area':
    default:
      return {
        categories: months,
        series: [
          { name: '销售额', data: sales },
          { name: '利润', data: profit }
        ]
      };
  }
}

/** 图表表单字段全集默认值（所有类型一致，保证 propsSchema 稳定） */
export function chartDefaultProps(chartType: ChartType): Record<string, unknown> {
  const sample = sampleData(chartType);
  const meta = CHART_MATERIAL_META.find(item => item.chartType === chartType);
  return {
    chartType,
    title: meta?.label ?? CHART_TYPE_LABELS[chartType],
    showTitle: true,
    showLegend: true,
    legendPosition: 'top',
    showTooltip: true,
    showGrid: true,
    smooth: true,
    donut: false,
    palette: [],
    backgroundColor: '',
    theme: 'auto',
    loading: false,
    loadingText: '加载中…',
    emptyText: '暂无数据',
    categories: [],
    series: [],
    dataset: { dimensions: [], source: [] },
    indicators: [],
    value: 72,
    min: 0,
    max: 100,
    unit: '%',
    xCategories: [],
    yCategories: [],
    nodes: [],
    links: [],
    nodeCategories: [],
    roam: false,
    ...sample
  };
}

/**
 * 面板切换 chartType 时的补丁：保留已有字段，仅为缺失字段补该类型默认值。
 * （setNodeProps 是浅合并；缺字段会导致新类型的必填数据为空。）
 */
export function chartTypeSwitchPatch(
  current: Record<string, unknown> | null | undefined,
  next: ChartType
): Record<string, unknown> {
  const defaults = chartDefaultProps(next);
  const cur = current && typeof current === 'object' ? current : {};
  const patch: Record<string, unknown> = { chartType: next };
  for (const key of Object.keys(defaults)) {
    if (key === 'chartType') continue;
    if (!(key in cur)) patch[key] = defaults[key];
  }
  return patch;
}

/** 主题色预设（面板「主题颜色」下拉；空数组=跟随内置明暗主题调色板） */
export interface ChartPalettePreset {
  id: string;
  label: string;
  colors: string[];
}

export const CHART_PALETTE_PRESETS: readonly ChartPalettePreset[] = [
  { id: 'default', label: '默认主题色', colors: [] },
  { id: 'blue', label: '科技蓝', colors: ['#2563eb', '#0ea5e9', '#6366f1', '#14b8a6', '#64748b'] },
  { id: 'warm', label: '暖色', colors: ['#f97316', '#f59e0b', '#ef4444', '#ec4899', '#facc15'] },
  { id: 'green', label: '清新绿', colors: ['#10b981', '#22c55e', '#84cc16', '#14b8a6', '#0d9488'] }
];
