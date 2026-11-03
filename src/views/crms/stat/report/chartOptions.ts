/**
 * CRM 统计图表配置
 *
 * 20261028-chenweihua：原型的统计图有六种形态（单柱 / 分组柱 / 堆叠面积 / 饼 / 漏斗 / 折线），
 * 每张页面各写一份 ECharts option 的话，改一次配色与网格要改十几处；
 * 这里把「图表声明 → ECOption」收敛成一个函数，页面只负责给数据。
 *
 * 20261028-chenweihua：图表声明放在这个文件而不是 registry.ts ——
 * registry.ts 要 import 这里的类型，这里再 import registry.ts 就成了循环依赖。
 */
import type { ECOption } from '@/hooks/common/echarts';

/** 报表图表声明 */
export interface CrmReportChartDef {
  /**
   * 图表类型：
   * - bar 单系列柱状图（业务综合统计）
   * - groupedBar 分组柱状图（办公数据统计 / 成交金额）
   * - area 堆叠面积图（联系数据分析 / 财务数据分析）
   * - line 折线图
   * - pie 饼图（客户属性分析）
   * - funnel 漏斗图（销售漏斗分析）
   */
  type: 'bar' | 'groupedBar' | 'area' | 'line' | 'pie' | 'funnel';
  /** 分类轴取值列的 key */
  categoryKey: string;
  /** 系列定义 */
  series: { key: string; label: string }[];
}

/** 图表数据点 */
export interface CrmChartPoint {
  /** 分类轴标签 */
  category: string;
  /** 各系列的数值（key = 系列 key） */
  values: Record<string, number>;
}

/** 取数值：非数字一律按 0 算（后端漏字段时图表少一根柱，而不是整张图报错） */
function toNumber(value: unknown): number {
  if (value === null || value === undefined || value === '') return 0;
  const num = Number(value);
  return Number.isNaN(num) ? 0 : num;
}

/** 报表行 → 图表数据点 */
export function toChartPoints<T extends object>(rows: T[], def: CrmReportChartDef): CrmChartPoint[] {
  return rows.map(row => {
    const source = row as Record<string, unknown>;
    const values: Record<string, number> = {};
    def.series.forEach(series => {
      values[series.key] = toNumber(source[series.key]);
    });
    return { category: String(source[def.categoryKey] ?? ''), values };
  });
}

/**
 * 月份类目标签。
 *
 * 20261031-chenweihua：后端按月返回的是「yyyy-MM」（排序与去重用），
 * 原型的横轴写的是「1月」…「12月」—— 直接把 yyyy-MM 丢上横轴，
 * 视觉上就跟原型对不上，所以这里转一下。
 *
 * @param period 后端返回的统计周期（yyyy-MM）
 */
export function monthCategory(period: string | null | undefined): string {
  const text = String(period ?? '');
  const month = text.slice(5, 7);
  return month ? `${Number(month)}月` : text;
}

/** 柱状图（单系列与分组柱状图共用一套网格与坐标轴） */
function buildBar(def: CrmReportChartDef, categories: string[], points: CrmChartPoint[]): ECOption {
  return {
    tooltip: { trigger: 'axis' },
    legend: { type: 'scroll', bottom: 0 },
    grid: { left: 70, right: 24, top: 30, bottom: 64 },
    xAxis: { type: 'category', data: categories },
    yAxis: { type: 'value' },
    series: def.series.map(series => ({
      name: series.label,
      type: 'bar' as const,
      barMaxWidth: 32,
      data: points.map(point => point.values[series.key] ?? 0)
    }))
  };
}

/** 堆叠面积图 */
function buildArea(def: CrmReportChartDef, categories: string[], points: CrmChartPoint[]): ECOption {
  return {
    tooltip: { trigger: 'axis' },
    legend: { type: 'scroll', bottom: 0 },
    grid: { left: 70, right: 24, top: 30, bottom: 64 },
    xAxis: { type: 'category', data: categories },
    yAxis: { type: 'value' },
    series: def.series.map(series => ({
      name: series.label,
      type: 'line' as const,
      stack: 'total',
      smooth: true,
      symbol: 'none',
      areaStyle: { opacity: 0.35 },
      data: points.map(point => point.values[series.key] ?? 0)
    }))
  };
}

/** 折线图 */
function buildLine(def: CrmReportChartDef, categories: string[], points: CrmChartPoint[]): ECOption {
  return {
    tooltip: { trigger: 'axis' },
    legend: { type: 'scroll', bottom: 0 },
    grid: { left: 70, right: 24, top: 30, bottom: 64 },
    xAxis: { type: 'category', data: categories },
    yAxis: { type: 'value' },
    series: def.series.map(series => ({
      name: series.label,
      type: 'line' as const,
      smooth: true,
      data: points.map(point => point.values[series.key] ?? 0)
    }))
  };
}

/** 饼图：只画第一个系列（饼图天然只承载一个量） */
function buildPie(def: CrmReportChartDef, points: CrmChartPoint[]): ECOption {
  const key = def.series[0]?.key ?? '';
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { type: 'scroll', bottom: 0 },
    series: [
      {
        type: 'pie' as const,
        radius: ['42%', '68%'],
        center: ['50%', '46%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
        label: { formatter: '{b}\n{d}%' },
        data: points.map(point => ({ name: point.category, value: point.values[key] ?? 0 }))
      }
    ]
  };
}

/**
 * 漏斗图。
 *
 * 20261028-chenweihua：原型格子里写的是百分比（36% / 25% / 18% …），
 * 口径是「该阶段占五个阶段合计的比」；ECharts 的漏斗没有现成的百分比模板变量，
 * 所以这里自己按合计算，不依赖图表库的内部字段。
 */
function buildFunnel(def: CrmReportChartDef, points: CrmChartPoint[]): ECOption {
  const key = def.series[0]?.key ?? '';
  const total = points.reduce((acc, point) => acc + (point.values[key] ?? 0), 0);
  const ratioOf = (value: number): string => (total > 0 ? `${((value / total) * 100).toFixed(0)}%` : '—');
  return {
    tooltip: {
      trigger: 'item',
      formatter: (params: unknown) => {
        const item = params as { name?: string; value?: unknown };
        const value = toNumber(item.value);
        return `${item.name ?? ''}: ${value}（${ratioOf(value)}）`;
      }
    },
    series: [
      {
        type: 'funnel' as const,
        left: '10%',
        right: '18%',
        top: 12,
        bottom: 12,
        minSize: '22%',
        sort: 'none',
        gap: 2,
        label: {
          position: 'inside',
          formatter: (params: unknown) => ratioOf(toNumber((params as { value?: unknown }).value))
        },
        data: points.map(point => ({ name: point.category, value: point.values[key] ?? 0 }))
      }
    ]
  };
}

/** 按图表声明生成 ECharts 配置 */
export function buildChartOption(def: CrmReportChartDef, points: CrmChartPoint[]): ECOption {
  const categories = points.map(point => point.category);
  switch (def.type) {
    case 'pie':
      return buildPie(def, points);
    case 'funnel':
      return buildFunnel(def, points);
    case 'area':
      return buildArea(def, categories, points);
    case 'line':
      return buildLine(def, categories, points);
    default:
      return buildBar(def, categories, points);
  }
}
