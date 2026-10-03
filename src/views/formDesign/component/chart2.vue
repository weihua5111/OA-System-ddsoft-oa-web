<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NIcon, NTooltip } from 'naive-ui';
import { InformationCircleOutline } from '@vicons/ionicons5';
import { ArcElement, Chart, DoughnutController, Tooltip } from 'chart.js';

const props = withDefaults(defineProps<Props>(), {
  chartObj: () => ({
    warningFieldValue: 0,
    dashboardDataMax: 100
  })
});

Chart.register(DoughnutController, ArcElement, Tooltip);

defineOptions({ name: 'ChartGauge' });

interface Props {
  chartObj: {
    warningFieldName?: string;
    warningPrompt?: string;
    warningFieldValue?: number | string;
    dashboardDataMax?: number;
    dashboardDataValue?: Array<{ max: number; color?: string }>;
    monthlyCumulative?: number | string;
    annualCumulative?: number | string;
  };
}

const gaugeChart = ref<HTMLCanvasElement | null>(null);
let chartInstance: Chart | null = null;

const color = ['#0086FA', '#FFBF00', '#20b160'];

function getProgressColor(progress: number): string {
  if (props.chartObj.dashboardDataValue && props.chartObj.dashboardDataValue.length > 0) {
    const maxValue = props.chartObj.dashboardDataMax || 100;
    for (const item of props.chartObj.dashboardDataValue) {
      if (progress * maxValue <= item.max) {
        return item.color || color[props.chartObj.dashboardDataValue!.indexOf(item) % color.length];
      }
    }
  }
  if (progress < 0.5) {
    return '#20b160';
  } else if (progress < 0.8) {
    return '#FFBF00';
  }
  return '#0086FA';
}

function initChart() {
  if (!gaugeChart.value) return;

  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }

  const maxValue = props.chartObj.dashboardDataMax || 100;
  const currentValue = Number(props.chartObj.warningFieldValue) || 0;
  const progress = Math.min(1, Math.max(0, currentValue / maxValue));
  const progressColor = getProgressColor(progress);

  chartInstance = new Chart(gaugeChart.value, {
    type: 'doughnut',
    data: {
      labels: ['进度', '背景'],
      datasets: [
        {
          data: [currentValue, Math.max(0, maxValue - currentValue)],
          backgroundColor: [progressColor, '#E8E8E8'],
          borderWidth: 0,
          hoverOffset: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '75%',
      rotation: -90,
      circumference: 180,
      plugins: {
        legend: { display: false },
        tooltip: { enabled: false }
      }
    }
  });
}

function updateChart() {
  if (!chartInstance) {
    initChart();
    return;
  }

  const maxValue = props.chartObj.dashboardDataMax || 100;
  const currentValue = Number(props.chartObj.warningFieldValue) || 0;
  const progressColor = getProgressColor(currentValue / maxValue);

  chartInstance.data.datasets[0].data = [currentValue, Math.max(0, maxValue - currentValue)];
  (chartInstance.data.datasets[0] as any).backgroundColor = [progressColor, '#E8E8E8'];
  chartInstance.update();
}

onMounted(() => {
  nextTick(() => {
    if (props.chartObj.dashboardDataMax) {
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
  () => props.chartObj,
  () => {
    nextTick(() => {
      if (props.chartObj.dashboardDataMax) {
        updateChart();
      }
    });
  },
  { deep: true }
);
</script>

<template>
  <div>
    <div class="chart-header">
      <span class="header-title">{{ chartObj.warningFieldName }}预警</span>
      <NTooltip placement="right">
        <template #trigger>
          <NIcon v-if="chartObj.warningPrompt" class="cursor-pointer" aria-hidden="true">
            <NIcon aria-hidden="true"><InformationCircleOutline /></NIcon>
          </NIcon>
        </template>
        {{ chartObj.warningPrompt }}
      </NTooltip>
    </div>
    <div class="chart-content">
      <div class="chart-wrapper">
        <canvas ref="gaugeChart"></canvas>
        <div class="gauge-center-text">
          <div class="gauge-value">{{ chartObj.warningFieldValue || 0 }}</div>
        </div>
      </div>
      <div class="chart-bottom">
        <div class="chart-data">
          <div>
            <div>月度累计</div>
            <div class="chart-finish">{{ chartObj.monthlyCumulative }}</div>
          </div>
          <div>
            <div>本年累计</div>
            <div class="chart-finish">{{ chartObj.annualCumulative }}</div>
          </div>
        </div>
      </div>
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
}
.chart-content {
  background: #fff;
  border-radius: 0 0 12px 12px;
  height: 250px;
  position: relative;
}
.chart-wrapper {
  position: relative;
  width: 100%;
  height: 180px;
  display: flex;
  justify-content: center;
  align-items: center;
  canvas {
    width: 100% !important;
    height: 100% !important;
  }
}
.gauge-center-text {
  position: absolute;
  top: 60%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  pointer-events: none;
}
.gauge-value {
  font-size: 36px;
  font-weight: bold;
  color: #545454;
  line-height: 1;
}
.chart-bottom {
  padding: 0 20px;
}
.chart-data {
  display: flex;
  justify-content: space-around;
  text-align: center;
}
.chart-finish {
  font-size: 18px;
  color: #545454;
  font-weight: 500;
}
.cursor-pointer {
  cursor: pointer;
  margin-left: 10px;
}
</style>
