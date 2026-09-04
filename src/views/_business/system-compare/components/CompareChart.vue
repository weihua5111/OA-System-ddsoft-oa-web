<script setup lang="ts">
/**
 * 对比图表组件 - CompareChart
 *
 * 功能：多系统性能指标对比图表展示（柱状图、雷达图）
 *
 * 技术栈：Vue 3 Composition API + ECharts
 */
import { defineOptions } from 'vue';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { NCard, NSpin } from 'naive-ui';

import type { EChartsOption, TooltipComponentFormatterCallbackParameters } from 'echarts';
import * as echarts from 'echarts';
import type { SystemMetrics, AlertThreshold } from '@/service/api/system-compare';

defineOptions({ name: 'CompareChart' });

// Props
interface Props {
  /** 系统列表 */
  systems: SystemMetrics[];
  /** 图表类型 */
  chartType?: 'bar' | 'radar';
  /** 告警阈值 */
  thresholds?: AlertThreshold[];
}

const props = withDefaults(defineProps<Props>(), {
  systems: () => [],
  chartType: 'bar',
  thresholds: () => []
});

// Emits
const emit = defineEmits<{
  (e: 'chart-ready'): void;
}>();

// ==================== 常量 ====================
// 图表颜色
const CHART_COLORS = [
  '#1890ff', // 蓝色
  '#52c41a', // 绿色
  '#faad14', // 橙色
  '#f5222d'  // 红色
];

// 雷达图指示器
const RADAR_INDICATORS = [
  { name: 'CPU使用率', max: 100 },
  { name: '内存使用率', max: 100 },
  { name: '磁盘使用率', max: 100 },
  { name: '响应时间', max: 5000 },
  { name: '并发连接', max: 200 }
];

// ==================== 状态 ====================
const chartRef = ref<HTMLDivElement | null>(null);
const loading = ref(false);

let chartInstance: echarts.ECharts | null = null;

// ==================== 计算属性 ====================

/** 柱状图数据 */
const barChartData = computed(() => {
  const metrics = ['cpuUsage', 'memoryUsage', 'diskUsage', 'responseTime', 'connections'] as const;
  const labels: Record<string, string> = {
    cpuUsage: 'CPU使用率',
    memoryUsage: '内存使用率',
    diskUsage: '磁盘使用率',
    responseTime: '响应时间',
    connections: '并发连接'
  };
  const units: Record<string, string> = {
    cpuUsage: '%',
    memoryUsage: '%',
    diskUsage: '%',
    responseTime: 'ms',
    connections: ''
  };

  return {
    categories: metrics.map(m => labels[m]),
    series: props.systems.map((system, index) => ({
      name: system.systemName,
      data: metrics.map(m => system[m]),
      color: CHART_COLORS[index % CHART_COLORS.length]
    })),
    units
  };
});

/** 雷达图数据 */
const radarChartData = computed(() => {
  return {
    indicators: RADAR_INDICATORS,
    series: props.systems.map((system, index) => ({
      name: system.systemName,
      value: [
        system.cpuUsage,
        system.memoryUsage,
        system.diskUsage,
        system.responseTime,
        system.connections
      ],
      color: CHART_COLORS[index % CHART_COLORS.length]
    }))
  };
});

/** 当前图表选项 */
const currentChartOption = computed<EChartsOption>(() => {
  if (props.chartType === 'radar') {
    return getRadarOption();
  }
  return getBarOption();
});

// ==================== 方法 ====================

/** 获取柱状图配置 */
function getBarOption(): EChartsOption {
  const data = barChartData.value;

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: TooltipComponentFormatterCallbackParameters[]) => {
        if (!Array.isArray(params) || params.length === 0) return '';
        const metric = params[0].name;
        let result = `<strong>${metric}</strong><br/>`;
        params.forEach((item) => {
          const unit = data.units[item.seriesName] || '';
          result += `${item.marker} ${item.seriesName}: ${item.value}${unit}<br/>`;
        });
        return result;
      }
    },
    legend: {
      data: props.systems.map(s => s.systemName),
      bottom: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: data.categories,
      axisLabel: {
        interval: 0,
        rotate: 0,
        fontSize: 12
      }
    },
    yAxis: {
      type: 'value',
      name: '',
      splitLine: {
        lineStyle: { type: 'dashed', color: '#e8e8e8' }
      }
    },
    series: data.series.map((s, index) => ({
      name: s.name,
      type: 'bar',
      barWidth: '20%',
      itemStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: s.color },
          { offset: 1, color: adjustColorOpacity(s.color, 0.6) }
        ]),
        borderRadius: [4, 4, 0, 0]
      },
      data: s.data,
      emphasis: {
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: adjustColorOpacity(s.color, 0.2) },
            { offset: 1, color: adjustColorOpacity(s.color, 0.1) }
          ])
        }
      }
    }))
  };
}

