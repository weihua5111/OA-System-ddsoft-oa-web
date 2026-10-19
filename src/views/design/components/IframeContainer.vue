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

// 计算 iframe 的 origin。
// 20261019-安全加固：postMessage 的目标 origin、以及事件来源校验，都要用它。
const getIframeOrigin = (): string | null => {
  const src = currentSrc.value || getFullUrl(props.url);
  if (!src) return null;
  try {
    // 第二个参数给 window.location.href，兼容 src 是相对路径的情况
    return new URL(src, window.location.href).origin;
  } catch {
    return null;
  }
};

// 监听来自 iframe 的消息
// 20261019-安全加固：原先对**任何来源**的 message 都照单全收（既不校验 event.origin，
// 也不校验 event.source）。任何能对本窗口 postMessage 的上下文（被同页其它 iframe 引用、
// window.opener、用户另开的标签页等）只要发一条 { type: 'READY' } 或 { type: 'NAVIGATE_DONE' }，
// 就能把 loading 置为 false，让半成品页面提前可见、或掩盖真实的加载失败。
// 现在双保险：来源窗口必须就是本组件自己的 iframe，且 origin 必须与当前 src 一致。
const handleIframeMessage = (event: MessageEvent) => {
  // 主判据：只认本组件 iframe 自己发出来的消息（跨域/同域都成立）
  if (event.source !== iframeRef.value?.contentWindow) return;

  // 副判据：origin 与当前 iframe 地址一致。
  // getIframeOrigin() 取不到时只保留上面的 source 判据 —— source 已足够保证
  // 「消息来自这个 iframe」，此时放宽 origin 不引入新的攻击面。
  const expectedOrigin = getIframeOrigin();
  if (expectedOrigin && event.origin !== expectedOrigin) return;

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
// 20261019-安全加固：目标 origin 由 '*' 改为 iframe 真实 origin。
// '*' 意味着即使 iframe 在此期间被重定向到别的站点，这条 NAVIGATE 指令也会照发不误。
// 取不到 origin 时直接返回 false，由调用方走「直接改 src」的后备分支（见 watch），
// 不用 '*' 兜底。
const navigateInIframe = (url: string) => {
  if (!iframeRef.value?.contentWindow) return false;

  const targetOrigin = getIframeOrigin();
  if (!targetOrigin) return false;

  try {
    iframeRef.value.contentWindow.postMessage(
      {
        type: 'NAVIGATE',
        path: getPathFromUrl(url)
      },
      targetOrigin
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
