/**
 * 依赖：vue、echarts 类型、@/types/api/asset-dashboard、../components/chart-theme。
 * 被依赖：src/views/asset/dashboard.vue。
 * 约束：只负责把后端聚合结果翻译成 ECharts 配置与图注文案，不发请求、不做业务判断；
 * 口径注释写在各 computed 上，页面卡片 hint 与之保持一致。
 */
import { type Ref, computed } from 'vue';
import type { EChartsOption } from 'echarts';
import type { AssetDashboardSummary } from '@/types/api/asset-dashboard';
import {
  CHART_GRID,
  baseTooltip,
  categoryAxis,
  seriesColors,
  useChartColors,
  valueAxis
} from '../components/chart-theme';

/** 状态码取自 02 册 §2.4.1；REPAIR 是后端枚举里的历史值，一并兜住。 */
const STATUS_LABEL: Record<string, string> = {
  IDLE: '闲置',
  INUSE: '在用',
  BORROWED: '借出',
  MAINT: '维修中',
  REPAIR: '维修中',
  SUSPEND: '停用',
  SCRAPPED: '已报废',
  DISPOSED: '已处置',
  LOST: '盘亏'
};

export function statusLabel(status: string): string {
  return STATUS_LABEL[status] ?? status;
}

export function useDashboardCharts(data: Ref<AssetDashboardSummary | null>) {
  const colors = useChartColors();

  /** 折旧趋势：仓储按期间倒序取最近 N 期，应用层已反转为时间升序。 */
  const depOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = data.value?.depreciationTrend ?? [];
    return {
      grid: CHART_GRID,
      tooltip: { trigger: 'axis', ...baseTooltip(c) },
      xAxis: categoryAxis(
        c,
        rows.map(r => r.period)
      ),
      yAxis: valueAxis(c, '万元'),
      series: [
        {
          name: '本期折旧',
          type: 'line',
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { width: 2, color: c.primary },
          itemStyle: { color: c.primary, borderColor: c.surface, borderWidth: 1.5 },
          areaStyle: { color: c.primary, opacity: 0.08 },
          data: rows.map(r => (r.amount === null ? null : Number((r.amount / 10000).toFixed(2))))
        }
      ]
    };
  });

  /** 折旧环比：最近一期对上一期，只有两期都有数时才给（R-KPI-006）。 */
  const depExtra = computed(() => {
    const rows = data.value?.depreciationTrend ?? [];
    const last = rows.at(-1);
    const prev = rows.at(-2);
    if (!last || !prev || last.amount === null || prev.amount === null || prev.amount === 0) {
      return `近 ${rows.length} 期 · 单位万元`;
    }
    const rate = ((last.amount - prev.amount) / prev.amount) * 100;
    return `近 ${rows.length} 期 · 单位万元 · ${last.period} 环比 ${rate >= 0 ? '+' : ''}${rate.toFixed(1)}%`;
  });

  /** 状态分布：按件数；扇区带 status 供页面点击下钻。 */
  const statusOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = (data.value?.statusDistribution ?? []).filter(r => r.count > 0);
    return {
      tooltip: { trigger: 'item', ...baseTooltip(c), formatter: '{b}：{c} 件（{d}%）' },
      legend: { bottom: 0, itemWidth: 8, itemHeight: 8, textStyle: { color: c.text2, fontSize: 12 } },
      series: [
        {
          name: '状态分布',
          type: 'pie',
          radius: ['48%', '70%'],
          center: ['50%', '42%'],
          itemStyle: { borderColor: c.surface, borderWidth: 2 },
          label: { show: false },
          data: rows.map((r, i) => ({
            name: statusLabel(r.status),
            value: r.count,
            status: r.status,
            itemStyle: { color: seriesColors[i % seriesColors.length] }
          }))
        }
      ],
      graphic: [
        {
          type: 'text',
          left: 'center',
          top: '36%',
          style: {
            text: String(data.value?.kpi.assetTotal ?? 0),
            fontSize: 24,
            fontWeight: 600,
            fill: c.text1,
            textAlign: 'center'
          }
        },
        {
          type: 'text',
          left: 'center',
          top: '47%',
          style: { text: '件', fontSize: 12, fill: c.text3, textAlign: 'center' }
        }
      ]
    };
  });

  /** 分类原值：按原值降序取前 6 类；条形带 categoryId 供页面点击下钻。 */
  const categoryOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = data.value?.categoryValues ?? [];
    return {
      grid: { ...CHART_GRID, left: 8, right: 24 },
      tooltip: { trigger: 'axis', ...baseTooltip(c), formatter: '{b}：{c} 万元' },
      xAxis: { ...valueAxis(c, '万元'), type: 'value' },
      yAxis: {
        ...categoryAxis(
          c,
          rows.map(r => r.categoryName)
        ),
        type: 'category',
        inverse: true
      },
      series: [
        {
          name: '原值',
          type: 'bar',
          barWidth: 14,
          itemStyle: { color: seriesColors[2], borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', color: c.text2, fontSize: 11, formatter: '{c}' },
          data: rows.map(r => ({
            value: r.originalValue === null ? null : Number((r.originalValue / 10000).toFixed(1)),
            categoryId: r.categoryId
          }))
        }
      ]
    };
  });

  return { depOption, depExtra, statusOption, categoryOption };
}
