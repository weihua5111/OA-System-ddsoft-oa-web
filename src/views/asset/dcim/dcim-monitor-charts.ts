// 动环监控图表：点位状态 / 类型分布 / 登记值快照；不画伪造的实时曲线。
// 依赖：chart-theme、dcim-chart-kit、dcim-model、use-dcim-data。被依赖：DcimMonitor.vue。
// 约束：数值只从 point.value 文本取首个数，且标注「登记值」；无数字的待接入点不参与数值图。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { useChartColors } from '../components/chart-theme';
import { MONITOR_STATUS_TONE } from './dcim-model';
import { countBy, donut, hbar, numberInText, sortedSlices, toneColor } from './dcim-chart-kit';
import { dcimState } from './use-dcim-data';

export function useDcimMonitorCharts() {
  const colors = useChartColors();

  const statusOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.monitorPoints, p => p.status || '离线');
    return donut(
      c,
      sortedSlices(map, 6).map(s => ({ ...s, color: toneColor(c, MONITOR_STATUS_TONE[s.name]) })),
      '点'
    );
  });

  const typeOption = computed<EChartsOption>(() => {
    const map = countBy(dcimState.monitorPoints, p => p.type || '其他');
    return hbar(colors.value, sortedSlices(map, 8), { unit: ' 点' });
  });

  /** 登记值快照：仅展示能从登记文本解析出数字的点位，不按时间连线 */
  const valueOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = dcimState.monitorPoints
      .map(p => {
        const unit = String(p.value || '').match(/(℃|%|A|kW|V)/)?.[0] || '';
        return {
          name: `${p.pointName || '未命名点位'}${unit ? `（${unit}）` : ''}`,
          value: numberInText(p.value)
        };
      })
      .filter((r): r is { name: string; value: number } => r.value !== null)
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
    return hbar(
      c,
      rows.map(r => ({ ...r, color: c.primary })),
      { unit: '' }
    );
  });

  return { statusOption, typeOption, valueOption };
}
