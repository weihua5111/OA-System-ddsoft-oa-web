<script setup lang="ts">
/**
 * 树形表格项组件
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import type { GanttTaskNode } from './types';

const props = defineProps<{
  model: GanttTaskNode;
  root?: number;
  nodes?: number;
  trees?: GanttTaskNode[];
}>();

const emit = defineEmits<{
  (e: 'handlerExpand', model: GanttTaskNode): void;
}>();

// 是否是根节点
const isRoot = computed(() => props.root === 0);

// 行样式
const rowClass = computed(() => {
  return props.root === 0 ? 'tree-row root' : 'tree-row child';
});

// 状态映射
function getStatusType(status?: string): 'default' | 'primary' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'primary',
    '2': 'error',
    '3': 'success',
    '4': 'warning'
  };
  return map[status || ''] || 'default';
}

function getStatusLabel(status?: string): string {
  const map: Record<string, string> = {
    '0': '未开始',
    '1': '进行中',
    '2': '已超时',
    '3': '已完成',
    '4': '已暂停'
  };
  return map[status || ''] || '未知';
}

// 展开/折叠
function handleExpand() {
  emit('handlerExpand', props.model);
}
</script>

<template>
  <div :class="rowClass">
    <!-- 任务行 -->
    <div class="task-row">
      <div class="task-name">
        <span
          v-if="model.children && model.children.length > 0"
          class="expand-icon"
          :class="{ expanded: model.isExpand }"
          @click="handleExpand"
        ></span>
        <span class="name-text" :title="model.name">{{ model.name }}</span>
      </div>
      <div class="task-manager">{{ model.managerName || '-' }}</div>
      <div class="task-status">
        <NTag :type="getStatusType(model.status)" size="small">
          {{ getStatusLabel(model.status) }}
        </NTag>
      </div>
      <div class="task-date">{{ model.startDate || '-' }}</div>
      <div class="task-date">{{ model.endDate || '-' }}</div>
    </div>

    <!-- 子任务 -->
    <div v-if="model.isExpand && model.children && model.children.length > 0" class="children-container">
      <TreeItem
        v-for="(child, index) in model.children"
        :key="child.id || index"
        :model="child"
        :root="1"
        :nodes="model.children.length"
        :trees="model.children"
        @handler-expand="m => emit('handlerExpand', m)"
      />
    </div>
  </div>
</template>

<style scoped>
.tree-row {
  border-bottom: 1px solid var(--line-color);
}

.tree-row.root {
  background: var(--hover-bg-color);
}

.tree-row.child {
  background: rgb(var(--container-bg-color));
  padding-left: 30px;
}

.task-row {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  height: 40px;
  line-height: 40px;
}

.task-name {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.expand-icon {
  width: 0;
  height: 0;
  border-style: solid;
  border-width: 5px;
  border-color: transparent transparent transparent #aaaaaa;
  cursor: pointer;
  transition: transform 0.2s;
}

.expand-icon.expanded {
  transform: rotate(90deg);
}

.name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-manager {
  width: 100px;
  text-align: center;
}

.task-status {
  width: 100px;
  text-align: center;
}

.task-date {
  width: 120px;
  text-align: center;
}

.children-container {
  border-top: none;
}
</style>
