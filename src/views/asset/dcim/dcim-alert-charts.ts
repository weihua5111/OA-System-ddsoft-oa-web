// 告警中心图表：按真实登记时间聚合的趋势与级别分布，不补采样点、不伪造历史。
// 依赖：chart-theme、dcim-chart-kit、dcim-model、asset 类型。被依赖：DcimAlerts.vue。
import { type ComputedRef, computed } from 'vue';
import type { EChartsOption } from 'echarts';
import type { DcimAlertEventVO } from '@/types/api/asset';
import { useChartColors } from '../components/chart-theme';
import { ALERT_LEVEL_TONE } from './dcim-model';
import { dayKey, donut, multiLine, toneColor } from './dcim-chart-kit';

export function useDcimAlertCharts(alerts: ComputedRef<DcimAlertEventVO[]>) {
  const colors = useChartColors();

  /** 按触发日期聚合：日期取自告警登记字段，无日期归入「未标注时间」 */
  const trendOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = alerts.value;
    const days = [...new Set(rows.map(a => dayKey(a.triggerTime)))].sort((a, b) => a.localeCompare(b));
    const labels = days.filter(d => d !== '未标注时间').concat(days.includes('未标注时间') ? ['未标注时间'] : []);
    return multiLine(c, labels, {
      series: [
        {
          name: '告警量',
          color: c.primary,
          data: labels.map(d => rows.filter(a => dayKey(a.triggerTime) === d).length)
        },
        {
          name: '活动量',
          color: c.error,
          data: labels.map(d => rows.filter(a => dayKey(a.triggerTime) === d && a.status !== '已关闭').length)
        }
      ],
      names: ['条', '条']
    });
  });

  const levelOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const rows = alerts.value;
    const levels = ['紧急', '重要', '次要', '提示'];
    const slices = levels
      .map(level => ({
        name: level,
        value: rows.filter(a => a.level === level).length,
        color: toneColor(c, ALERT_LEVEL_TONE[level])
      }))
      .filter(s => s.value > 0);
    const others = rows.filter(a => !levels.includes(a.level || '')).length;
    if (others) slices.push({ name: '其他', value: others, color: c.text3 });
    return donut(c, slices, '条');
  });

  return { trendOption, levelOption };
}
