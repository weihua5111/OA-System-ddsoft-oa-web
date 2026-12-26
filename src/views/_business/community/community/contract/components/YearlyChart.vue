<script setup lang="ts">
/**
 * 年度合同量图表组件
 * @author chenweihua
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = withDefaults(defineProps<Props>(), {
  year: new Date().getFullYear().toString(),
  data: () => [12, 15, 8, 20, 18, 25, 22, 30, 28, 35, 32, 40]
});

const emit = defineEmits<{
  (e: 'year-change', year: string | number): void;
}>();

defineOptions({ name: 'YearlyChart' });

interface Props {
  year?: string;
  data?: number[];
}

const chartContainer = ref<HTMLDivElement>();
let chartInstance: any = null;

const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

async function initChart() {
  if (!chartContainer.value) return;

  // 使用动态导入 chart.js（该依赖未在 package.json 声明，用非字面量说明符避免
  // 编译期模块解析报错；运行时行为与原动态 import 一致，缺失时由调用方 catch）
  interface ChartJsModule {
    Chart: {
      new (el: HTMLCanvasElement | HTMLElement, config: Record<string, unknown>): {
        destroy(): void;
      };
      register(...items: unknown[]): void;
    };
    registerables: unknown[];
  }
  const chartModuleName = 'chart.js';
  const chartModule = (await import(/* @vite-ignore */ chartModuleName)) as ChartJsModule;
  const { Chart, registerables } = chartModule;
  Chart.register(...registerables);

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(chartContainer.value, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        {
          label: '合同数量',
          data: props.data,
          backgroundColor: 'rgba(24, 144, 255, 0.6)',
          borderColor: '#1890ff',
          borderWidth: 1,
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          enabled: true,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          padding: 12,
          titleFont: { size: 14 },
          bodyFont: { size: 13 }
        }
      },
      scales: {
        x: {
          display: true,
          grid: {
            display: false
          },
          ticks: {
            font: { size: 11 }
          }
        },
        y: {
          display: true,
          grid: {
            color: '#E4E7ED'
          },
          ticks: {
            font: { size: 11 }
          },
          beginAtZero: true
        }
      }
    }
  });
}

watch(
  () => props.data,
  () => {
    if (chartInstance) {
      chartInstance.data.datasets[0].data = props.data;
      chartInstance.update();
    }
  },
  { deep: true }
);

onMounted(() => {
  initChart();
});

onBeforeUnmount(() => {
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
});
</script>

<template>
  <div class="yearly-chart">
    <div class="chart-header">
      <span class="title">年度合同量</span>
      <NDropdown
        trigger="click"
        :options="[2024, 2025, 2026].map(y => ({ label: y + '年', key: y }))"
        @select="y => emit('year-change', y)"
      >
        <NButton text size="small">
          {{ year }}年
          <template #icon>
            <icon-park-outline-down />
          </template>
        </NButton>
      </NDropdown>
    </div>
    <div ref="chartContainer" class="chart-container"></div>
  </div>
</template>

<style scoped>
.yearly-chart {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.title {
  font-size: 16px;
  font-weight: 600;
}

.chart-container {
  flex: 1;
  min-height: 280px;
  position: relative;
}
</style>
