<script setup lang="ts">
/**
 * 项目概要面板
 * FlowEngine Reborn 前端项目
 */
import { computed } from 'vue';
import {
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NTag,
  NAvatar,
  NProgress,
  NIcon,
  NSpace
} from 'naive-ui';
import {
  TimeOutline
} from '@vicons/ionicons5';;;
import type { Project } from '../types';
import { PROJECT_STATUS_MAP } from '../types';

const props = defineProps<{
  project: Project;
}>();

/** 状态配置 */
const statusConfig = computed(() => {
  const status = props.project.status;
  return PROJECT_STATUS_MAP[status] || { label: status, color: 'default' };
});

/** 优先级标签 */
const priorityLabel = computed(() => {
  const priority = props.project.priority;
  const map: Record<number, { label: string; type: 'error' | 'warning' | 'info' | 'default' }> = {
    1: { label: '紧急', type: 'error' },
    2: { label: '高', type: 'warning' },
    3: { label: '中', type: 'info' },
    4: { label: '低', type: 'default' },
    5: { label: '最低', type: 'default' }
  };
  return map[priority as number] || { label: '未设置', type: 'default' };
});
</script>

<template>
  <NCard title="项目概要" size="small" :bordered="false">
    <NDescriptions :column="1" label-placement="left" size="small">
      <!-- 项目名称 -->
      <NDescriptionsItem label="项目名称">
        <div class="project-name">
          <span
            class="color-dot"
            :style="{ backgroundColor: project.color || '#1890ff' }"
          ></span>
          <span class="name-text">{{ project.name || project.title }}</span>
        </div>
      </NDescriptionsItem>

      <!-- 项目状态 -->
      <NDescriptionsItem label="项目状态">
        <NTag :type="statusConfig.color as any" size="small">
          {{ statusConfig.label }}
        </NTag>
      </NDescriptionsItem>

      <!-- 优先级 -->
      <NDescriptionsItem label="优先级">
        <NTag :type="priorityLabel.type" size="small">
          {{ priorityLabel.label }}
        </NTag>
      </NDescriptionsItem>

      <!-- 项目进度 -->
      <NDescriptionsItem label="项目进度">
        <NProgress
          type="line"
          :percentage="project.progress || 0"
          :height="16"
          :color="project.color || '#1890ff'"
          style="max-width: 200px;"
        />
      </NDescriptionsItem>

      <!-- 负责人 -->
      <NDescriptionsItem label="负责人">
        <NSpace size="small">
          <NAvatar
            v-if="project.leaderName"
            :size="24"
            :src="project.leaderAvatar"
            round
          >
            {{ project.leaderName?.charAt(0) }}
          </NAvatar>
          <span>{{ project.leaderName || '未指定' }}</span>
        </NSpace>
      </NDescriptionsItem>

      <!-- 时间信息 -->
      <NDescriptionsItem label="开始日期">
        <NSpace size="small">
          <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          <span>{{ project.startDate || '未设置' }}</span>
        </NSpace>
      </NDescriptionsItem>

      <NDescriptionsItem label="截止日期">
        <NSpace size="small">
          <NIcon aria-hidden="true"><TimeOutline /></NIcon>
          <span>{{ project.endDate || project.deadline || '未设置' }}</span>
        </NSpace>
      </NDescriptionsItem>

      <!-- 项目描述 -->
      <NDescriptionsItem label="项目描述">
        <span class="description">{{ project.description || '暂无描述' }}</span>
      </NDescriptionsItem>
    </NDescriptions>
  </NCard>
</template>

<style scoped>
.project-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.name-text {
  font-weight: 600;
}

.description {
  color: #666;
  line-height: 1.5;
}
</style>
