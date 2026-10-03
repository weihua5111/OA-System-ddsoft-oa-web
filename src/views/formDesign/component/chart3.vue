<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NIcon, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';
import {
  CategoryScale,
  Chart,
  Tooltip as ChartTooltip,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement
} from 'chart.js';

const props = withDefaults(defineProps<Props>(), {
  mapAccumulate: () => [],
  chartObj: () => ({})
});

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, ChartTooltip, Legend, Filler);

defineOptions({ name: 'ChartTrend' });

interface DataItem {
  month: string;
  本年累计: number;
  本年当期: number;
  同比: number;
  环比: number;
}

interface Props {
  mapAccumulate: DataItem[];
  chartObj: {
    documentsPrompt?: string;
  };
}

const lineChart = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart | null = null;

const chartData = computed(() => {
  if (!props.mapAccumulate || props.mapAccumulate.length === 0) {
    return {
      labels: [],
      datasets: []
    };
  }

  const labels = props.mapAccumulate.map(item => item.month);
  const datasets = [
    {
      label: '同比',
      data: props.mapAccumulate.map(item => item['同比']),
      borderColor: '#1890ff',
      backgroundColor: 'rgba(24, 144, 255, 0.1)',
      fill: true,
      tension: 0.4
    },
    {
      label: '环比',
      data: props.mapAccumulate.map(item => item['环比']),
      borderColor: '#52c41a',
      backgroundColor: 'rgba(82, 196, 26, 0.1)',
      fill: true,
      tension: 0.4
    },
    {
      label: '本年当期',
      data: props.mapAccumulate.map(item => item['本年当期']),
      borderColor: '#faad14',
      backgroundColor: 'rgba(250, 173, 20, 0.1)',
      fill: true,
      tension: 0.4
    },
    {
      label: '本年累计',
      data: props.mapAccumulate.map(item => item['本年累计']),
      borderColor: '#722ed1',
      backgroundColor: 'rgba(114, 46, 209, 0.1)',
      fill: true,
      tension: 0.4
    }
  ];

  return { labels, datasets };
});

function initChart() {
  if (!lineChart.value) return;

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  chartInstance = new Chart(lineChart.value, {
    type: 'line',
    data: chartData.value,
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom'
        },
        tooltip: {
          mode: 'index',
          intersect: false
        }
      },
      scales: {
        y: {
          beginAtZero: true
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }
  });
}

function updateChart() {
  if (!chartInstance) {
    initChart();
    return;
  }
  chartInstance.data = chartData.value;
  chartInstance.update();
}

onMounted(() => {
  nextTick(() => {
    if (props.mapAccumulate && props.mapAccumulate.length > 0) {
      initChart();
    }
  });
});

onBeforeUnmount(() => {
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
});

watch(
  () => props.mapAccumulate,
  () => {
    nextTick(() => {
      updateChart();
    });
  },
  { deep: true }
);
</script>

<template>
  <div>
    <div class="chart-header">
      <span class="header-title">趋势分析</span>
      <NTooltip placement="right">
        <template #trigger>
          <NIcon v-if="chartObj.documentsPrompt" class="cursor-pointer" aria-hidden="true">
            <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
          </NIcon>
        </template>
        {{ chartObj.documentsPrompt }}
      </NTooltip>
      <div class="header-right"></div>
    </div>
    <div class="chart-content">
      <canvas ref="lineChart"></canvas>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chart-header {
  background: #fff;
  border-radius: 12px 12px 0 0;
  padding: 13px 26px;
  line-height: 21px;
  display: flex;
  align-items: center;
  gap: 8px;
  .header-title {
    font-size: 18px;
    font-weight: 500;
  }
  .cursor-pointer {
    cursor: pointer;
    margin-left: 10px;
  }
  .header-right {
    margin-left: auto;
  }
}
.chart-content {
  background: #fff;
  border-radius: 0 0 12px 12px;
  height: 300px;
  padding: 16px;
  canvas {
    width: 100% !important;
    height: 100% !important;
  }
}
</style>
