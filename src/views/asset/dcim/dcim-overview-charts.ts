// 运维总览图表：设备 / 容量 / 告警 / 能效六视图，全部由 dcimState 现有字段派生。
// 依赖：chart-theme、dcim-chart-kit、dcim-model、use-dcim-data。被依赖：DcimOverview.vue。
// 约束：没有登记的能效/告警不画点；容量分桶按机柜 U 位实际占用计算，不臆造机柜。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { baseTooltip, useChartColors } from '../components/chart-theme';
import { ALERT_LEVEL_TONE, DEVICE_STATUS_TONE } from './dcim-model';
import { dayKey, donut, hbar, multiLine, sortedSlices, toneColor } from './dcim-chart-kit';
import { dcimState } from './use-dcim-data';

export function useDcimOverviewCharts() {
  const colors = useChartColors();

  const categoryOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = new Map<string, number>();
    dcimState.devices.forEach(d => map.set(d.category || '未分类', (map.get(d.category || '未分类') || 0) + 1));
    return donut(c, sortedSlices(map, 8), '台');
  });

  const statusOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = new Map<string, number>();
    dcimState.devices.forEach(d => map.set(d.status || '未填写', (map.get(d.status || '未填写') || 0) + 1));
    const items = sortedSlices(map, 8).map(s => ({ ...s, color: toneColor(c, DEVICE_STATUS_TONE[s.name]) }));
    return hbar(c, items, { unit: ' 台' });
  });

  const rackOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const items = dcimState.racks
      .map(r => ({
        name: r.rackCode,
        value: r.uTotal ? Math.round((Math.min(r.usedU || 0, r.uTotal) / r.uTotal) * 100) : 0
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10)
      .map(r => ({ ...r, color: r.value >= 85 ? c.warning : c.primary }));
    return hbar(c, items, { unit: '%', max: 100 });
  });

  const activeAlertLevelOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const active = dcimState.alerts.filter(a => a.status !== '已关闭');
    const map = new Map<string, number>();
    active.forEach(a => map.set(a.level || '未分级', (map.get(a.level || '未分级') || 0) + 1));
    return donut(
      c,
      sortedSlices(map, 6).map(s => ({ ...s, color: toneColor(c, ALERT_LEVEL_TONE[s.name]) })),
      '条'
    );
  });

  /** 告警趋势：按触发日期聚合，无触发时间不参与趋势 */
  const alertTrendOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = dcimState.alerts;
    const days = [...new Set(rows.map(a => dayKey(a.triggerTime)))].filter(d => d !== '未标注时间').sort();
    return multiLine(c, days, {
      series: [
        { name: '告警量', color: c.primary, data: days.map(d => rows.filter(a => dayKey(a.triggerTime) === d).length) },
        {
          name: '活动量',
          color: c.error,
          data: days.map(d => rows.filter(a => dayKey(a.triggerTime) === d && a.status !== '已关闭').length)
        }
      ],
      names: ['条', '条']
    });
  });

  /** 容量分布：按每柜 U 位占用率分桶，只看已登记机柜 */
  const capacityOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const buckets = ['空闲 <40%', '较轻 40~70%', '偏高 70~85%', '紧张 ≥85%'];
    const counts = [0, 0, 0, 0];
    dcimState.racks.forEach(r => {
      const rate = r.uTotal ? (Math.min(r.usedU || 0, r.uTotal) / r.uTotal) * 100 : 0;
      let idx = 0;
      if (rate >= 85) idx = 3;
      else if (rate >= 70) idx = 2;
      else if (rate >= 40) idx = 1;
      counts[idx] += 1;
    });
    const palette = [c.success, c.info, c.warning, c.error];
    return {
      tooltip: { trigger: 'item', ...baseTooltip(c), formatter: '{b}：{c} 柜（{d}%）' },
      legend: { bottom: 0, itemWidth: 8, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
      series: [
        {
          type: 'pie',
          radius: ['48%', '70%'],
          center: ['50%', '44%'],
          itemStyle: { borderColor: c.surface, borderWidth: 2 },
          label: { show: false },
          data: buckets.map((name, i) => ({ name, value: counts[i], itemStyle: { color: palette[i] } }))
        }
      ]
    };
  });

  /** 能效趋势：只取已登记 PUE 与碳排，PUE 空值断线不补 0 */
  const energyTrendOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const list = [...dcimState.energyMetrics].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    return multiLine(
      c,
      list.map(r => r.date || '未标注'),
      {
        series: [
          {
            name: 'PUE',
            color: c.primary,
            data: list.map(r => (r.pue === null || r.pue === undefined ? null : Number(r.pue)))
          },
          {
            name: '碳排 kgCO₂',
            color: c.warning,
            axis: 1,
            data: list.map(r => (r.carbon === null || r.carbon === undefined ? null : Number(r.carbon)))
          }
        ],
        names: ['PUE', 'kgCO₂']
      }
    );
  });

  return {
    categoryOption,
    statusOption,
    rackOption,
    activeAlertLevelOption,
    alertTrendOption,
    capacityOption,
    energyTrendOption
  };
}
