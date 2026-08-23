<script setup lang="ts">
/**
 * 系统对比组件 - System Compare
 *
 * 功能：
 * 1. flowsvc vs srjeeping 双系统对比
 * 2. 健康度评分
 * 3. 性能指标对比图表
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, ref, watch, onMounted, onUnmounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NProgress,
  NTag,
  NEmpty,
  NSpin
} from 'naive-ui';
import * as echarts from 'echarts';
import type { SystemPerformanceData, DruidPoolData, HikariPoolData } from '../api';

defineOptions({ name: 'SystemCompare' });

const props = defineProps<{
  flowsvcData: SystemPerformanceData | null;
  srjeepingData: SystemPerformanceData | null;
  loading?: boolean;
}>();

// 图表引用
const compareChartRef = ref<HTMLDivElement | null>(null);
let compareChartInstance: echarts.ECharts | null = null;

// 获取flowsvc连接池使用率
function getFlowsvcPoolUsage(): number {
  if (!props.flowsvcData || props.flowsvcData.type !== 'actuator') return 0;
  const data = props.flowsvcData.data as HikariPoolData;
  return data.activeUsage || 0;
}

// 获取flowsvc活跃连接数
function getFlowsvcActiveConnections(): number {
  if (!props.flowsvcData || props.flowsvcData.type !== 'actuator') return 0;
  const data = props.flowsvcData.data as HikariPoolData;
  return data.active || 0;
}

// 获取flowsvc最大连接数
function getFlowsvcMaxConnections(): number {
  if (!props.flowsvcData || props.flowsvcData.type !== 'actuator') return 0;
  const data = props.flowsvcData.data as HikariPoolData;
  return data.max || 0;
}

// 获取flowsvc等待线程
function getFlowsvcWaitThreads(): number {
  if (!props.flowsvcData || props.flowsvcData.type !== 'actuator') return 0;
  const data = props.flowsvcData.data as HikariPoolData;
  return data.pending || 0;
}

// 获取srjeeping连接池使用率
function getSrjeepingPoolUsage(): number {
  if (!props.srjeepingData || props.srjeepingData.type !== 'druid') return 0;
  const data = props.srjeepingData.data as DruidPoolData;
  if (!data.MaxActive) return 0;
  return Math.round((data.ActiveCount / data.MaxActive) * 100);
}

// 获取srjeeping活跃连接数
function getSrjeepingActiveConnections(): number {
  if (!props.srjeepingData || props.srjeepingData.type !== 'druid') return 0;
  const data = props.srjeepingData.data as DruidPoolData;
  return data.ActiveCount || 0;
}

// 获取srjeeping最大连接数
function getSrjeepingMaxConnections(): number {
  if (!props.srjeepingData || props.srjeepingData.type !== 'druid') return 0;
  const data = props.srjeepingData.data as DruidPoolData;
  return data.MaxActive || 0;
}

// 获取srjeeping等待线程
function getSrjeepingWaitThreads(): number {
  if (!props.srjeepingData || props.srjeepingData.type !== 'druid') return 0;
  const data = props.srjeepingData.data as DruidPoolData;
  return data.WaitThreadCount || 0;
}

// 获取flowsvc健康度评分
function getFlowsvcHealthScore(): number {
  let score = 100;

  const poolUsage = getFlowsvcPoolUsage();
  if (poolUsage > 90) score -= 30;
  else if (poolUsage > 80) score -= 20;
  else if (poolUsage > 70) score -= 10;

  const waitThreads = getFlowsvcWaitThreads();
  if (waitThreads > 10) score -= 20;
  else if (waitThreads > 5) score -= 10;
  else if (waitThreads > 0) score -= 5;

  // 模拟内存使用
  const memoryUsage = Math.floor(Math.random() * 30) + 60;
  if (memoryUsage > 90) score -= 25;
  else if (memoryUsage > 85) score -= 15;
  else if (memoryUsage > 80) score -= 10;

  // 模拟GC次数
  const gcCount = Math.floor(Math.random() * 15);
  if (gcCount > 20) score -= 25;
  else if (gcCount > 10) score -= 15;
  else if (gcCount > 5) score -= 10;

  return Math.max(0, score);
}

// 获取srjeeping健康度评分
function getSrjeepingHealthScore(): number {
  let score = 100;

  const poolUsage = getSrjeepingPoolUsage();
  if (poolUsage > 90) score -= 30;
  else if (poolUsage > 80) score -= 20;
  else if (poolUsage > 70) score -= 10;

  const waitThreads = getSrjeepingWaitThreads();
  if (waitThreads > 10) score -= 20;
  else if (waitThreads > 5) score -= 10;
  else if (waitThreads > 0) score -= 5;

  // 模拟内存使用
  const memoryUsage = Math.floor(Math.random() * 30) + 60;
  if (memoryUsage > 90) score -= 25;
  else if (memoryUsage > 85) score -= 15;
  else if (memoryUsage > 80) score -= 10;

  // 模拟GC次数
  const gcCount = Math.floor(Math.random() * 15);
  if (gcCount > 20) score -= 25;
  else if (gcCount > 10) score -= 15;
  else if (gcCount > 5) score -= 10;

  return Math.max(0, score);
}

// 获取健康等级
function getHealthLevel(score: number): string {
  if (score >= 90) return '优秀';
  if (score >= 80) return '良好';
  if (score >= 70) return '一般';
  if (score >= 60) return '较差';
  return '危险';
}

// 获取健康等级颜色
function getHealthColor(score: number): string {
  if (score >= 90) return '#52c41a';
  if (score >= 80) return '#1890ff';
  if (score >= 70) return '#faad14';
  if (score >= 60) return '#fa8c16';
  return '#f5222d';
}

// 获取健康进度状态
function getHealthProgressStatus(score: number): 'success' | 'normal' | 'warning' | 'exception' {
  if (score >= 80) return 'success';
  if (score >= 60) return 'warning';
  return 'exception';
}

// 初始化图表
function initChart() {
  if (!compareChartRef.value) return;

  compareChartInstance = echarts.init(compareChartRef.value);
  updateChart();
}

// 更新图表
function updateChart() {
  if (!compareChartInstance) return;

  const flowsvcPoolUsage = getFlowsvcPoolUsage();
  const srjeepingPoolUsage = getSrjeepingPoolUsage();

  // 模拟数据
  const flowsvcMemoryUsage = Math.floor(Math.random() * 30) + 60;
  const srjeepingMemoryUsage = Math.floor(Math.random() * 30) + 60;

  const flowsvcGcCount = Math.floor(Math.random() * 15);
  const srjeepingGcCount = Math.floor(Math.random() * 15);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      }
    },
    legend: {
      data: ['flowsvc', 'srjeeping'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '50px',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: ['连接池使用率', '内存使用率', 'GC频率', '稳定性', '综合评分'],
      axisLabel: {
        interval: 0,
        fontSize: 11
      }
    },
    yAxis: {
      type: 'value',
      name: '指标值',
      min: 0,
      max: 100,
      axisLabel: {
        fontSize: 10,
        formatter: '{value}%'
      }
    },
    series: [
      {
        name: 'flowsvc',
        type: 'bar',
        data: [
          flowsvcPoolUsage,
          flowsvcMemoryUsage,
          Math.min(100, flowsvcGcCount * 5),
          Math.min(100, getFlowsvcHealthScore()),
          getFlowsvcHealthScore()
        ],
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#1890ff' },
            { offset: 1, color: 'rgba(24, 144, 255, 0.5)' }
          ])
        },
        barWidth: '30%'
      },
      {
        name: 'srjeeping',
        type: 'bar',
        data: [
          srjeepingPoolUsage,
          srjeepingMemoryUsage,
          Math.min(100, srjeepingGcCount * 5),
          Math.min(100, getSrjeepingHealthScore()),
          getSrjeepingHealthScore()
        ],
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#52c41a' },
            { offset: 1, color: 'rgba(82, 196, 26, 0.5)' }
          ])
        },
        barWidth: '30%'
      }
    ]
  };

  compareChartInstance.setOption(option);
}

// 窗口大小变化
function handleResize() {
  if (compareChartInstance) {
    compareChartInstance.resize();
  }
}

// 监听数据变化
watch([() => props.flowsvcData, () => props.srjeepingData], () => {
  updateChart();
}, { deep: true });

// 生命周期
onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  if (compareChartInstance) {
    compareChartInstance.dispose();
    compareChartInstance = null;
  }
});
</script>

<template>
  <div class="system-compare">
    <NSpin :show="loading">
      <!-- 系统性能对比卡片 -->
      <NGrid :cols="2" :x-gap="16" :y-gap="16" class="mb-4">
        <!-- flowsvc系统 -->
        <NGi>
          <NCard title="流程服务平台系统 (flowsvc)" :bordered="false">
            <template #header-extra>
              <NTag type="primary" size="small">HikariCP</NTag>
            </template>

            <div v-if="flowsvcData">
              <div class="compare-item">
                <div class="compare-label">连接池使用率</div>
                <NProgress
                  type="line"
                  :percentage="getFlowsvcPoolUsage()"
                  :status="getFlowsvcPoolUsage() > 80 ? 'exception' : 'normal'"
                  :height="16"
                  :show-indicator="true"
                />
              </div>

              <div class="compare-item">
                <div class="compare-label">活跃连接</div>
                <div class="compare-value">
                  {{ getFlowsvcActiveConnections() }} / {{ getFlowsvcMaxConnections() }}
                </div>
              </div>

              <div class="compare-item">
                <div class="compare-label">等待线程</div>
                <NTag :color="getFlowsvcWaitThreads() > 0 ? 'warning' : 'success'" size="small">
                  {{ getFlowsvcWaitThreads() }}
                </NTag>
              </div>
            </div>
            <NEmpty v-else description="暂无数据" />
          </NCard>
        </NGi>

        <!-- srjeeping系统 -->
        <NGi>
          <NCard title="OA主系统 (srjeeping)" :bordered="false">
            <template #header-extra>
              <NTag type="success" size="small">Druid</NTag>
            </template>

            <div v-if="srjeepingData">
              <div class="compare-item">
                <div class="compare-label">连接池使用率</div>
                <NProgress
                  type="line"
                  :percentage="getSrjeepingPoolUsage()"
                  :status="getSrjeepingPoolUsage() > 80 ? 'exception' : 'normal'"
                  :height="16"
                  :show-indicator="true"
                />
              </div>

              <div class="compare-item">
                <div class="compare-label">活跃连接</div>
                <div class="compare-value">
                  {{ getSrjeepingActiveConnections() }} / {{ getSrjeepingMaxConnections() }}
                </div>
              </div>

              <div class="compare-item">
                <div class="compare-label">等待线程</div>
                <NTag :color="getSrjeepingWaitThreads() > 0 ? 'warning' : 'success'" size="small">
                  {{ getSrjeepingWaitThreads() }}
                </NTag>
              </div>
            </div>
            <NEmpty v-else description="暂无数据" />
          </NCard>
        </NGi>
      </NGrid>

      <!-- 性能对比图表 -->
      <NCard title="性能对比" :bordered="false" class="mb-4">
        <div ref="compareChartRef" style="width: 100%; height: 350px;"></div>
      </NCard>

      <!-- 健康度评分 -->
      <NGrid :cols="2" :x-gap="16" :y-gap="16">
        <NGi>
          <NCard title="flowsvc健康度评分" :bordered="false">
            <div class="health-score">
              <NProgress
                type="circle"
                :percentage="getFlowsvcHealthScore()"
                :status="getHealthProgressStatus(getFlowsvcHealthScore())"
                :stroke-width="12"
                :width="150"
              />
              <div class="health-info">
                <NTag :color="getHealthColor(getFlowsvcHealthScore())" size="large">
                  {{ getHealthLevel(getFlowsvcHealthScore()) }}
                </NTag>
                <div class="health-desc">
                  <div class="desc-item">连接池: {{ getFlowsvcPoolUsage() }}%</div>
                  <div class="desc-item">等待: {{ getFlowsvcWaitThreads() }} 线程</div>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>

        <NGi>
          <NCard title="srjeeping健康度评分" :bordered="false">
            <div class="health-score">
              <NProgress
                type="circle"
                :percentage="getSrjeepingHealthScore()"
                :status="getHealthProgressStatus(getSrjeepingHealthScore())"
                :stroke-width="12"
                :width="150"
              />
              <div class="health-info">
                <NTag :color="getHealthColor(getSrjeepingHealthScore())" size="large">
                  {{ getHealthLevel(getSrjeepingHealthScore()) }}
                </NTag>
                <div class="health-desc">
                  <div class="desc-item">连接池: {{ getSrjeepingPoolUsage() }}%</div>
                  <div class="desc-item">等待: {{ getSrjeepingWaitThreads() }} 线程</div>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>
  </div>
</template>

<style scoped>
.system-compare {
  width: 100%;
}

.mb-4 {
  margin-bottom: 16px;
}

.compare-item {
  margin-bottom: 16px;
}

.compare-label {
  font-size: 14px;
  color: #8c8c8c;
  margin-bottom: 8px;
}

.compare-value {
  font-size: 16px;
  font-weight: 500;
}

.health-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px 0;
}

.health-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.health-desc {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.desc-item {
  font-size: 12px;
  color: #8c8c8c;
}
</style>
