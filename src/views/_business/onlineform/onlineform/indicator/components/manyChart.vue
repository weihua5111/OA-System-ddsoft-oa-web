<script setup lang="ts">
/**
 * 指标图表组件 - 饼图组合
 * @author chenweihua
 * @description 展示多个饼图的组合展示
 */
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { NCard, NText, NIcon, NSpace } from 'naive-ui';
;
import * as echarts from 'echarts';

interface ChartData {
  name?: string;
  value?: number;
  type?: string;
}

interface Props {
  /** 图表数据 */
  chartData?: ChartData[][];
  /** 类型 */
  type?: string;
}

const props = withDefaults(defineProps<Props>(), {
  chartData: () => [],
  type: ''
});

// 图表引用
const containerRef = ref<HTMLDivElement | null>(null);
const chartRefs = ref<HTMLDivElement[]>([]);
const chartInstances = ref<echarts.ECharts[]>([]);

// 颜色列表
const colorList = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2'];

// 初始化所有图表
function initCharts() {
  if (!containerRef.value) return;

  chartRefs.value.forEach((ref, index) => {
    if (ref && !chartInstances.value[index]) {
      const instance = echarts.init(ref);
      chartInstances.value[index] = instance;
      updateChart(index);
    }
  });
}

// 更新单个图表
function updateChart(index: number) {
  const instance = chartInstances.value[index];
  const data = props.chartData[index] || [];

  if (!instance) return;

  const option: echarts.EChartsOption = {
    title: {
      text: `组${index + 1}`,
      left: 'center',
      top: 5,
      textStyle: {
        fontSize: 12,
        fontWeight: 'normal'
      }
    },
    tooltip: {
      trigger: 'item',
      formatter: (params: any) => `${params.name}: ${params.value} (${params.percent}%)`
    },
    series: [
      {
        type: 'pie',
        radius: ['35%', '55%'],
        center: ['50%', '55%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 4,
          borderColor: '#fff',
          borderWidth: 1
        },
        label: {
          show: false
        },
        data: data.map((item, i) => ({
          ...item,
          itemStyle: {
            color: colorList[i % colorList.length]
          }
        }))
      }
    ]
  };

  instance.setOption(option);
}

// 监听数据变化
watch(
  () => props.chartData,
  () => {
    chartInstances.value.forEach((instance, index) => {
      updateChart(index);
    });
  },
  { deep: true }
);

// 生命周期
onMounted(() => {
  nextTick(() => {
    initCharts();
  });
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  chartInstances.value.forEach(instance => {
    instance?.dispose();
  });
  window.removeEventListener('resize', handleResize);
});

function handleResize() {
  chartInstances.value.forEach(instance => {
    instance?.resize();
  });
}
</script>

<template>
  <n-card class="many-chart-card" :content-style="{ padding: '12px' }">
    <template #header>
      <n-space align="center">
        <n-icon size="18" color="#1890ff" aria-hidden="true">
          <pie-icon />
        </n-icon>
        <n-text strong>组成分析</n-text>
      </n-space>
    </template>

    <div ref="containerRef" class="charts-container">
      <div
        v-for="(_, index) in chartData"
        :key="index"
        class="chart-item"
      >
        <div
          :ref="(el) => {
            if (el) chartRefs[index] = el as HTMLDivElement;
          }"
          class="chart-wrapper"
        ></div>
      </div>
    </div>
  </n-card>
</template>

<style scoped>
.many-chart-card {
  border-radius: 12px;
  height: 100%;
}

.charts-container {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.chart-item {
  width: calc(50% - 6px);
}

.chart-wrapper {
  width: 100%;
  height: 180px;
}
</style>
