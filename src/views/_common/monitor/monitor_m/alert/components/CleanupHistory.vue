<script setup lang="ts">
/**
 * 清理历史组件 - Cleanup History
 *
 * 功能：* 1. 显示清理记录图表
 * 2. 清理统计：总清理次数、总清理数、平均清理数* 3. 最近清理时间*
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, ref, onMounted, onUnmounted } from 'vue';
import {
  NCard,
  NSpin,
  NGrid,
  NGi,
  NStatistic
} from 'naive-ui';

defineOptions({ name: 'CleanupHistory' });

const props = defineProps<{
  loading?: boolean;
  currentProject?: string;
}>();

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: any = null;

// 清理记录数据
const cleanupRecords = ref<Array<{
  timestamp: number;
  beforeThreadCount: number;
  afterThreadCount: number;
  cleanedCount: number;
}>>([]);

// 统计数据
const stats = ref({
  totalCount: 0,
  totalCleaned: 0,
  avgCleaned: 0,
  lastCleanupTime: '-'
});

// 加载清理历史数据
async function loadCleanupHistory() {
  try {
    // 优先从localStorage加载
    const records = JSON.parse(localStorage.getItem('cleanupRecords') || '[]');
    
    // 只保留最近24小时的记录
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    cleanupRecords.value = records.filter((r: any) => r.timestamp > oneDayAgo);
    
    calculateStats();
    updateChart();
  } catch (error) {
    console.error('加载清理历史失败:', error);
  }
}

// 添加清理记录
function addCleanupRecord(record: {
  beforeThreadCount: number;
  afterThreadCount: number;
  cleanedCount: number;
}) {
  const newRecord = {
    timestamp: Date.now(),
    beforeThreadCount: record.beforeThreadCount,
    afterThreadCount: record.afterThreadCount,
    cleanedCount: record.cleanedCount
  };

  cleanupRecords.value.push(newRecord);

  // 只保留最近24小时的记录
  const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
  cleanupRecords.value = cleanupRecords.value.filter(r => r.timestamp > oneDayAgo);

  // 保存到localStorage
  try {
    const records = JSON.parse(localStorage.getItem('cleanupRecords') || '[]');
    records.push(newRecord);
    localStorage.setItem('cleanupRecords', JSON.stringify(records));
  } catch (e) {
    console.error('保存清理记录失败:', e);
  }

  calculateStats();
  updateChart();
}

// 计算统计数据
function calculateStats() {
  if (cleanupRecords.value.length === 0) {
    stats.value = {
      totalCount: 0,
      totalCleaned: 0,
      avgCleaned: 0,
      lastCleanupTime: '-'
    };
    return;
  }

  const totalCleaned = cleanupRecords.value.reduce((sum, r) => sum + r.cleanedCount, 0);
  const lastRecord = cleanupRecords.value[cleanupRecords.value.length - 1];

  stats.value = {
    totalCount: cleanupRecords.value.length,
    totalCleaned,
    avgCleaned: Math.round(totalCleaned / cleanupRecords.value.length),
    lastCleanupTime: formatTime(lastRecord.timestamp)
  };
}

// 格式化时间
function formatTime(timestamp: number): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
}

// 初始化图表
function initChart() {
  if (!chartRef.value) return;

  const echarts = (window as any).echarts;
  if (!echarts) {
    console.warn('ECharts未加载');
    return;
  }

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  const labels = cleanupRecords.value.map(r => {
    const date = new Date(r.timestamp);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;
  });

  const beforeData = cleanupRecords.value.map(r => r.beforeThreadCount);
  const afterData = cleanupRecords.value.map(r => r.afterThreadCount);
  const cleanedData = cleanupRecords.value.map(r => r.cleanedCount);

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['清理前线程数', '清理后线程数', '清理数量'],
      top: 0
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
      data: labels,
      axisLabel: {
        interval: Math.max(0, Math.floor(labels.length / 8) - 1),
        fontSize: 10,
        rotate: 45
      }
    },
    yAxis: [
      {
        type: 'value',
        name: '线程数'
      },
      {
        type: 'value',
        name: '清理数'
      }
    ],
    series: [
      {
        name: '清理前线程数',
        type: 'line',
        smooth: true,
        data: beforeData,
        itemStyle: { color: '#ff7875' },
        areaStyle: { color: 'rgba(255, 120, 117, 0.1)' }
      },
      {
        name: '清理后线程数',
        type: 'line',
        smooth: true,
        data: afterData,
        itemStyle: { color: '#52c41a' },
        areaStyle: { color: 'rgba(82, 196, 26, 0.1)' }
      },
      {
        name: '清理数量',
        type: 'bar',
        yAxisIndex: 1,
        data: cleanedData,
        itemStyle: { color: '#1890ff' }
      }
    ]
  };

  chartInstance.setOption(option);
}

// 窗口大小变化
function handleResize() {
  if (chartInstance) {
    chartInstance.resize();
  }
}

// 暴露方法给父组件调用
defineExpose({
  addCleanupRecord
});

// 生命周期
onMounted(() => {
  loadCleanupHistory();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  if (chartInstance) {
    chartInstance.dispose();
    chartInstance = null;
  }
});
</script>

<template>
  <NCard title="清理记录（最近24小时）" size="small">
    <NSpin :show="loading">
      <!-- 图表 -->
      <div ref="chartRef" style="width: 100%; height: 280px; margin-bottom: 16px;"></div>

      <!-- 统计信息 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="总清理次数" :value="stats.totalCount">
              <template #suffix>次</template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="总清理线程" :value="stats.totalCleaned">
              <template #suffix>个</template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="平均每次清理" :value="stats.avgCleaned">
              <template #suffix>个</template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="最后清理时间" :value="stats.lastCleanupTime" />
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>
  </NCard>
</template>

<style scoped>
</style>
