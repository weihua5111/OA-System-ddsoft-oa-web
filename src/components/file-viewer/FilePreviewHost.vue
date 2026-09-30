<script setup lang="ts">
/**
 * 挂在 App 根节点：
 * 1) 全站唯一预览弹窗
 * 2) 自动拦截「点文件」→ 统一预览（业务页无需再对接）
 */
import { onMounted, onUnmounted } from 'vue';
import CascadeFilePreviewModal from './CascadeFilePreviewModal.vue';
import { installFilePreviewAutoOpen, uninstallFilePreviewAutoOpen } from './file-preview-auto';
import { syncKkStatusFromBackend } from './kk-availability';
import { closeFilePreview, downloadCurrentPreviewFile, useFilePreviewState } from './open-file-preview';
import { prefetchFilePreviewEngines } from './prefetch-engines';

defineOptions({ name: 'FilePreviewHost' });

const state = useFilePreviewState();

function onUpdateShow(show: boolean) {
  if (!show) closeFilePreview();
  else state.show = true;
}

onMounted(() => {
  installFilePreviewAutoOpen();
  // 登录进系统后问一次后台：kk 是否就绪作为后端降级通道；同步后预热（Flyfish 始终预热）
  void syncKkStatusFromBackend().finally(() => {
    prefetchFilePreviewEngines();
  });
});

onUnmounted(() => {
  uninstallFilePreviewAutoOpen();
});
</script>

<template>
  <CascadeFilePreviewModal
    :show="state.show"
    :file-name="state.fileName"
    :file-href="state.fileHref"
    :viewer-url="state.viewerUrl"
    :file-id="state.fileId"
    :title="state.title"
    :skip-online="state.skipOnline"
    :skip-reason="state.skipReason"
    @update:show="onUpdateShow"
    @download="downloadCurrentPreviewFile"
  />
</template>
