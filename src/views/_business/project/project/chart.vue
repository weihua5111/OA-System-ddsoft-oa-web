<script setup lang="ts">
/**
 * 数据图表视图
 * j前端参考: chart.vue
 * 
 * 功能说明：
 * 1. 数据图表展示
 * 2. 图表类型切换
 */
import { ref, onMounted } from 'vue';
import { NCard, NButton, NIcon, NSelect, NGrid, NGi, useMessage } from 'naive-ui';


const message = useMessage();
const chartType = ref('line');

const chartOptions = [
  { label: '折线图', value: 'line' },
  { label: '柱状图', value: 'bar' },
  { label: '饼图', value: 'pie' },
  { label: '雷达图', value: 'radar' }
];

onMounted(() => {
  // 加载图表
});
</script>

<template>
  <div class="chart-view">
    <NCard title="数据图表" :bordered="false" style="border-radius: 8px;">
      <template #header-extra>
        <NSelect
          v-model:value="chartType"
          :options="chartOptions"
          placeholder="图表类型"
          style="width: 120px;"
        />
      </template>

      <div class="chart-container">
        <div class="chart-placeholder">
          <p>图表区域 - {{ chartOptions.find(o => o.value === chartType)?.label }}</p>
          <p class="chart-tip">图表功能开发中，可集成 ECharts 或其他图表库</p>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.chart-view {
  padding: 16px;
}

.chart-container {
  min-height: 400px;
}

.chart-placeholder {
  height: 400px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
  color: #666;
}

.chart-tip {
  font-size: 12px;
  color: #999;
  margin-top: 8px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
