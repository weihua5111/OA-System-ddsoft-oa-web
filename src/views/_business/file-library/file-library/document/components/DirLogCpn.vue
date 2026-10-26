<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { NEmpty, NSpin, NText } from 'naive-ui';
import { fetchGetFolderLog } from '@/service/api/file';
import { useFileStore } from '@/store/modules/file';
import type { FileLogItem } from '@/types/api/file';
import { $t } from '@/locales';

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

<template>
  <div class="dir-log-cpn">
    <NSpin v-if="loading" />
    <NEmpty v-else-if="!logList || logList.length === 0" :description="$t('fileLibrary.log.noLogs')" />
    <div v-else class="log-list">
      <div v-for="item in logList" :key="item.id" class="log-item">
        <div class="log-header">
          <NText>{{ item.operationUser }}</NText>
          <NText depth="3" class="log-time">{{ formatTime(item.operationDate) }}</NText>
        </div>
        <NText depth="3" class="log-detail">{{ item.operationDetail || item.operationType }}</NText>
      </div>
    </div>
  </div>
</template>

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