/** 获取雷达图配置 */
function getRadarOption(): EChartsOption {
  const data = radarChartData.value;

  return {
    tooltip: {
      trigger: 'item',
      formatter: (params: TooltipComponentFormatterCallbackParameters) => {
        const values = params.value || [];
        let result = `<strong>${params.name}</strong><br/>`;
        values.forEach((v: number, i: number) => {
          result += `${RADAR_INDICATORS[i].name}: ${v}<br/>`;
        });
        return result;
      }
    },
    legend: {
      data: props.systems.map(s => s.systemName),
      bottom: 0
    },
    radar: {
      indicator: data.indicators,
      center: ['50%', '45%'],
      radius: '60%',
      splitNumber: 4,
      splitLine: {
        lineStyle: { color: '#e8e8e8' }
      },
      splitArea: {
        areaStyle: { color: ['#fff', '#fafafa'] }
      },
      axisLine: {
        lineStyle: { color: '#ddd' }
      }
    },
    series: [
      {
        type: 'radar',
        data: data.series.map(s => ({
          value: s.value,
          name: s.name,
          lineStyle: { color: s.color, width: 2 },
          areaStyle: { color: adjustColorOpacity(s.color, 0.3) },
          itemStyle: { color: s.color },
          emphasis: {
            lineStyle: { width: 3 },
            areaStyle: { color: adjustColorOpacity(s.color, 0.5) }
          }
        }))
      }
    ]
  };
}

/** 调整颜色透明度 */
function adjustColorOpacity(color: string, opacity: number): string {
  // 处理hex颜色
  if (color.startsWith('#')) {
    const r = parseInt(color.slice(1, 3), 16);
    const g = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;
  }
  return color;
}

/** 初始化图表 */
function initChart() {
  if (!chartRef.value) return;

  if (chartInstance) {
    chartInstance.dispose();
  }

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

/** 更新图表 */
function updateChart() {
  if (!chartInstance) return;

  const option = currentChartOption.value;
  chartInstance.setOption(option, true);
}

/** 刷新图表 */
function refreshChart() {
  updateChart();
}

/** 图表窗口响应 */
function handleResize() {
  chartInstance?.resize();
}

/** 导出图表为图片 */
async function exportChartImage(): Promise<string | null> {
  if (!chartInstance) return null;
  return chartInstance.getDataURL({
    type: 'png',
    pixelRatio: 2,
    backgroundColor: '#fff'
  });
}

// ==================== 监听 ====================

watch(() => props.systems, () => {
  updateChart();
}, { deep: true });

watch(() => props.chartType, () => {
  updateChart();
});

// ==================== 生命周期 ====================

onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
  emit('chart-ready');
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  chartInstance?.dispose();
});

// ==================== 暴露 ====================

defineExpose({
  refreshChart,
  exportChartImage
});
</script>

<template>
  <div class="compare-chart">
    <NCard title="性能指标对比" size="small">
      <template #header-extra>
        <div class="chart-info">
          <span v-if="systems.length > 0" class="system-count">
            共 {{ systems.length }} 个系统
          </span>
        </div>
      </template>

      <NSpin :show="loading">
        <div
          v-if="systems.length >= 2"
          ref="chartRef"
          class="chart-container"
        />
        <div v-else class="chart-placeholder">
          <span>请至少选择2个系统以显示对比图表</span>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.compare-chart {
  width: 100%;
}

.chart-container {
  width: 100%;
  height: 400px;
}

.chart-placeholder {
  width: 100%;
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 14px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.chart-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.system-count {
  font-size: 12px;
  color: #666;
}
</style>
