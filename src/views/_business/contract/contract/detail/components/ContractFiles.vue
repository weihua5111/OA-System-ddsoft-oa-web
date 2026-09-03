<script setup lang="ts">
/**
 * 合同附件组件
 *
 * 显示合同的附件列表
 */
import { h } from 'vue';
import { NCard, NButton, NIcon, NSpace, NEmpty, NTag } from 'naive-ui';
;
import type { ContractFile } from '../../types';

interface Props {
  /** 附件列表 */
  list: ContractFile[];
  /** 是否可编辑 */
  editable?: boolean;
  /** 文件服务地址 */
  fileUrl?: string;
}

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  editable: false,
  fileUrl: '/api'
});

const emit = defineEmits<{
  (e: 'preview', file: ContractFile): void;
  (e: 'download', file: ContractFile): void;
  (e: 'delete', file: ContractFile): void;
}>();

/** 获取文件完整URL */
function getFileUrl(file: ContractFile): string {
  if (file.filePath) {
    return file.filePath.startsWith('http') ? file.filePath : `${props.fileUrl}${file.filePath}`;
  }
  return '#';
}

/** 获取文件类型图标颜色 */
function getFileTypeColor(fileName?: string): string {
  if (!fileName) return '#909399';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const colorMap: Record<string, string> = {
    'pdf': '#f56c6c',
    'doc': '#0088fe',
    'docx': '#0088fe',
    'xls': '#67c23a',
    'xlsx': '#67c23a',
    'ppt': '#e6a23c',
    'pptx': '#e6a23c',
    'jpg': '#909399',
    'jpeg': '#909399',
    'png': '#909399',
    'gif': '#909399',
    'zip': '#722ed1',
    'rar': '#722ed1'
  };
  return colorMap[ext] || '#909399';
}

/** 判断是否为图片 */
function isImage(fileName?: string): boolean {
  if (!fileName) return false;
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext);
}
</script>

<template>
  <NCard title="合同附件" :bordered="false">
    <div class="file-list">
      <div v-if="list.length > 0" class="file-items">
        <div v-for="file in list" :key="file.id" class="file-item">
          <div class="file-icon" :style="{ color: getFileTypeColor(file.fileName) }">
            <NIcon :component="DocumentOutline" :size="32" aria-hidden="true" />
          </div>
          <div class="file-info">
            <div class="file-name" :title="file.fileName">
              {{ file.fileName || '未知文件' }}
            </div>
            <div class="file-actions">
              <NButton
                size="tiny"
                text
                type="primary"
                @click="emit('preview', file)"
              >
                <template #icon>
                  <NIcon :component="EyeOutline" aria-hidden="true" />
                </template>
                查看
              </NButton>
              <NButton
                size="tiny"
                text
                type="info"
                @click="emit('download', file)"
              >
                <template #icon>
                  <NIcon :component="DownloadOutline" aria-hidden="true" />
                </template>
                下载
              </NButton>
              <NButton
                v-if="editable"
                size="tiny"
                text
                type="error"
                @click="emit('delete', file)"
              >
                <template #icon>
                  <NIcon :component="TrashOutline" aria-hidden="true" />
                </template>
                删除
              </NButton>
            </div>
          </div>
        </div>
      </div>

      <NEmpty v-else description="暂无附件" :icon="() => h(NIcon, null, { component: DocumentOutline })" />
    </div>
  </NCard>
</template>

<style scoped>
.file-list {
  padding: 8px 0;
}

.file-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.file-item:hover {
  background: #f0f0f0;
}

.file-icon {
  flex-shrink: 0;
}

.file-info {
  flex: 1;
  min-width: 0;
}

.file-name {
  font-size: 13px;
  color: #333;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
}

.file-actions {
  display: flex;
  gap: 8px;
}
</style>
