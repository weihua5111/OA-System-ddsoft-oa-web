<script setup lang="ts">
/**
 * FlowPiePanel - 流程饼图面板组件
 *
 * 功能：
 * 1. 左侧饼图：流程分类占比
 * 2. 右侧柱状图：月度流程数量趋势
 * 3. 支持多系列对比（我申请/我办理）
 *
 * 使用方式：
 * ```vue
 * <FlowPiePanel />
 * ```
 */
import { defineOptions } from 'vue';
import { ref, onMounted, reactive } from 'vue';
import { NSpin, NGrid, NGi, NCard } from 'naive-ui';

import Icon from '@/components/common/Icon.vue';
import { useEcharts } from '@/hooks/common/echarts';
import { fetchPieChartNum, fetchHistogramNum } from '@/service/api/workflow';
import type { PanelPieItem, PanelBarItem } from '@/service/api/workflow/types';

defineOptions({ name: 'FlowPiePanel' });

// ==================== 状态 ====================

/** 加载状态 */
const loading = ref(true);

/** 饼图数据 */
const pieData = reactive<PanelPieItem[]>([]);

/** 柱状图数据 */
const barData = reactive<PanelBarItem[]>([]);

/** 饼图图表容器 */
const pieChartRef = ref<HTMLElement | null>(null);

/** 柱状图图表容器 */
const barChartRef = ref<HTMLElement | null>(null);

/** 饼图颜色配置 */
const pieColors = ['#5da8ff', '#8e9dff', '#fedc69', '#26deca', '#ff9f7f', '#9d7af5'];

/** 柱状图颜色配置 */
const barColors = ['#5da8ff', '#18af92'];

// ==================== 饼图配置 ====================

const { domRef: pieDomRef, updateOptions: updatePieOptions } = useEcharts(() => ({
  tooltip: {
    trigger: 'item',
    formatter: '{b}: {c} ({d}%)'
  },
  legend: {
    orient: 'vertical',
    right: '5%',
    top: 'center',
    itemWidth: 12,
    itemHeight: 12,
    itemGap: 12,
    textStyle: {
      fontSize: 12
    }
  },
  series: [
    {
      name: '流程分类',
      type: 'pie',
      radius: ['45%', '70%'],
      center: ['35%', '50%'],
      avoidLabelOverlap: false,
      itemStyle: {
        borderRadius: 6,
        borderColor: '#fff',
        borderWidth: 2
      },
      label: {
        show: false,
        position: 'center'
      },
      emphasis: {
        label: {
          show: true,
          fontSize: 14,
          fontWeight: 'bold'
        }
      },
      labelLine: {
        show: false
      },
      data: [] as { name: string; value: number; itemStyle?: { color: string } }[]
    }
  ]
}));

// ==================== 柱状图配置 ====================

const { domRef: barDomRef, updateOptions: updateBarOptions } = useEcharts(() => ({
  tooltip: {
    trigger: 'axis',
    axisPointer: {
      type: 'shadow'
    },
    formatter: (params: any) => {
      let result = `${params[0].axisValue}<br/>`;
      params.forEach((item: any) => {
        result += `${item.marker} ${item.seriesName}: ${item.value}<br/>`;
      });
      return result;
    }
  },
  legend: {
    data: ['我申请', '我办理'],
    top: '5%',
    textStyle: {
      fontSize: 12
    }
  },
  grid: {
    left: '3%',
    right: '4%',
    bottom: '3%',
    top: '20%',
    containLabel: true
  },
  xAxis: {
    type: 'category',
    data: [],
    axisLabel: {
      fontSize: 11
    },
    axisLine: {
      lineStyle: {
        color: '#e8e8e8'
      }
    }
  },
  yAxis: {
    type: 'value',
    axisLabel: {
      fontSize: 11
    },
    axisLine: {
      show: false
    },
    splitLine: {
      lineStyle: {
        color: '#f0f0f0'
      }
    }
  },
  series: [
    {
      name: '我申请',
      type: 'bar',
      data: [],
      itemStyle: {
        color: barColors[0],
        borderRadius: [4, 4, 0, 0]
      },
      barMaxWidth: 20
    },
    {
      name: '我办理',
      type: 'bar',
      data: [],
      itemStyle: {
        color: barColors[1],
        borderRadius: [4, 4, 0, 0]
      },
      barMaxWidth: 20
    }
  ]
}));

