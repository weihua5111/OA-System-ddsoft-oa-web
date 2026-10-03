<script setup lang="ts">
/**
 * 批量操作条：有选中项时淡入并接管命令栏右侧。
 *
 * 原实现选中文件后没有任何批量入口，用户只能右键逐个操作，
 * 多选列形同虚设。这里把高频批量动作集中成一条，取消选择即退回命令栏。
 */
import { NButton, NDivider, NIcon } from 'naive-ui';
import {
  CloseOutline,
  CopyOutline,
  DownloadOutline,
  FolderOpenOutline,
  ShareSocialOutline,
  TrashOutline
} from '@vicons/ionicons5';

interface Props {
  count: number;
}

defineProps<Props>();

const emit = defineEmits<{
  (e: 'download'): void;
  (e: 'move'): void;
  (e: 'copy'): void;
  (e: 'share'): void;
  (e: 'delete'): void;
  (e: 'clear'): void;
}>();

defineOptions({
  name: 'FileSelectionBar'
});
</script>

<template>
  <div class="file-selectionbar">
    <span class="selectionbar-count">已选 {{ count }} 项</span>
    <NDivider vertical />
    <div class="selectionbar-actions">
      <NButton size="small" secondary @click="emit('download')">
        <template #icon>
          <NIcon>
            <DownloadOutline />
          </NIcon>
        </template>
        下载
      </NButton>
      <NButton size="small" secondary @click="emit('move')">
        <template #icon>
          <NIcon>
            <FolderOpenOutline />
          </NIcon>
        </template>
        移动
      </NButton>
      <NButton size="small" secondary @click="emit('copy')">
        <template #icon>
          <NIcon>
            <CopyOutline />
          </NIcon>
        </template>
        复制
      </NButton>
      <NButton size="small" secondary @click="emit('share')">
        <template #icon>
          <NIcon>
            <ShareSocialOutline />
          </NIcon>
        </template>
        共享
      </NButton>
      <NButton size="small" secondary type="error" @click="emit('delete')">
        <template #icon>
          <NIcon>
            <TrashOutline />
          </NIcon>
        </template>
        删除
      </NButton>
    </div>
    <NButton size="small" quaternary @click="emit('clear')">
      <template #icon>
        <NIcon>
          <CloseOutline />
        </NIcon>
      </template>
      取消选择
    </NButton>
  </div>
</template>

<style scoped lang="scss">
.file-selectionbar {
  display: flex;
  align-items: center;
  gap: 8px;
  animation: selectionbar-in 0.18s ease-out;
}

.selectionbar-count {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
}

.selectionbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

@keyframes selectionbar-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .file-selectionbar {
    animation: none;
  }
}
</style>
