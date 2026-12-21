// 运维流程图表：变更状态 / 工单闭环看板 / 值班覆盖，来自变更单、带外任务与排班台账。
// 依赖：chart-theme、dcim-chart-kit、dcim-model、use-dcim-data。被依赖：DcimOps.vue。
// 约束：状态口径沿用 dcim-model 的 tone；不把「未登记」当成已完成。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import {
  CHART_GRID,
  baseTooltip,
  categoryAxis,
  seriesColors,
  useChartColors,
  valueAxis
} from '../components/chart-theme';
import { CHANGE_STATUS_TONE } from './dcim-model';
import { countBy, donut, hbar, sortedSlices, toneColor } from './dcim-chart-kit';
import { dcimState } from './use-dcim-data';

export function useDcimOpsCharts() {
  const colors = useChartColors();

  const changeStatusOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.changes, ch => ch.status || '未登记');
    return donut(
      c,
      sortedSlices(map, 8).map(s => ({ ...s, color: toneColor(c, CHANGE_STATUS_TONE[s.name]) })),
      '单'
    );
  });

  /** 工单闭环看板：分组对比变更单与带外任务的状态阶段 */
  const closureOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const stages = ['待处理', '处理中', '已完成'];
    const changeMap = countBy(dcimState.changes, ch => {
      const s = ch.status || '';
      if (s === '已执行' || s === '已完成') return '已完成';
      if (s === '审批中' || s === '已批准') return '处理中';
      return '待处理';
    });
    const oobMap = countBy(dcimState.oobTasks, t => {
      const s = t.status || '';
      if (s === '成功' || s === '已完成') return '已完成';
      if (s === '执行中') return '处理中';
      return '待处理';
    });
    return {
      grid: { ...CHART_GRID, bottom: 28, top: 30 },
      tooltip: { trigger: 'axis', ...baseTooltip(c) },
      legend: { top: 0, right: 0, itemWidth: 10, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
      xAxis: categoryAxis(c, stages),
      yAxis: valueAxis(c, '单'),
      series: [
        {
          name: '变更单',
          type: 'bar',
          barWidth: 18,
          itemStyle: { color: seriesColors[2], borderRadius: [4, 4, 0, 0] },
          data: stages.map(s => changeMap.get(s) || 0)
        },
        {
          name: '带外任务',
          type: 'bar',
          barWidth: 18,
          itemStyle: { color: seriesColors[4], borderRadius: [4, 4, 0, 0] },
          data: stages.map(s => oobMap.get(s) || 0)
        }
      ]
    };
  });

  const dutyOption = computed<EChartsOption>(() => {
    const map = countBy(dcimState.dutyRosters, d => d.shift || '未标注班次');
    return hbar(colors.value, sortedSlices(map, 6), { unit: ' 班' });
  });

  return { changeStatusOption, closureOption, dutyOption };
}
