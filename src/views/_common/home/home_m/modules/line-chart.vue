<script setup lang="ts">
import { ref, watch } from 'vue';
import { useAppStore } from '@/store/modules/app';
import { useEcharts } from '@/hooks/common/echarts';
import { $t } from '@/locales';

defineOptions({
  name: 'LineChart'
});

const appStore = useAppStore();
const chartLoaded = ref(false);

const { domRef, updateOptions } = useEcharts(() => ({
  tooltip: {
    trigger: 'axis',
    axisPointer: {
      type: 'cross',
      label: {
        backgroundColor: '#6a7985'
      }
    }
  },
  legend: {
    data: [$t('page.home.downloadCount'), $t('page.home.registerCount')],
    top: '0'
  },
  grid: {
    left: '3%',
    right: '4%',
    bottom: '3%',
    top: '15%'
  },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: [] as string[]
  },
  yAxis: {
    type: 'value'
  },
  series: [
    {
      color: '#8e9dff',
      name: $t('page.home.downloadCount'),
      type: 'line',
      smooth: true,
      stack: 'Total',
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            {
              offset: 0.25,
              color: '#8e9dff'
            },
            {
              offset: 1,
              color: '#fff'
            }
          ]
        }
      },
      emphasis: {
        focus: 'series'
      },
      data: [] as number[]
    },
    {
      color: '#26deca',
      name: $t('page.home.registerCount'),
      type: 'line',
      smooth: true,
      stack: 'Total',
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            {
              offset: 0.25,
              color: '#26deca'
            },
            {
              offset: 1,
              color: '#fff'
            }
          ]
        }
      },
      emphasis: {
        focus: 'series'
      },
      data: []
    }
  ]
}));

// 20260329-陈伟华-移除人工 1s setTimeout，数据到位即渲染，图表屏幕等待体验
async function mockData() {
  updateOptions(opts => {
    opts.xAxis.data = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '24:00'];
    opts.series[0].data = [4623, 6145, 6268, 6411, 1890, 4251, 2978, 3880, 3606, 4311];
    opts.series[1].data = [2208, 2016, 2916, 4512, 8281, 2008, 1963, 2367, 2956, 678];
    return opts;
  });
  chartLoaded.value = true;
}

function updateLocale() {
  updateOptions((opts, factory) => {
    const originOpts = factory();

    opts.legend.data = originOpts.legend.data;
    opts.series[0].name = originOpts.series[0].name;
    opts.series[1].name = originOpts.series[1].name;

    return opts;
  });
}

async function init() {
  mockData();
}

watch(
  () => appStore.locale,
  () => {
    updateLocale();
  }
);

// init
init();
</script>

<template>
  <NCard :bordered="false" class="card-wrapper">
    <!-- 20260329-陈伟华-骨架屏占位：图表数据到位前显示 -->
    <div v-if="!chartLoaded" class="h-360px overflow-hidden">
      <div class="chart-skeleton">
        <!-- 图例骨架 -->
        <div class="chart-skeleton-legend">
          <span class="chart-skeleton-dot" style="background: #8e9dff"></span>
          <span class="chart-skeleton-line" style="width: 80px"></span>
          <span class="chart-skeleton-dot ml-12px" style="background: #26deca"></span>
          <span class="chart-skeleton-line" style="width: 80px"></span>
        </div>
        <!-- 柱状条骨架：10 个数据点 -->
        <div class="chart-skeleton-area">
          <div v-for="i in 10" :key="i" class="chart-skeleton-bar" :style="{ height: `${35 + Math.round(Math.random() * 130)}px` }"></div>
        </div>
      </div>
    </div>
    <div ref="domRef" :class="['h-360px overflow-hidden', { 'opacity-0': !chartLoaded }]" style="transition: opacity 0.3s"></div>
  </NCard>
</template>

<style scoped>
.chart-skeleton {
  padding: 8px 16px 16px;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.chart-skeleton-legend {
  display: flex;
  align-items: center;
  gap: 4px;
}
.chart-skeleton-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.chart-skeleton-line {
  display: inline-block;
  height: 12px;
  background: #f0f0f0;
  border-radius: 4px;
  animation: skeleton-shimmer 1.5s infinite;
  background-size: 200% 100%;
  background-image: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
}
.chart-skeleton-area {
  flex: 1;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  overflow: hidden;
}
.chart-skeleton-bar {
  flex: 1;
  border-radius: 4px 4px 0 0;
  background-size: 200% 100%;
  background-image: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  animation: skeleton-shimmer 1.5s infinite;
  min-width: 0;
}
.ml-12px {
  margin-left: 12px;
}
@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
</style>
