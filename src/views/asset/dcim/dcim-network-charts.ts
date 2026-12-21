// 网络与连接图表：端口使用率 / IP 段分布 / 拓扑节点状态，复用 F1 端点数据。
// 依赖：chart-theme、dcim-chart-kit、use-dcim-data。被依赖：DcimNetwork.vue。
// 约束：只统计已登记端口/IP/节点，不推断未接入设备的链路状态。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import { useChartColors } from '../components/chart-theme';
import { countBy, donut, gaugeBar, hbar, sortedSlices } from './dcim-chart-kit';
import { dcimState } from './use-dcim-data';

function portTone(name: string, c: { success: string; error: string; warning: string; text3: string }): string {
  if (name === '已连接') return c.success;
  if (name === '故障') return c.error;
  if (name === '空闲') return c.text3;
  return c.warning;
}

function nodeTone(name: string, c: { success: string; error: string; text3: string }): string {
  if (name === '在线') return c.success;
  if (name === '离线') return c.error;
  return c.text3;
}

export function useDcimNetworkCharts() {
  const colors = useChartColors();

  /** 端口使用率：已连接 + 故障都算占用，空闲为可用 */
  const portStatusOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const ports = dcimState.ports;
    const map = countBy(ports, p => p.status || '未标注');
    const slices = sortedSlices(map, 6).map(s => ({ ...s, color: portTone(s.name, c) }));
    return donut(c, slices, '口');
  });

  const portUseOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const ports = dcimState.ports;
    const used = ports.filter(p => p.status === '已连接' || p.status === '故障').length;
    const rate = ports.length ? Number(((used / ports.length) * 100).toFixed(1)) : 0;
    return gaugeBar(c, { value: rate, name: '端口占用率' });
  });

  /** IP 段分布：按 IP 的 subnetId 关联网段 CIDR，未关联归入「未归属网段」 */
  const ipSegmentOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.ips, ip => {
      const subnet = dcimState.subnets.find(s => s.id === ip.subnetId);
      return subnet?.subnetCidr || '未归属网段';
    });
    return hbar(c, sortedSlices(map, 8), { unit: ' 个' });
  });

  const topoOption = computed<EChartsOption>(() => {
    const c = colors.value;
    const map = countBy(dcimState.topoNodes, n => n.status || '未标注');
    const slices = sortedSlices(map, 6).map(s => ({ ...s, color: nodeTone(s.name, c) }));
    return donut(c, slices, '节点');
  });

  return { portStatusOption, portUseOption, ipSegmentOption, topoOption };
}