// ==================== 方法 ====================

/**
 * 加载饼图数据
 */
async function loadPieChartData() {
  try {
    const res = await fetchPieChartNum();
    if (res.data && Array.isArray(res.data)) {
      pieData.splice(0, pieData.length, ...res.data);
      updatePieOptions(opts => {
        if (opts.series?.[0]) {
          opts.series[0].data = pieData.map((item, index) => ({
            name: item.name,
            value: item.value,
            itemStyle: {
              color: pieColors[index % pieColors.length]
            }
          }));
        }
        return opts;
      });
    }
  } catch (error) {
    console.error('加载饼图数据失败:', error);
  }
}

/**
 * 加载柱状图数据
 */
async function loadBarChartData() {
  try {
    const res = await fetchHistogramNum();
    if (res.data && Array.isArray(res.data)) {
      barData.splice(0, barData.length, ...res.data);
      updateBarOptions(opts => {
        if (opts.xAxis) {
          opts.xAxis.data = barData.map(item => item.month);
        }
        if (opts.series?.[0]) {
          opts.series[0].data = barData.map(item => item.apply);
        }
        if (opts.series?.[1]) {
          opts.series[1].data = barData.map(item => item.handle);
        }
        return opts;
      });
    }
  } catch (error) {
    console.error('加载柱状图数据失败:', error);
  }
}

/**
 * 加载所有图表数据
 */
async function loadChartData() {
  loading.value = true;
  try {
    await Promise.all([loadPieChartData(), loadBarChartData()]);
  } finally {
    loading.value = false;
  }
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadChartData();
});

// ==================== 导出 ====================

defineExpose({
  loadChartData
});
</script>

<template>
  <NSpin :show="loading" class="flow-pie-panel">
    <NCard :bordered="false" class="panel-card">
      <NGrid :cols="2" :x-gap="16" :y-gap="16" responsive="screen" :item-responsive="true">
        <!-- 左侧饼图区域 -->
        <NGi :span="1">
          <div class="chart-section">
            <div class="section-header">
              <Icon icon="material-symbols:pie-chart-outline" class="section-icon" aria-hidden="true" />
              <span class="section-title">流程分类占比</span>
            </div>
            <div ref="pieDomRef" class="pie-chart-container"></div>
          </div>
        </NGi>

        <!-- 右侧柱状图区域 -->
        <NGi :span="1">
          <div class="chart-section">
            <div class="section-header">
              <Icon icon="material-symbols:bar-chart" class="section-icon" aria-hidden="true" />
              <span class="section-title">月度流程趋势</span>
            </div>
            <div ref="barDomRef" class="bar-chart-container"></div>
          </div>
        </NGi>
      </NGrid>
    </NCard>
  </NSpin>
</template>

<style scoped>
.flow-pie-panel {
  width: 100%;
}

.panel-card {
  border-radius: 12px;
}

.chart-section {
  padding: 8px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--n-border-color);
}

.section-icon {
  font-size: 18px;
  color: #5da8ff;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: #1f1f1f;
}

.pie-chart-container {
  flex: 1;
  min-height: 280px;
  position: relative;
}

.bar-chart-container {
  flex: 1;
  min-height: 280px;
  position: relative;
}

/* 响应式适配 */
@media (max-width: 768px) {
  .pie-chart-container,
  .bar-chart-container {
    min-height: 220px;
  }
}
</style>
