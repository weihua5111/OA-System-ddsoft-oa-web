<script setup lang="ts">
/**
 * 项目统计组件
 * FlowEngine Reborn 前端项目
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { NCard, NEmpty, NGi, NGrid, NIcon, NProgress, NSpin, NStatistic, useMessage } from 'naive-ui';
import { BarChartOutline, CheckmarkCircleOutline, TimeOutline } from '@vicons/ionicons5';
import type { ProjectStatistics, ProjectTrendData, TaskStatistics } from '../types';
import { fetchProjectStatistics, fetchProjectTrendData, fetchTaskStatistics } from '../api';

const props = defineProps<{
  projectId?: string;
}>();

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 统计数据 */
const projectStats = ref<ProjectStatistics>({
  total: 0,
  planning: 0,
  inProgress: 0,
  completed: 0,
  suspended: 0,
  overdue: 0,
  completionRate: 0,
  totalMembers: 0,
  totalTasks: 0,
  completedTasks: 0,
  overdueTasks: 0
});

const taskStats = ref<TaskStatistics>({
  total: 0,
  unstarted: 0,
  ongoing: 0,
  completed: 0,
  overdue: 0,
  completionRate: 0
});

const trendData = ref<ProjectTrendData[]>([]);

/** 计算属性 */
const statusDistribution = computed(() => {
  const total = projectStats.value.total || 1;
  return [
    {
      name: '规划中',
      value: projectStats.value.planning,
      percent: Math.round((projectStats.value.planning / total) * 100),
      color: '#faad14'
    },
    {
      name: '进行中',
      value: projectStats.value.inProgress,
      percent: Math.round((projectStats.value.inProgress / total) * 100),
      color: '#1890ff'
    },
    {
      name: '已完成',
      value: projectStats.value.completed,
      percent: Math.round((projectStats.value.completed / total) * 100),
      color: '#52c41a'
    },
    {
      name: '已暂停',
      value: projectStats.value.suspended,
      percent: Math.round((projectStats.value.suspended / total) * 100),
      color: '#8c8c8c'
    }
  ].filter(item => item.value > 0);
});

/** 加载项目统计 */
async function loadProjectStats() {
  try {
    const res = await fetchProjectStatistics();
    if (res.data?.data) {
      projectStats.value = res.data.data;
    }
  } catch (error) {
    console.error('Load project statistics error:', error);
  }
}

/** 加载任务统计 */
async function loadTaskStats() {
  try {
    const res = await fetchTaskStatistics(props.projectId);
    if (res.data?.data) {
      taskStats.value = res.data.data;
    }
  } catch (error) {
    console.error('Load task statistics error:', error);
  }
}

/** 加载趋势数据 */
async function loadTrendData() {
  try {
    const res = await fetchProjectTrendData({ type: 'week' });
    if (res.data?.data) {
      trendData.value = res.data.data;
    }
  } catch (error) {
    console.error('Load trend data error:', error);
  }
}

/** 加载所有数据 */
async function loadAllData() {
  loading.value = true;
  try {
    await Promise.all([loadProjectStats(), loadTaskStats(), loadTrendData()]);
  } finally {
    loading.value = false;
  }
}

/** 监听项目ID变化 */
watch(
  () => props.projectId,
  () => {
    loadAllData();
  },
  { immediate: true }
);

/** 生命周期 */
onMounted(() => {
  loadAllData();
});
</script>

<template>
  <div class="project-stats">
    <NSpin :show="loading">
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <!-- 项目总数 -->
        <NGi>
          <NCard size="small" class="stat-card">
            <div class="stat-content">
              <div class="stat-icon" style="background: rgba(24, 144, 255, 0.1)">
                <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ projectStats.total }}</div>
                <div class="stat-label">项目总数</div>
              </div>
            </div>
          </NCard>
        </NGi>

        <!-- 进行中项目 -->
        <NGi>
          <NCard size="small" class="stat-card">
            <div class="stat-content">
              <div class="stat-icon" style="background: rgba(82, 196, 26, 0.1)">
                <Icon icon="ion:-trending-up-outline" aria-hidden="true" />
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ projectStats.inProgress }}</div>
                <div class="stat-label">进行中项目</div>
              </div>
            </div>
          </NCard>
        </NGi>

        <!-- 已完成项目 -->
        <NGi>
          <NCard size="small" class="stat-card">
            <div class="stat-content">
              <div class="stat-icon" style="background: rgba(250, 173, 20, 0.1)">
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ projectStats.completed }}</div>
                <div class="stat-label">已完成项目</div>
              </div>
            </div>
          </NCard>
        </NGi>

        <!-- 逾期项目 -->
        <NGi>
          <NCard size="small" class="stat-card">
            <div class="stat-content">
              <div class="stat-icon" style="background: rgba(255, 77, 79, 0.1)">
                <NIcon aria-hidden="true"><TimeOutline /></NIcon>
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ projectStats.overdue }}</div>
                <div class="stat-label">逾期项目</div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 项目状态分布 -->
      <NCard title="项目状态分布" size="small" class="chart-card">
        <div class="distribution">
          <div v-for="item in statusDistribution" :key="item.name" class="distribution-item">
            <div class="distribution-header">
              <span class="distribution-name">{{ item.name }}</span>
              <span class="distribution-value">{{ item.value }} ({{ item.percent }}%)</span>
            </div>
            <NProgress
              type="line"
              :percentage="item.percent"
              :height="8"
              :color="item.color"
              rail-color="#f0f0f0"
              :show-indicator="false"
            />
          </div>
        </div>
      </NCard>

      <!-- 任务统计 -->
      <NCard title="任务统计" size="small" class="chart-card">
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <NGi>
            <div class="task-stat-item">
              <div class="task-stat-label">总任务数</div>
              <div class="task-stat-value">{{ taskStats.total }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="task-stat-item">
              <div class="task-stat-label">进行中</div>
              <div class="task-stat-value" style="color: #1890ff">{{ taskStats.ongoing }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="task-stat-item">
              <div class="task-stat-label">已完成</div>
              <div class="task-stat-value" style="color: #52c41a">{{ taskStats.completed }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="task-stat-item">
              <div class="task-stat-label">未开始</div>
              <div class="task-stat-value" style="color: #faad14">{{ taskStats.unstarted }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="task-stat-item">
              <div class="task-stat-label">已逾期</div>
              <div class="task-stat-value" style="color: #ff4d4f">{{ taskStats.overdue }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="task-stat-item">
              <div class="task-stat-label">完成率</div>
              <div class="task-stat-value" style="color: #722ed1">{{ taskStats.completionRate }}%</div>
            </div>
          </NGi>
        </NGrid>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.project-stats {
  width: 100%;
}

.stat-card {
  border-radius: 8px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: #262626;
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: var(--text-3);
  margin-top: 4px;
}

.chart-card {
  margin-top: 16px;
  border-radius: 8px;
}

.distribution {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.distribution-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.distribution-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.distribution-name {
  font-weight: 500;
  color: #262626;
}

.distribution-value {
  font-size: 14px;
  color: var(--text-2);
}

.task-stat-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  text-align: center;
}

.task-stat-label {
  font-size: 13px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.task-stat-value {
  font-size: 24px;
  font-weight: 700;
  color: #262626;
}
</style>
