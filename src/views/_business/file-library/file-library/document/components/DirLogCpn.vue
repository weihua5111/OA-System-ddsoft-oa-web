<template>
  <div class="dir-log-cpn">
    <n-spin v-if="loading" />
    <n-empty v-else-if="!logList || logList.length === 0" description="暂无日志" />
    <div v-else class="log-list">
      <div v-for="item in logList" :key="item.id" class="log-item">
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
import { ref, onMounted } from 'vue';
import { NSpin, NEmpty, NText } from 'naive-ui';

import { useFileStore } from '@/store/modules/file';
import { fetchGetFolderLog } from '@/service/api/file';
import type { FileLogItem } from '@/types/api/file';

const fileStore = useFileStore();

const loading = ref(false);
const logList = ref<FileLogItem[]>([]);

async function loadLog() {
  const target = fileStore.target as any;
  if (!target?.id) return;
  
  loading.value = true;
  try {
    const res = await fetchGetFolderLog({ fileId: target.id });
    if (res.code === 0 || res.code === '0') {
      logList.value = res.data || [];
    }
  } catch (error) {
    console.error('获取文件夹日志失败:', error);
  }
  loading.value = false;
}

function formatTime(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${month}-${day} ${hours}:${minutes}`;
}

onMounted(() => {
  loadLog();
});
</script>

<style scoped>
.dir-log-cpn {
  padding: 12px;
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
