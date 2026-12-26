<script setup lang="ts">
/**
 * FlowChart - 流程统计图表组件
 * 使用 ECharts 进行数据可视化
 *
 * 支持图表类型:
 * - bar: 柱状图
 * - line: 折线图
 * - pie: 饼图
 * - radar: 雷达图
 */
import { defineOptions } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { EChartsOption } from 'echarts';
import * as echarts from '@/utils/echarts';

const props = withDefaults(defineProps<Props>(), {
  type: 'bar',
  title: '',
  width: '100%',
  height: '300px',
  showLegend: true,
  showTooltip: true,
  responsive: true,
  color: () => [
    '#5470C6',
    '#91CC75',
    '#FAC858',
    '#EE6666',
    '#73C0DE',
    '#3BA272',
    '#FC8452',
    '#9A60B4',
    '#EA7CCC',
    '#73C0DE'
  ]
});

const emit = defineEmits<{
  (e: 'click', item: ChartDataItem, index: number): void;
  (e: 'ready', chart: echarts.ECharts): void;
}>();

defineOptions({ name: 'FlowChart' });

interface ChartDataItem {
  name: string;
  value: number | string;
  itemStyle?: Record<string, any>;
}

interface Props {
  /** 图表数据 */
  data: ChartDataItem[];
  /** 图表类型 */
  type?: 'bar' | 'line' | 'pie' | 'radar';
  /** 图表标题 */
  title?: string;
  /** 宽度 */
  width?: string;
  /** 高度 */
  height?: string;
  /** 是否显示图例 */
  showLegend?: boolean;
  /** 是否显示tooltip */
  showTooltip?: boolean;
  /** 是否响应式 */
  responsive?: boolean;
  /** 主题颜色 */
  color?: string[];
}

const chartRef = ref<HTMLDivElement>();
const chartInstance = ref<echarts.ECharts | null>(null);

// 默认颜色配置
const defaultColors = [
  '#5470C6',
  '#91CC75',
  '#FAC858',
  '#EE6666',
  '#73C0DE',
  '#3BA272',
  '#FC8452',
  '#9A60B4',
  '#EA7CCC'
];

