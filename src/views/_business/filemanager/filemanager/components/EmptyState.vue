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
// 20261030-陈伟华：空状态主视觉复用列表同款 Windows 11 风格文件夹图标（type="folder"），
// 原先用云上传图标，既与「文件夹为空」的语义不符，也和列表里的文件夹图标不一致
import FileIcons from './FileIcons.vue';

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
      <FileIcons type="folder" :size="64" />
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
      <NButton class="empty-folder-btn" quaternary @click="$emit('create-folder')">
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
    // 20261030-陈伟华：换成彩色 Windows 11 文件夹后图标自带填充，不再需要 color 继承；
    // 略微降透明度保持空状态的弱化观感，line-height 归零去掉行内 svg 的基线留白
    opacity: 0.9;
    margin-bottom: 8px;
    line-height: 0;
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

    // 20261114-chenweihua：按设计稿给「新建文件夹」次级按钮加浅灰底（quaternary 默认透明）
    // 20261115-chenweihua：P3-04 改用主题令牌，暗色模式自动适配（原 #ebebeb 硬编码浅色）
    .empty-folder-btn {
      background-color: var(--fm-bg-soft);
    }
  }

  .empty-shortcut {
    font-size: 12px;
    margin: 12px 0 0;
    opacity: 0.75;
  }
}
</style>
