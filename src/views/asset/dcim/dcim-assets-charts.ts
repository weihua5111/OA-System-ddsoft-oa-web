// 资产台账图表：全生命周期状态分布 + 品类/机柜分布，全部由已登记台账派生。
// 依赖：chart-theme、dcim-chart-kit、dcim-model、use-dcim-data。被依赖：DcimAssets.vue。
// 约束：生命周期只统计有 toStatus 留痕的事件，不把当前状态伪装成历史轨迹。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { useChartColors } from '../components/chart-theme';
import { DEVICE_STATUS_TONE } from './dcim-model';
import { countBy, donut, hbar, sortedSlices, toneColor } from './dcim-chart-kit';
import { dcimState } from './use-dcim-data';

export function useDcimAssetsCharts() {
  const colors = useChartColors();

  /** 生命周期留痕：按流转目标状态聚合，无留痕时为空态 */
  const lifecycleOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.lifecycle, e => e.toStatus || '未标注');
    return hbar(
      c,
      sortedSlices(map, 8).map(s => ({ ...s, color: toneColor(c, DEVICE_STATUS_TONE[s.name]) })),
      { unit: ' 次' }
    );
  });

  /** 当前状态分布：在册设备快照，不等于生命周期次数 */
  const statusOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.devices, d => d.status || '未填写');
    return donut(
      c,
      sortedSlices(map, 8).map(s => ({ ...s, color: toneColor(c, DEVICE_STATUS_TONE[s.name]) })),
      '台'
    );
  });

  const categoryOption = computed<EChartsOption>(() => {
    const map = countBy(dcimState.devices, d => d.category || '未分类');
    return hbar(colors.value, sortedSlices(map, 8), { unit: ' 台' });
  });

  const rackOption = computed<EChartsOption>(() => {
    const map = countBy(
      dcimState.devices.filter(d => d.rackId),
      d => d.rackId || '未上架'
    );
    const rows = sortedSlices(map, 8).map(s => {
      const rack = dcimState.racks.find(r => r.id === s.name);
      return { ...s, name: rack?.rackCode || s.name };
    });
    return hbar(colors.value, rows, { unit: ' 台' });
  });

  return { lifecycleOption, statusOption, categoryOption, rackOption };
}
