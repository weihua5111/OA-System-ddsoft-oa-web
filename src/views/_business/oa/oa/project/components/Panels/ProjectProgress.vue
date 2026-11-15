<script setup lang="ts">
/**
 * 进度面板
 * FlowEngine Reborn 前端项目
 */
import { computed, onMounted, ref } from 'vue';
import { NCard, NGi, NGrid, NIcon, NProgress, NSpin, NStatistic, useMessage } from 'naive-ui';
import { AlertCircleOutline, TimeOutline } from '@vicons/ionicons5';
import type { TaskStatistics } from '../../types';
import { fetchTaskStatistics } from '../../api';

const props = defineProps<{
  projectId?: string;
}>();

const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 统计数据 */
const taskStats = ref<TaskStatistics>({
  total: 0,
  unstarted: 0,
  ongoing: 0,
  completed: 0,
  overdue: 0,
  completionRate: 0
});

/** 加载任务统计 */
async function loadTaskStats() {
  loading.value = true;
  try {
    const res = await fetchTaskStatistics(props.projectId);
    if (res.data?.data) {
      taskStats.value = res.data.data;
    }
  } catch (error) {
    console.error('Load task statistics error:', error);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadTaskStats();
});
</script>

<template>
  <NCard title="项目进度" size="small" :bordered="false">
    <NSpin :show="loading">
      <!-- 完成率 -->
      <div class="completion-rate">
        <NProgress
          type="circle"
          :percentage="taskStats.completionRate"
          :stroke-width="12"
          :width="120"
          status="success"
        >
          <div class="rate-content">
            <div class="rate-value">{{ taskStats.completionRate }}%</div>
            <div class="rate-label">完成率</div>
          </div>
        </NProgress>
      </div>

      <!-- 任务统计 -->
      <NGrid :cols="2" :x-gap="12" :y-gap="12" class="stats-grid">
        <NGi>
          <div class="stat-item">
            <NIcon aria-hidden="true"><TimeOutline /></NIcon>
            <div class="stat-content">
              <div class="stat-value">{{ taskStats.total }}</div>
              <div class="stat-label">总任务数</div>
            </div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-item">
            <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
            <div class="stat-content">
              <div class="stat-value">{{ taskStats.unstarted }}</div>
              <div class="stat-label">未开始</div>
            </div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-item">
            <NIcon aria-hidden="true"><TimeOutline /></NIcon>
            <div class="stat-content">
              <div class="stat-value">{{ taskStats.ongoing }}</div>
              <div class="stat-label">进行中</div>
            </div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-item">
            <NIcon aria-hidden="true"><TimeOutline /></NIcon>
            <div class="stat-content">
              <div class="stat-value">{{ taskStats.overdue }}</div>
              <div class="stat-label">已逾期</div>
            </div>
          </div>
        </NGi>
      </NGrid>

      <!-- 完成进度条 -->
      <div class="progress-section">
        <div class="progress-item">
          <div class="progress-label">
            <span>已完成</span>
            <span>{{ taskStats.completed }} / {{ taskStats.total }}</span>
          </div>
          <NProgress
            type="line"
            :percentage="Math.round((taskStats.completed / (taskStats.total || 1)) * 100)"
            :height="8"
            color="#52c41a"
            rail-color="#f0f0f0"
          />
        </div>
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.completion-rate {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

.rate-content {
  text-align: center;
}

.rate-value {
  font-size: 24px;
  font-weight: 700;
  color: #52c41a;
}

.rate-label {
  font-size: 12px;
  color: var(--text-3);
}

.stats-grid {
  margin-top: 16px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.stat-content {
  flex: 1;
}

.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: #262626;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
}

.progress-section {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.progress-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.progress-label {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-2);
}
</style>
