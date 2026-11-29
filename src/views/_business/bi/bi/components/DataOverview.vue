<script setup lang="ts">
/**
 * 数据概览组件
 * 展示关键数据指标的卡片式概览
 * 使用 ECharts 展示环形进度
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { NCard, NGi, NGrid, NIcon, NSpace, NSpin, NTooltip } from 'naive-ui';
import {
  AlertCircleOutline,
  AnalyticsOutline,
  CheckmarkCircleOutline,
  ConstructOutline,
  TimeOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';
import * as echarts from '@/utils/echarts';
import type { OverviewData } from '@/types/api/bi';

interface Props {
  data: OverviewData;
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => ({
    totalProjects: 0,
    activeProjects: 0,
    completedProjects: 0,
    overdueProjects: 0,
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    completionRate: 0,
    teamEfficiency: 0,
    avgTaskDuration: 0,
    onTimeRate: 0
  }),
  loading: false
});

// 环形图 DOM refs
const completionChartRef = ref<HTMLElement | null>(null);
const efficiencyChartRef = ref<HTMLElement | null>(null);
const onTimeChartRef = ref<HTMLElement | null>(null);

// 图表实例
let completionChart: echarts.ECharts | null = null;
let efficiencyChart: echarts.ECharts | null = null;
let onTimeChart: echarts.ECharts | null = null;

// 初始化图表
function initCharts() {
  if (completionChartRef.value && !completionChart) {
    completionChart = echarts.init(completionChartRef.value);
  }
  if (efficiencyChartRef.value && !efficiencyChart) {
    efficiencyChart = echarts.init(efficiencyChartRef.value);
  }
  if (onTimeChartRef.value && !onTimeChart) {
    onTimeChart = echarts.init(onTimeChartRef.value);
  }
}

// 配置环形图
function getRingOption(value: number, color: string): echarts.EChartsOption {
  return {
    series: [
      {
        type: 'gauge',
        startAngle: 90,
        endAngle: -270,
        radius: '90%',
        pointer: { show: false },
        progress: {
          show: true,
          overlap: false,
          roundCap: true,
          clip: false,
          itemStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 1,
              y2: 0,
              colorStops: [
                { offset: 0, color },
                { offset: 1, color: `${color}99` }
              ]
            }
          }
        },
        axisLine: {
          lineStyle: {
            width: 10,
            color: [[1, '#f0f2f5']]
          }
        },
        splitLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        data: [{ value, name: '' }],
        title: { show: false },
        detail: {
          fontSize: 24,
          color: '#333',
          formatter: `{value}%`,
          offsetCenter: [0, '0']
        }
      }
    ]
  };
}

// 更新图表数据
function updateCharts() {
  if (completionChart) {
    completionChart.setOption(getRingOption(props.data.completionRate, '#52c41a'));
  }
  if (efficiencyChart) {
    efficiencyChart.setOption(getRingOption(props.data.teamEfficiency, '#1890ff'));
  }
  if (onTimeChart) {
    onTimeChart.setOption(getRingOption(props.data.onTimeRate, '#722ed1'));
  }
}

// 响应窗口大小变化
function handleResize() {
  completionChart?.resize();
  efficiencyChart?.resize();
  onTimeChart?.resize();
}

onMounted(() => {
  initCharts();
  updateCharts();
  window.addEventListener('resize', handleResize);
});

// 不解绑的话，组件销毁后回调仍会持有已销毁的图表实例，反复进出页面会持续堆积
onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
});

watch(
  () => props.data,
  () => {
    updateCharts();
  },
  { deep: true }
);

// 计算样式
const getValueStyle = (value: number) => {
  if (value >= 80) return { color: '#52c41a' };
  if (value >= 60) return { color: '#faad14' };
  return { color: '#f5222d' };
};

const formatRound = (value: number) => {
  return Math.round(value);
};
</script>

<template>
  <div class="data-overview">
    <!-- 主要指标卡片行 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="primary-cards">
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-blue">
              <NIcon :component="ConstructOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.totalProjects }}</div>
              <div class="card-label">项目总数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-green">
              <NIcon :component="TrendingUpOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.activeProjects }}</div>
              <div class="card-label">进行中项目</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-purple">
              <NIcon :component="CheckmarkCircleOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.completedProjects }}</div>
              <div class="card-label">已完成项目</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-orange">
              <NIcon :component="AlertCircleOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.overdueProjects }}</div>
              <div class="card-label">延期项目</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 任务指标卡片行 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="task-cards">
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-cyan">
              <NIcon :component="AnalyticsOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.totalTasks }}</div>
              <div class="card-label">任务总数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-teal">
              <NIcon :component="CheckmarkCircleOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.completedTasks }}</div>
              <div class="card-label">已完成任务</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-pink">
              <NIcon :component="TimeOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.pendingTasks }}</div>
              <div class="card-label">待处理任务</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px" body-style="padding: 20px;">
          <div class="overview-card">
            <div class="card-icon gradient-red">
              <NIcon :component="AlertCircleOutline" :size="26" aria-hidden="true" />
            </div>
            <div class="card-content">
              <div class="card-value">{{ data.overdueTasks }}</div>
              <div class="card-label">超时任务</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 效率指标环形图 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="rate-cards">
      <NGi>
        <NCard title="任务完成率" :bordered="false" style="border-radius: 12px" body-style="padding: 16px;">
          <div class="chart-container">
            <div ref="completionChartRef" class="ring-chart"></div>
            <div class="chart-detail">
              <div class="detail-label">已完成 / 总任务</div>
              <div class="detail-value">{{ data.completedTasks }} / {{ data.totalTasks }}</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard title="团队效率" :bordered="false" style="border-radius: 12px" body-style="padding: 16px;">
          <div class="chart-container">
            <div ref="efficiencyChartRef" class="ring-chart"></div>
            <div class="chart-detail">
              <div class="detail-label">平均任务时长</div>
              <div class="detail-value">{{ data.avgTaskDuration }} 天</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard title="准时完成率" :bordered="false" style="border-radius: 12px" body-style="padding: 16px;">
          <div class="chart-container">
            <div ref="onTimeChartRef" class="ring-chart"></div>
            <div class="chart-detail">
              <div class="detail-label">按时完成任务数</div>
              <div class="detail-value">{{ formatRound((data.onTimeRate / 100) * data.completedTasks) }} 项</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.data-overview {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.primary-cards,
.task-cards,
.rate-cards {
  margin-bottom: 0;
}

.overview-card {
  display: flex;
  align-items: center;
  gap: 16px;
}

.card-icon {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  color: #fff;
  flex-shrink: 0;
}

.gradient-blue {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.gradient-green {
  background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
  box-shadow: 0 4px 12px rgba(17, 153, 142, 0.3);
}

.gradient-purple {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  box-shadow: 0 4px 12px rgba(240, 147, 251, 0.3);
}

.gradient-orange {
  background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);
  box-shadow: 0 4px 12px rgba(250, 112, 154, 0.3);
}

.gradient-cyan {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
  box-shadow: 0 4px 12px rgba(79, 172, 254, 0.3);
}

.gradient-teal {
  background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
  box-shadow: 0 4px 12px rgba(67, 233, 123, 0.3);
}

.gradient-pink {
  background: linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%);
  box-shadow: 0 4px 12px rgba(255, 154, 158, 0.3);
}

.gradient-red {
  background: linear-gradient(135deg, #ff6b6b 0%, #ee0979 100%);
  box-shadow: 0 4px 12px rgba(255, 107, 107, 0.3);
}

.card-content {
  flex: 1;
  min-width: 0;
}

.card-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

.chart-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.ring-chart {
  width: 140px;
  height: 140px;
}

.chart-detail {
  text-align: center;
}

.detail-label {
  font-size: 12px;
  color: var(--text-3);
}

.detail-value {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-top: 4px;
}

:deep(.n-card-header) {
  padding: 12px 16px;
  font-weight: 600;
}
</style>
