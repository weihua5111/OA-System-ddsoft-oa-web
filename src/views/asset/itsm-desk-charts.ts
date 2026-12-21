// 服务台图表 option：工单状态分布（环形）+ 近 7 日工单趋势（按类型堆叠）。配色走 chart-theme，不硬编码色值。
// 依赖：chart-theme、demo/itsm-demo。被依赖：itsm.vue。约束：option 为纯函数，空数据返回安全空系列。
import type { EChartsOption } from 'echarts';
import {
  CHART_GRID,
  baseTooltip,
  categoryAxis,
  seriesColors,
  useChartColors,
  valueAxis
} from './components/chart-theme';
import type { ItsmTicket, TicketStatus, TicketType } from './demo/itsm-demo';

const STATUS_ORDER: TicketStatus[] = ['待受理', '处理中', '待验证', '已解决', '已关闭'];
const TYPE_ORDER: TicketType[] = ['事件', '服务请求'];

export function ticketStatusOption(tickets: ItsmTicket[]): EChartsOption {
  const c = useChartColors().value;
  const colorOf: Record<TicketStatus, string> = {
    待受理: c.warning,
    处理中: c.primary,
    待验证: seriesColors[3],
    已解决: c.success,
    已关闭: c.line
  };
  const counts = new Map<TicketStatus, number>(STATUS_ORDER.map(s => [s, 0]));
  tickets.forEach(t => counts.set(t.status, (counts.get(t.status) ?? 0) + 1));
  const data = STATUS_ORDER.filter(s => (counts.get(s) ?? 0) > 0).map(s => ({
    name: s,
    value: counts.get(s) ?? 0,
    itemStyle: { color: colorOf[s] }
  }));
  return {
    tooltip: { trigger: 'item', ...baseTooltip(c), formatter: '{b}：{c} 条（{d}%）' },
    legend: {
      orient: 'vertical',
      right: 8,
      top: 'middle',
      itemWidth: 10,
      itemHeight: 8,
      itemGap: 10,
      textStyle: { color: c.text2, fontSize: 11 },
      formatter: (name: string) => `${name}  ${counts.get(name as TicketStatus) ?? 0}`
    },
    series: [
      {
        type: 'pie',
        radius: ['56%', '78%'],
        center: ['34%', '50%'],
        avoidLabelOverlap: true,
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scaleSize: 4 },
        itemStyle: { borderColor: c.surface, borderWidth: 2, borderRadius: 3 },
        data
      }
    ]
  };
}

export function ticketTrendOption(tickets: ItsmTicket[]): EChartsOption {
  const c = useChartColors().value;
  const byDay = new Map<string, Record<TicketType, number>>();
  tickets.forEach(t => {
    const d = t.startTime.slice(0, 10);
    const cur = byDay.get(d) ?? { 事件: 0, 服务请求: 0 };
    cur[t.type] += 1;
    byDay.set(d, cur);
  });
  const sorted = [...byDay.keys()].sort();
  const days: string[] = [];
  if (sorted.length) {
    const startMs = new Date(`${sorted[0]}T00:00:00`).getTime();
    const endMs = new Date(`${sorted[sorted.length - 1]}T00:00:00`).getTime();
    const count = Math.min(14, Math.round((endMs - startMs) / 86400000) + 1);
    for (let i = 0; i < count; i += 1) {
      const dt = new Date(startMs + i * 86400000);
      days.push(
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
      );
    }
  }
  // 取最近 7 个日历日（不足则按已有区间）
  const axisDays = days.slice(-7);
  const colors: Record<TicketType, string> = { 事件: c.error, 服务请求: c.primary };
  return {
    grid: { ...CHART_GRID, top: 36 },
    tooltip: { trigger: 'axis', ...baseTooltip(c) },
    legend: { top: 0, itemWidth: 10, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
    xAxis: categoryAxis(
      c,
      axisDays.map(d => d.slice(5))
    ),
    yAxis: valueAxis(c, '条'),
    series: TYPE_ORDER.map((type, idx) => ({
      name: type,
      type: 'bar' as const,
      stack: 'ticket',
      barWidth: 18,
      itemStyle: { color: colors[type], borderRadius: idx === TYPE_ORDER.length - 1 ? [3, 3, 0, 0] : 0 },
      data: axisDays.map(d => byDay.get(d)?.[type] ?? 0)
    }))
  };
}