/** 生成图表配置 */
function getChartOption(): EChartsOption {
  const { data, type, title, showLegend, showTooltip } = props;

  if (!data || data.length === 0) {
    return {};
  }

  const baseOption: EChartsOption = {
    color: props.color.length > 0 ? props.color : defaultColors,
    title: title
      ? {
          text: title,
          left: 'center',
          textStyle: { fontSize: 16, fontWeight: 'bold' }
        }
      : undefined,
    tooltip: showTooltip
      ? {
          trigger: type === 'pie' ? 'item' : 'axis',
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          borderColor: '#e0e0e0',
          borderWidth: 1,
          textStyle: { color: '#333' },
          extraCssText: 'box-shadow: 0 2px 8px rgba(0,0,0,0.15);'
        }
      : undefined,
    legend: showLegend
      ? {
          bottom: 10,
          left: 'center',
          type: 'scroll'
        }
      : undefined,
    grid: {
      left: '3%',
      right: '4%',
      bottom: showLegend ? '15%' : '3%',
      top: title ? '50px' : '3%',
      containLabel: true
    }
  };

  switch (type) {
    case 'bar':
      return {
        ...baseOption,
        xAxis: {
          type: 'category',
          data: data.map(item => item.name),
          axisLabel: { rotate: 0, interval: 'auto' },
          axisLine: { lineStyle: { color: '#e0e0e0' } }
        },
        yAxis: {
          type: 'value',
          axisLine: { lineStyle: { color: '#e0e0e0' } },
          splitLine: { lineStyle: { color: '#f0f0f0' } }
        },
        series: [
          {
            type: 'bar',
            data: data.map(item => ({
              value: item.value,
              itemStyle: item.itemStyle || {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: props.color[0] || '#5470C6' },
                  { offset: 1, color: `${props.color[0] || '#5470C6'}80` }
                ])
              }
            })),
            barWidth: '60%',
            itemStyle: { borderRadius: [4, 4, 0, 0] },
            emphasis: {
              itemStyle: {
                shadowBlur: 10,
                shadowColor: 'rgba(0, 0, 0, 0.2)'
              }
            }
          }
        ]
      };

    case 'line':
      return {
        ...baseOption,
        xAxis: {
          type: 'category',
          data: data.map(item => item.name),
          boundaryGap: false,
          axisLine: { lineStyle: { color: '#e0e0e0' } }
        },
        yAxis: {
          type: 'value',
          axisLine: { lineStyle: { color: '#e0e0e0' } },
          splitLine: { lineStyle: { color: '#f0f0f0' } }
        },
        series: [
          {
            type: 'line',
            data: data.map(item => item.value),
            smooth: true,
            symbol: 'circle',
            symbolSize: 8,
            lineStyle: { width: 3 },
            emphasis: {
              focus: 'series',
              itemStyle: {
                borderWidth: 2,
                shadowBlur: 10
              }
            },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: `${props.color[0] || '#5470C6'}60` },
                { offset: 1, color: `${props.color[0] || '#5470C6'}10` }
              ])
            }
          }
        ]
      };

    case 'pie':
      return {
        ...baseOption,
        series: [
          {
            type: 'pie',
            radius: ['40%', '70%'],
            center: ['50%', '50%'],
            avoidLabelOverlap: true,
            itemStyle: {
              borderRadius: 8,
              borderColor: '#fff',
              borderWidth: 2
            },
            label: {
              show: true,
              formatter: '{b}: {c} ({d}%)',
              fontSize: 12
            },
            emphasis: {
              label: {
                show: true,
                fontSize: 14,
                fontWeight: 'bold'
              },
              itemStyle: {
                shadowBlur: 10,
                shadowColor: 'rgba(0, 0, 0, 0.3)'
              }
            },
            data: data.map((item, index) => ({
              name: item.name,
              value: item.value,
              itemStyle: {
                color: props.color[index % props.color.length] || defaultColors[index % defaultColors.length]
              }
            }))
          }
          // echarts 聚合 option 对 pie 元组字段（radius/center）与联合 series 的字面量推断较严，
          // 运行时配置不变，仅在返回边界断言为 EChartsOption 的 series 类型
        ] as unknown as EChartsOption['series']
      };

    case 'radar':
      const maxValues = data.map(() => Math.max(...data.map(d => Number(d.value))));
      return {
        ...baseOption,
        radar: {
          indicator: data.map((item, index) => ({
            name: item.name,
            max: maxValues[index] * 1.2
          })),
          center: ['50%', '55%'],
          radius: '65%',
          axisName: { color: '#666' }
        },
        series: [
          {
            type: 'radar',
            data: [
              {
                value: data.map(item => item.value),
                name: title || '数据',
                lineStyle: { width: 2 },
                areaStyle: { opacity: 0.3 },
                emphasis: {
                  lineStyle: { width: 3 },
                  areaStyle: { opacity: 0.5 }
                }
              }
            ]
          }
        ]
      };

    default:
      return baseOption;
  }
}

/** 初始化图表 */
function initChart() {
  if (!chartRef.value) return;

  chartInstance.value = echarts.init(chartRef.value);
  chartInstance.value.setOption(getChartOption());

  chartInstance.value.on('click', (params: any) => {
    // 修复原实现引用了不存在的局部 data（点击时会 ReferenceError），数据实际来自 props.data
    const index = props.data.findIndex(item => item.name === params.name);
    if (index !== -1) {
      emit('click', props.data[index], index);
    }
  });

  // @/utils/echarts 的 init 返回 core EChartsType，与 emit 声明的完整包 ECharts 名义类型不同，边界断言
  emit('ready', chartInstance.value as unknown as echarts.ECharts);
}

/** 更新图表 */
function updateChart() {
  if (chartInstance.value) {
    chartInstance.value.setOption(getChartOption(), true);
  }
}

/** 响应窗口大小变化 */
function handleResize() {
  if (chartInstance.value && props.responsive) {
    chartInstance.value.resize();
  }
}

onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  if (chartInstance.value) {
    chartInstance.value.dispose();
    chartInstance.value = null;
  }
});

watch(() => props.data, updateChart, { deep: true });
watch(() => props.type, updateChart);
watch(() => props.title, updateChart);

defineExpose({
  getChartInstance: () => chartInstance.value,
  resize: handleResize,
  setOption: (option: EChartsOption) => chartInstance.value?.setOption(option)
});
</script>

<template>
  <div ref="chartRef" class="flow-chart" :style="{ width, height }" />
</template>

<style scoped>
.flow-chart {
  min-width: 200px;
  min-height: 200px;
}
</style>
