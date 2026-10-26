<script setup lang="ts">
/**
 * 引导式空状态（P2-6/7）：替代裸 n-empty「暂无文件」。
 *
 * 空目录是用户第一次上手的地方，给足「怎么把内容放进来」的引导：
 * - 主行动：上传（呼应命令栏唯一主操作，颜色/文案一致）
 * - 次级行动：新建文件夹
 * - 辅助提示：支持拖拽文件到此、以及 Ctrl+A/快捷键等简短指引
 * 只在真正为空且非回收站/分享等特殊场景显示，避免误导。
 */
import { NButton, NIcon } from 'naive-ui';
import { CloudUploadOutline, FolderOutline } from '@vicons/ionicons5';
import { $t } from '@/locales';

defineProps<{
  /** 是否允许新建/上传（回收站等只读视图禁止引导新建） */
  allowCreate?: boolean;
}>();

defineEmits<{
  (e: 'upload'): void;
  (e: 'create-folder'): void;
}>();

defineOptions({
  name: 'FileEmptyState'
});
</script>

<template>
  <div class="file-empty">
    <div class="empty-art" aria-hidden="true">
      <NIcon size="64"><CloudUploadOutline /></NIcon>
    </div>
    <p class="empty-title">
      {{ allowCreate === false ? $t('filemanager.empty.titleReadOnly') : $t('filemanager.empty.title') }}
    </p>
    <p v-if="allowCreate !== false" class="empty-hint">{{ $t('filemanager.empty.hint') }}</p>
    <div v-if="allowCreate !== false" class="empty-actions">
      <NButton type="primary" @click="$emit('upload')">
        <template #icon>
          <NIcon><CloudUploadOutline /></NIcon>
        </template>
        {{ $t('filemanager.empty.upload') }}
      </NButton>
      <NButton quaternary @click="$emit('create-folder')">
        <template #icon>
          <NIcon><FolderOutline /></NIcon>
        </template>
        {{ $t('filemanager.empty.createFolder') }}
      </NButton>
    </div>
    <p v-if="allowCreate !== false" class="empty-shortcut">{{ $t('filemanager.empty.shortcut') }}</p>
  </div>
</template>

<style scoped lang="scss">
.file-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
  gap: 6px;
  color: var(--fm-text-inherit-muted);

  .empty-art {
    color: var(--fm-primary-alt);
    opacity: 0.85;
    margin-bottom: 8px;
  }

  .empty-title {
    font-size: 15px;
    font-weight: 500;
    color: var(--fm-text-inherit);
    margin: 0;
  }

  .empty-hint {
    font-size: 13px;
    margin: 0;
  }

  .empty-actions {
    display: flex;
    gap: 12px;
    margin-top: 12px;
  }

  .empty-shortcut {
    font-size: 12px;
    margin: 12px 0 0;
    opacity: 0.75;
  }
}
</style>
