// 20261117-chenweihua：驾驶舱图表 option 纯构建器（Task 5 拆分，.vue ≤500 行约束）。
// 只消费 logic-dashboard 输出形状不做聚合（口径唯一）；亮/暗主题与背景透明由 useEcharts
// hook 统一承担（chart-box.vue），此处不落硬编码配色，保证主题继承。
import type { ECOption } from '@/hooks/common/echarts';
import type { NameCount } from '../../demo/logic-dashboard';

// 结构饼图：环形保留中心留白，legend 滚动防维度桶过多溢出。
export function pieOptionOf(rows: NameCount[]): ECOption {
  return {
    tooltip: { trigger: 'item' },
    legend: { bottom: 0, type: 'scroll' },
    series: [
      {
        type: 'pie',
        radius: ['35%', '65%'],
        center: ['50%', '45%'],
        label: { formatter: '{b}: {c}' },
        data: rows.map(r => ({ name: r.name, value: r.count }))
      }
    ]
  };
}

// 入离职趋势折线：月份轴由页面给定（近 6 个月），双系列同轴对比。
export function flowTrendOptionOf(rows: { month: string; hired: number; left: number }[]): ECOption {
  return {
    tooltip: { trigger: 'axis' },
    legend: { bottom: 0 },
    grid: { left: 40, right: 16, top: 24, bottom: 48 },
    xAxis: { type: 'category', data: rows.map(r => r.month) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      { name: '入职', type: 'line', smooth: true, data: rows.map(r => r.hired) },
      { name: '离职', type: 'line', smooth: true, data: rows.map(r => r.left) }
    ]
  };
}

// 招聘漏斗：sort none 保持链路序——人数回升可超 100%（funnelRates 不钳位口径），按值排序会打乱阶段。
export function funnelOptionOf(stages: { name: string; count: number }[]): ECOption {
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c}' },
    series: [
      {
        type: 'funnel',
        left: '10%',
        width: '80%',
        top: 10,
        bottom: 10,
        sort: 'none',
        gap: 2,
        label: { show: true, formatter: '{b}: {c}' },
        data: stages.map(s => ({ name: s.name, value: s.count }))
      }
    ]
  };
}

// 绩效等级分布柱状：轴序随 perfDistribution 规范序（S/A/B/C/D+未知排后）。
export function perfBarOptionOf(rows: { grade: string; count: number }[]): ECOption {
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 40, right: 16, top: 24, bottom: 28 },
    xAxis: { type: 'category', data: rows.map(r => r.grade) },
    yAxis: { type: 'value', minInterval: 1 },
    series: [{ name: '任务数', type: 'bar', barMaxWidth: 36, data: rows.map(r => r.count) }]
  };
}

// 人力成本趋势折线：金额轴左留白防长数字截断。
export function costLineOptionOf(rows: { month: string; cost: number }[]): ECOption {
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 72, right: 16, top: 24, bottom: 28 },
    xAxis: { type: 'category', data: rows.map(r => r.month) },
    yAxis: { type: 'value' },
    series: [{ name: '人力成本', type: 'line', smooth: true, areaStyle: {}, data: rows.map(r => r.cost) }]
  };
}
