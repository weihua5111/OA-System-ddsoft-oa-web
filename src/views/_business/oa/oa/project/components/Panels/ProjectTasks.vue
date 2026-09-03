<script setup lang="ts">
/**
 * 任务面板
 * FlowEngine Reborn 前端项目
 */
import { ref, onMounted } from 'vue';
import {
  NCard,
  NSpin,
  NEmpty,
  NButton,
  NIcon,
  NTag,
  NSpace,
  NScrollbar
} from 'naive-ui';
import {
  AddOutline,
  TimeOutline
} from '@vicons/ionicons5';;;
import type { Task } from '../../types';
import { fetchProjectTaskList } from '../../api';

const props = defineProps<{
  projectId?: string;
}>();

/** 加载状态 */
const loading = ref(false);

/** 任务列表 */
const tasks = ref<Task[]>([]);

/** 任务状态映射 */
const statusMap: Record<number, { label: string; color: string }> = {
  0: { label: '未分配', color: 'default' },
  1: { label: '未开始', color: 'warning' },
  2: { label: '进行中', color: 'primary' },
  3: { label: '已延期', color: 'error' },
  4: { label: '暂停', color: 'warning' },
  5: { label: '已完成', color: 'success' },
  9: { label: '已完成', color: 'success' }
};

/** 加载任务列表 */
async function loadTasks() {
  if (!props.projectId) return;
  
  loading.value = true;
  try {
    const res = await fetchProjectTaskList(props.projectId, { pageSize: 10 });
    if (res.data?.data) {
      tasks.value = res.data.data.list || [];
    }
  } catch (error) {
    console.error('Load tasks error:', error);
  } finally {
    loading.value = false;
  }
}

/** 获取状态配置 */
function getStatusConfig(status: number) {
  return statusMap[status] || { label: '未知', color: 'default' };
}

onMounted(() => {
  loadTasks();
});
</script>

<template>
  <NCard title="项目任务" size="small" :bordered="false">
    <template #header-extra>
      <NButton text type="primary" size="small">
        <template #icon>
          <NIcon aria-hidden="true"><AddOutline /></NIcon>
        </template>
        创建
      </NButton>
    </template>
    
    <NSpin :show="loading">
      <NEmpty v-if="tasks.length === 0" description="暂无任务" size="small" />
      
      <NScrollbar v-else style="max-height: 300px;">
        <div class="task-list">
          <div v-for="task in tasks" :key="task.id" class="task-item">
            <div class="task-info">
              <div class="task-title">{{ task.title }}</div>
              <div class="task-meta">
                <NTag :type="getStatusConfig(task.status).color as any" size="small">
                  {{ getStatusConfig(task.status).label }}
                </NTag>
                <span v-if="task.deadline" class="task-deadline">
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                  {{ task.deadline }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </NScrollbar>
    </NSpin>
  </NCard>
</template>

<style scoped>
.task-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition: background 0.2s;
}

.task-item:hover {
  background: #f0f0f0;
}

.task-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-title {
  font-weight: 500;
  color: #262626;
  line-height: 1.4;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.task-deadline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #8c8c8c;
}
</style>
