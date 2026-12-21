// 安全合规图表：数据权限角色 / 双人复核结果 / 访客门禁状态。
// 依赖：chart-theme、dcim-chart-kit、dcim-model、use-dcim-data。被依赖：DcimSecurity.vue。
// 约束：只统计已登记记录；审批中/未到访不并入通过或已进入。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { useChartColors } from '../components/chart-theme';
import { ACCESS_TONE, APPROVAL_TONE, DUAL_STATUS_TONE } from './dcim-model';
import { countBy, donut, hbar, sortedSlices, toneColor } from './dcim-chart-kit';
import { dcimState } from './use-dcim-data';

export function useDcimSecurityCharts() {
  const colors = useChartColors();

  const permissionOption = computed<EChartsOption>(() => {
    const map = countBy(dcimState.permissions, p => p.role || '未标注角色');
    return hbar(colors.value, sortedSlices(map, 8), { unit: ' 项' });
  });

  const dualOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.dualControls, d => d.status || '待复核');
    return donut(
      c,
      sortedSlices(map, 6).map(s => ({ ...s, color: toneColor(c, DUAL_STATUS_TONE[s.name]) })),
      '次'
    );
  });

  const visitorOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.visitors, v => v.accessStatus || '未到访');
    return donut(
      c,
      sortedSlices(map, 6).map(s => ({ ...s, color: toneColor(c, ACCESS_TONE[s.name]) })),
      '人'
    );
  });

  const approvalOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.visitors, v => v.approvalStatus || '待审批');
    return hbar(
      c,
      sortedSlices(map, 6).map(s => ({ ...s, color: toneColor(c, APPROVAL_TONE[s.name]) })),
      { unit: ' 人' }
    );
  });

  return { permissionOption, dualOption, visitorOption, approvalOption };
}
