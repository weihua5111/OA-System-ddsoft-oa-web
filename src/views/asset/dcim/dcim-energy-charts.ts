// 能效图表：PUE / 负载率趋势 + 碳排序列 + 机柜能耗排行。
// 依赖：chart-theme、dcim-chart-kit、use-dcim-data。被依赖：DcimEnergy.vue。
// 约束：负载率统一归一到百分数（演示种子 0~1、后台表单 0~100），空值断线不补零。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { useChartColors } from '../components/chart-theme';
import { hbar, multiLine, percentOf } from './dcim-chart-kit';
import { dcimState } from './use-dcim-data';

export function useDcimEnergyCharts() {
  const colors = useChartColors();

  const sorted = computed(() =>
    [...dcimState.energyMetrics].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
  );

  const trendOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const list = sorted.value;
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
            name: '负载率 %',
            color: c.warning,
            axis: 1,
            data: list.map(r => percentOf(r.loadRate))
          }
        ],
        names: ['PUE', '负载率 %']
      }
    );
  });

  const carbonOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const list = sorted.value;
    return hbar(
      c,
      list.map(r => ({
        name: r.date || '未标注',
        value: r.carbon === null || r.carbon === undefined ? 0 : Number(r.carbon),
        color: c.info
      })),
      { unit: ' kg' }
    );
  });

  /** 机柜能耗排行：按已登记机柜碳排求和，无 rackId 的记录不计入排行 */
  const rackRankOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = new Map<string, number>();
    dcimState.energyMetrics.forEach(r => {
      if (!r.rackId || r.carbon === null || r.carbon === undefined) return;
      map.set(r.rackId, (map.get(r.rackId) || 0) + Number(r.carbon));
    });
    const rows = [...map.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id, value]) => ({
        name: dcimState.racks.find(r => r.id === id)?.rackCode || id,
        value: Number(value.toFixed(1)),
        color: c.primary
      }));
    return hbar(c, rows, { unit: ' kg' });
  });

  return { trendOption, carbonOption, rackRankOption, sorted };
}
