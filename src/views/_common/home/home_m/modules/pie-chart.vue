<script setup lang="ts">
import { ref, watch } from 'vue';
import { useAppStore } from '@/store/modules/app';
import { useEcharts } from '@/hooks/common/echarts';
import { $t } from '@/locales';

defineOptions({
  name: 'PieChart'
});

const appStore = useAppStore();
const chartLoaded = ref(false);

const { domRef, updateOptions } = useEcharts(() => ({
  tooltip: {
    trigger: 'item'
  },
  legend: {
    bottom: '1%',
    left: 'center',
    itemStyle: {
      borderWidth: 0
    }
  },
  series: [
    {
      color: ['#5da8ff', '#8e9dff', '#fedc69', '#26deca'],
      name: $t('page.home.schedule'),
      type: 'pie',
      radius: ['45%', '75%'],
      avoidLabelOverlap: false,
      itemStyle: {
        borderRadius: 10,
        borderColor: '#fff',
        borderWidth: 1
      },
      label: {
        show: false,
        position: 'center'
      },
      emphasis: {
        label: {
          show: true,
          fontSize: '12'
        }
      },
      labelLine: {
        show: false
      },
      data: [] as { name: string; value: number }[]
    }
  ]
}));

// 20260329-陈伟华-移除人工 1s setTimeout，数据到位即渲染，饼图屏幕等待体验
async function mockData() {
  updateOptions(opts => {
    opts.series[0].data = [
      { name: $t('page.home.study'), value: 20 },
      { name: $t('page.home.entertainment'), value: 10 },
      { name: $t('page.home.work'), value: 40 },
      { name: $t('page.home.rest'), value: 30 }
    ];

    return opts;
  });
  chartLoaded.value = true;
}

function updateLocale() {
  updateOptions((opts, factory) => {
    const originOpts = factory();

    opts.series[0].name = originOpts.series[0].name;

    opts.series[0].data = [
      { name: $t('page.home.study'), value: 20 },
      { name: $t('page.home.entertainment'), value: 10 },
      { name: $t('page.home.work'), value: 40 },
      { name: $t('page.home.rest'), value: 30 }
    ];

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
    <!-- 20260329-陈伟华-骨架屏占位：饼图数据到位前显示 -->
    <div v-if="!chartLoaded" class="h-360px overflow-hidden">
      <div class="pie-skeleton">
        <div class="pie-skeleton-ring"></div>
        <div class="pie-skeleton-legend">
          <div v-for="color in ['#5da8ff','#8e9dff','#fedc69','#26deca']" :key="color" class="pie-skeleton-legend-item">
            <span class="pie-skeleton-dot" :style="{ background: color }"></span>
            <span class="pie-skeleton-line" style="width: 60px"></span>
          </div>
        </div>
      </div>
    </div>
    <div ref="domRef" :class="['h-360px overflow-hidden', { 'opacity-0': !chartLoaded }]" style="transition: opacity 0.3s"></div>
  </NCard>
</template>

<style scoped>
.pie-skeleton {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
}
.pie-skeleton-ring {
  width: 160px;
  height: 160px;
  border-radius: 50%;
  border: 32px solid #f0f0f0;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: pie-shimmer 1.5s infinite;
}
.pie-skeleton-legend {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  justify-content: center;
}
.pie-skeleton-legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
}
.pie-skeleton-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.pie-skeleton-line {
  display: inline-block;
  height: 12px;
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 200% 100%;
  animation: pie-shimmer 1.5s infinite;
  border-radius: 4px;
}
@keyframes pie-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
</style>
