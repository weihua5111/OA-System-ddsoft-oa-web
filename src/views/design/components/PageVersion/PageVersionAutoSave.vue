<!-- 20260321-阙文涛-部署于编辑器布局，仅负责启动/销毁页面版本自动保存定时器（无 UI）-->
<script lang="ts" setup>
import { onMounted, onUnmounted } from 'vue';
import { usePageVersionStore } from '@/views/design/store/modules/pageVersion';

const pv = usePageVersionStore();

onMounted(() => {
  // 20260321-阙文涛-进入编辑器后启动定时自动版本（仅本地。有变化时才写入）
  pv.startAutoSaveTimer();
});

onUnmounted(() => {
  pv.stopAutoSaveTimer();
});
</script>

<template>
  <span style="display: none" aria-hidden="true" />
</template>
