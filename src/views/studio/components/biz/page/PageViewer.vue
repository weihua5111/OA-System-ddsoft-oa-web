<!--
  20261006-chenweihua
  PageViewer — 页面容器（iframe 嵌入）
  替代 design/editor 中散落在 useHandleCreate 和 index.vue 的占位逻辑
  独立组件、自包含，支持骨架屏过渡
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * PageViewer — 页面 iframe 容器
 */
import { ref } from 'vue';
import type { PageConfig } from '../../../types/business';

interface Props {
  config: PageConfig;
  width?: number;
  height?: number;
}

withDefaults(defineProps<Props>(), {
  width: 400,
  height: 300
});

const loaded = ref(false);
</script>

<template>
  <div class="page-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <div v-if="!loaded" class="page-viewer__skeleton">
      <div class="page-viewer__skeleton-bar" />
      <div class="page-viewer__skeleton-bar page-viewer__skeleton-bar--short" />
      <div class="page-viewer__skeleton-bar page-viewer__skeleton-bar--medium" />
    </div>
    <iframe
      v-if="config.url"
      :src="config.url"
      class="page-viewer__iframe"
      :class="{ 'is-loaded': loaded }"
      frameborder="0"
      @load="loaded = true"
    />
    <div v-else class="page-viewer__placeholder">
      <i class="i-lucide-file-text" />
      <span>配置页面 URL</span>
    </div>
  </div>
</template>

<style scoped>
.page-viewer {
  width: 100%;
  height: 100%;
  position: relative;
  background: #f9fafb;
  border-radius: 8px;
  overflow: hidden;
}
.page-viewer__iframe {
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.3s ease;
}
.page-viewer__iframe.is-loaded {
  opacity: 1;
}
.page-viewer__skeleton {
  position: absolute;
  inset: 0;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #f9fafb;
}
.page-viewer__skeleton-bar {
  height: 16px;
  background: linear-gradient(90deg, #e5e7eb 25%, #f3f4f6 50%, #e5e7eb 75%);
  background-size: 200% 100%;
  border-radius: 4px;
  animation: skeleton-shimmer 1.5s infinite;
}
.page-viewer__skeleton-bar--short {
  width: 40%;
}
.page-viewer__skeleton-bar--medium {
  width: 70%;
}
@keyframes skeleton-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}
.page-viewer__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #9ca3af;
}
.page-viewer__placeholder i {
  width: 32px;
  height: 32px;
}
</style>
