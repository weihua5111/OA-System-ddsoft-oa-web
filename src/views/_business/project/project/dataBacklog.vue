<script setup lang="ts">
/**
 * 数据待办视图
 * j前端参考: dataBacklog.vue
 *
 * 功能说明：
 * 1. 数据驱动的待办列表
 * 2. 任务状态统计
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NIcon, NProgress, NTag, useMessage } from 'naive-ui';
import { fetchTaskList } from '@/service/api/project';
import type { Task } from '@/types/api/project';

const message = useMessage();
const loading = ref(false);
const tasks = ref<Task[]>([]);

const todoTasks = computed(() => tasks.value.filter(t => t.status === 'unstarted' || t.status === 'ongoing'));
const completedTasks = computed(() => tasks.value.filter(t => t.status === 'completed'));
const completionRate = computed(() => {
  const total = tasks.value.length;
  if (total === 0) return 0;
  return Math.round((completedTasks.value.length / total) * 100);
});

async function loadTasks() {
  loading.value = true;
  try {
    const res = await fetchTaskList({ pageSize: 50 });
    if (res?.data) {
      tasks.value = res.data;
    }
  } catch (error) {
    console.error('加载任务失败:', error);
  } finally {
    loading.value = false;
  }
}

function handleRefresh() {
  loadTasks();
}

onMounted(() => {
  loadTasks();
});
</script>

<template>
  <div class="data-backlog-view">
    <NCard title="数据待办" :bordered="false" style="border-radius: 8px">
      <NGrid :cols="3" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
        <NGi>
          <div class="stat-card">
            <div class="stat-value">{{ tasks.length }}</div>
            <div class="stat-label">总任务</div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <div class="stat-value">{{ todoTasks.length }}</div>
            <div class="stat-label">待完成</div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <div class="stat-value">{{ completedTasks.length }}</div>
            <div class="stat-label">已完成</div>
          </div>
        </NGi>
      </NGrid>

      <div class="completion-section">
        <div class="completion-header">
          <span>完成率</span>
          <span class="completion-value">{{ completionRate }}%</span>
        </div>
        <NProgress
          type="line"
          :percentage="completionRate"
          :height="12"
          :border-radius="6"
          :fill-border-radius="6"
          status="success"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.data-backlog-view {
  padding: 16px;
  max-width: 600px;
  margin: 0 auto;
}

.stat-card {
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  text-align: center;
}

.stat-value {
  font-size: 32px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  margin-bottom: 8px;
}

.stat-label {
  font-size: 14px;
  color: var(--text-2);
}

.completion-section {
  padding: 16px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.completion-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 14px;
  color: var(--text-2);
}

.completion-value {
  font-weight: 600;
  color: #18a058;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
