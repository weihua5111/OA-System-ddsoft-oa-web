<script setup lang="ts">
/**
 * 销售漏斗图组件
 * @author chenweihua
 * @date 2026-04-23
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NEmpty } from 'naive-ui';
import * as echarts from 'echarts/core';
import { FunnelChart } from 'echarts/charts';
import { TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
// 20261123-chenweihua：深色适配——tooltip 与漏斗分段描边跟随主系统明暗模式
import { useThemeStore } from '@/store/modules/theme';
import type { CrmSalesFunnel } from '../../types';

const props = withDefaults(defineProps<Props>(), {
  loading: false
});

echarts.use([FunnelChart, TooltipComponent, CanvasRenderer]);

interface Props {
  data: CrmSalesFunnel[];
  loading?: boolean;
}

defineOptions({ name: 'SalesFunnelChart' });

const themeStore = useThemeStore();

const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;
let resizeObserver: ResizeObserver | null = null;

const funnelColors = ['#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899'];

function initChart() {
  if (!chartRef.value) return;

  // Ensure DOM has actual dimensions before init
  const { clientWidth, clientHeight } = chartRef.value;
  if (clientWidth === 0 || clientHeight === 0) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();

  resizeObserver = new ResizeObserver(() => {
    chartInstance?.resize();
  });
  resizeObserver.observe(chartRef.value);
}

function updateChart() {
  if (!chartInstance) return;

  // 20261123-chenweihua：深色下 tooltip 换深底浅字；分段描边用暗色卡片底（#18181c），
  // 避免白色描边在暗色卡片上形成刺眼的亮缝
  const dark = themeStore.darkMode;
  const option = {
    tooltip: {
      trigger: 'item',
      backgroundColor: dark ? 'rgba(44, 44, 46, 0.95)' : 'rgba(255, 255, 255, 0.95)',
      borderColor: dark ? 'rgba(255, 255, 255, 0.14)' : '#e2e8f0',
      textStyle: { color: dark ? '#e5e5ea' : '#334155' },
      formatter: (params: any) => {
        const item = props.data[params.dataIndex];
        return `${params.name}<br/>数量: ${item.count}个<br/>转化率: ${item.conversionRate}%`;
      }
    },
    color: funnelColors,
    series: [
      {
        name: '销售漏斗',
        type: 'funnel',
        left: '5%',
        top: 20,
        bottom: 20,
        width: '96%',
        min: 0,
        max: props.data[0]?.count || 100,
        minSize: '15%',
        maxSize: '100%',
        sort: 'none',
        gap: 3,
        label: {
          show: true,
          position: 'inside',
          formatter: (params: any) => {
            return `${params.name}\n${params.value}个`;
          },
          fontSize: 12,
          color: '#fff',
          fontWeight: 500
        },
        labelLine: {
          show: false
        },
        itemStyle: {
          borderColor: dark ? '#18181c' : '#fff',
          borderWidth: 2
        },
        emphasis: {
          label: {
            fontSize: 14
          }
        },
        data: props.data.map(item => ({
          name: item.stageName,
          value: item.count
        }))
      }
    ]
  };

  chartInstance.setOption(option, true);
}

function resizeChart() {
  chartInstance?.resize();
}

onMounted(() => {
  nextTick(() => {
    // Delay to ensure parent container has laid out and DOM has dimensions
    setTimeout(() => initChart(), 50);
  });
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  chartInstance?.dispose();
  chartInstance = null;
  resizeObserver = null;
});

// 20261123-chenweihua：明暗切换时重绘 tooltip / 描边配色（无需重建实例）
watch(
  () => themeStore.darkMode,
  () => updateChart()
);

watch(
  () => props.data,
  () => {
    nextTick(() => {
      if (chartInstance) {
        updateChart();
        resizeChart();
      } else {
        initChart();
      }
    });
  },
  { deep: true }
);
</script>

<template>
  <!--
    20261123-chenweihua：高度改为撑满父容器（漏斗卡片内容区）。
    原固定 380px 超出卡片可用高度，canvas 溢出盖到下方卡片上；
    改为 h-full 后随卡片尺寸自适应，配合 ResizeObserver 任意屏宽正常渲染
  -->
  <div class="h-full overflow-hidden">
    <div v-if="!data.length" class="h-full flex items-center justify-center">
      <NEmpty description="暂无数据" size="small" />
    </div>
    <div ref="chartRef" class="h-full w-full" :style="{ display: data.length ? 'block' : 'none' }"></div>
  </div>
</template>
