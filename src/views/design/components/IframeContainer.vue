<script lang="ts" setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const props = defineProps<{
  url: string;
  width?: string | number;
  height?: string | number;
}>();

const iframeRef = ref<HTMLIFrameElement | null>(null);
const loading = ref(true);
const currentSrc = ref('');
const iframeReady = ref(false);
let messageTimeout: ReturnType<typeof setTimeout> | null = null;

// 监听来自 iframe 的消息
const handleIframeMessage = (event: MessageEvent) => {
  if (!event.data) return;

  if (messageTimeout) {
    clearTimeout(messageTimeout);
    messageTimeout = null;
  }

  if (event.data.type === 'READY') {
    iframeReady.value = true;
    loading.value = false;
  } else if (event.data.type === 'NAVIGATE_DONE') {
    loading.value = false;
  }
};

// iframe 加载完成
const onIframeLoad = () => {
  setTimeout(() => {
    iframeReady.value = true;
    loading.value = false;
  }, 100);
};

// 计算完整URL
const getFullUrl = (url: string) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const { protocol, host } = window.location;
  return `${protocol}//${host}${url.startsWith('/') ? '' : '/'}${url}`;
};

// 从URL中提取路径
const getPathFromUrl = (url: string) => {
  if (!url) return '';
  try {
    const urlObj = new URL(url);
    return urlObj.pathname + urlObj.search + urlObj.hash;
  } catch {
    return url;
  }
};

// 通过 postMessage 让 iframe 内部路由跳转
const navigateInIframe = (url: string) => {
  if (!iframeRef.value?.contentWindow) return false;

  try {
    iframeRef.value.contentWindow.postMessage(
      {
        type: 'NAVIGATE',
        path: getPathFromUrl(url)
      },
      '*'
    );
    return true;
  } catch (e) {
    return false;
  }
};

// 监听URL变化
watch(
  () => props.url,
  newUrl => {
    if (!newUrl || !iframeRef.value) return;

    const fullUrl = getFullUrl(newUrl);
    if (fullUrl === currentSrc.value) return;

    currentSrc.value = fullUrl;

    // 优先使用 postMessage 进行内部导航
    if (iframeReady.value && navigateInIframe(fullUrl)) {
      loading.value = true;
      messageTimeout = setTimeout(() => {
        loading.value = false;
      }, 300);
      return;
    }

    // 后备：直接修改 src
    loading.value = true;
    iframeReady.value = false;
    iframeRef.value.src = fullUrl;
  },
  { immediate: false }
);

// 初始化
onMounted(() => {
  window.addEventListener('message', handleIframeMessage);

  if (props.url && iframeRef.value) {
    const fullUrl = getFullUrl(props.url);
    currentSrc.value = fullUrl;
    iframeRef.value.src = fullUrl;
  }
});

onUnmounted(() => {
  window.removeEventListener('message', handleIframeMessage);
  if (messageTimeout) {
    clearTimeout(messageTimeout);
  }
});

// 样式
const containerStyle = computed(() => ({
  width: typeof props.width === 'number' ? `${props.width}px` : props.width || '100%',
  height: typeof props.height === 'number' ? `${props.height}px` : props.height || '100%',
  position: 'relative' as const,
  overflow: 'hidden'
}));

const iframeStyle = computed(() => ({
  width: '100%',
  height: '100%',
  border: 'none',
  display: 'block',
  opacity: loading.value ? 0.3 : 1,
  transition: 'opacity 0.08s'
}));
</script>

<template>
  <!-- 20260112-陈伟华-性能优化：使用 postMessage 双向通信，实现快速路由切换 -->
  <div class="iframe-container" :style="containerStyle">
    <div v-if="loading" class="iframe-loading">
      <div class="loading-spinner"></div>
    </div>
    <iframe ref="iframeRef" :style="iframeStyle" frameborder="0" allowfullscreen loading="eager" @load="onIframeLoad" />
  </div>
</template>

<style lang="scss" scoped>
.iframe-container {
  position: relative;
  overflow: hidden;
}

.iframe-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
  pointer-events: none;
}

.loading-spinner {
  width: 24px;
  height: 24px;
  border: 2px solid #e0e0e0;
  border-top-color: #409eff;
  border-radius: 50%;
  animation: spin 0.5s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
