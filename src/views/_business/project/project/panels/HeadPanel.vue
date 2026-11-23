<script setup lang="ts">
/**
 * 头部面板组件
 * j前端参考: headPanel.vue
 *
 * 功能说明：
 * 1. 项目头部信息展示
 * 2. 统计数据快速入口
 * 3. 项目状态显示
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NCard, NIcon, NProgress, NTag, useMessage } from 'naive-ui';
import { PersonOutline, TimeOutline } from '@vicons/ionicons5';
import type { Project } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'edit'): void;
  (e: 'refresh'): void;
}>();
const router = useRouter();
const message = useMessage();

interface Props {
  project?: Project;
}

/**
 * 获取状态类型
 */
function getStatusType(status: string | undefined): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const map: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    '1': 'info',
    '2': 'success',
    '3': 'warning',
    '4': 'error'
  };
  return map[status || ''] || 'default';
}

/**
 * 获取状态文本
 */
function getStatusText(status: string | undefined): string {
  const map: Record<string, string> = {
    '1': '进行中',
    '2': '已完成',
    '3': '已暂停',
    '4': '已取消'
  };
  return map[status || ''] || '未知';
}

/**
 * 编辑项目
 */
function handleEdit() {
  emit('edit');
}

/**
 * 刷新
 */
function handleRefresh() {
  emit('refresh');
}
</script>

<template>
  <div class="head-panel">
    <NCard :bordered="false" :body-style="{ padding: '16px' }" style="border-radius: 8px">
      <div class="project-header">
        <!-- 项目信息 -->
        <div class="project-info">
          <div class="project-title-row">
            <h2 class="project-title">{{ project?.title || '未命名项目' }}</h2>
            <NTag :type="getStatusType(project?.status)" size="small">
              {{ getStatusText(project?.status) }}
            </NTag>
          </div>
          <div class="project-meta">
            <span v-if="project?.leaderName" class="meta-item">
              <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
              {{ project.leaderName }}
            </span>
            <span v-if="project?.startDate" class="meta-item">
              <NIcon :component="TimeOutline" :size="14" aria-hidden="true" />
              {{ project.startDate }}
            </span>
          </div>
        </div>

        <!-- 进度信息 -->
        <div class="project-progress">
          <div class="progress-label">
            <span>项目进度</span>
            <span class="progress-value">{{ project?.progress || 0 }}%</span>
          </div>
          <NProgress
            type="line"
            :percentage="project?.progress || 0"
            :height="8"
            :border-radius="4"
            :fill-border-radius="4"
            :color="project?.status === '2' ? '#18a058' : '#0088fe'"
            status="success"
          />
        </div>

        <!-- 操作按钮 -->
        <div class="project-actions">
          <NButton type="primary" @click="handleEdit">编辑项目</NButton>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.head-panel {
  width: 100%;
}

.project-header {
  display: flex;
  align-items: center;
  gap: 24px;
}

.project-info {
  flex: 1;
  min-width: 0;
}

.project-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.project-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
}

.project-meta {
  display: flex;
  align-items: center;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-2);
}

.project-progress {
  width: 200px;
  flex-shrink: 0;
}

.progress-label {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.progress-value {
  font-weight: 600;
  color: var(--text-1);
}

.project-actions {
  flex-shrink: 0;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
