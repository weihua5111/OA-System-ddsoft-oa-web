<template>
  <div class="log-cpn-item">
    <n-spin v-if="loading" description="加载中..." />
    <n-empty v-else-if="!list || list.length === 0" description="暂无日志" />
    <div v-else class="log-list">
      <div v-for="item in list" :key="item.id" class="log-item">
        <div class="log-header">
          <n-text>{{ item.operationUser }}</n-text>
          <n-text depth="3" class="log-time">{{ formatTime(item.operationDate) }}</n-text>
        </div>
        <n-text depth="3" class="log-detail">{{ item.operationDetail || item.operationType }}</n-text>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NSpin, NEmpty, NText } from 'naive-ui';

import type { FileLogItem } from '@/types/api/file';

defineProps<{
  list: FileLogItem[];
  loading?: boolean;
}>();

function formatTime(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}
</script>

<style scoped>
.log-cpn-item {
  max-height: 400px;
  overflow-y: auto;
}

.log-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.log-item {
  padding: 8px;
  background: #f9fafb;
  border-radius: 6px;
}

.log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.log-time {
  font-size: 12px;
}

.log-detail {
  font-size: 12px;
  word-break: break-all;
}
</style>
