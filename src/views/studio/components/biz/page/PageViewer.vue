<!--
  20261006-chenweihua
  PageViewer — 页面容器（iframe 嵌入）
  替代 design/editor 中散落在 useHandleCreate 和 index.vue 的占位逻辑
  20261217-chenweihua：三根灰条的骨架屏按要求去掉。它本身还有个死状态 ——
  loaded 只由 iframe 的 @load 置真，而没配 URL 时压根不渲染 iframe，骨架就永久留在画布上，
  和下面的「配置页面 URL」占位叠在一起（截图里那三条灰杠）。骨架形状与真实页面无关，
  去掉后未加载期间直接露出容器底色，等 iframe 淡入即可。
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
