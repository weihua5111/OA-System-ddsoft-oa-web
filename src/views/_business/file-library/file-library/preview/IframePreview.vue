<script setup lang="tsx">
/**
 * Iframe 通用预览组件
 *
 * 用于不支持直接预览的文件格式，通过后端转换服务进行预览
 */
import { ref, computed, onMounted, watch } from 'vue';
import { NSpin, NEmpty, NButton, NIcon, useMessage } from 'naive-ui';


defineOptions({
  name: 'IframePreview'
});

interface Props {
  /** 预览 URL */
  src: string;
  /** 文件信息 */
  fileInfo?: {
    fileShowName?: string;
    fileHref?: string;
  };
  /** 基础 URL（用于构建完整预览地址） */
  baseUrl?: string;
  /** 高度 */
  height?: string | number;
}

const props = withDefaults(defineProps<Props>(), {
  height: 600
});

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
}>();

const message = useMessage();

// 状态
const loading = ref(true);
const iframeLoaded = ref(false);
const errorMessage = ref('');

// 计算预览 URL
const previewUrl = computed(() => {
  if (!props.src) return '';

  // 如果是完整 URL，直接返回
  if (props.src.startsWith('http://') || props.src.startsWith('https://')) {
    return props.src;
  }

  // 如果是 API 路径，添加 /api 前缀
  if (props.src.startsWith('/api')) {
    return props.src;
  }

  // 否则作为相对路径处理
  return `/api${props.src}`;
});

// 计算高度样式
const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height || '600px';
  return { height: h };
});

// iframe 加载完成
function handleLoad() {
  loading.value = false;
  iframeLoaded.value = true;
  emit('load');
}

// iframe 加载错误
function handleError() {
  loading.value = false;
  errorMessage.value = '文档加载失败，请检查网络或尝试下载查看';
  message.error('预览加载失败');
  emit('error', new Error(errorMessage.value));
}

// 下载文件
function handleDownload() {
  if (!props.fileInfo?.fileHref) return;

  const url = `/api${props.fileInfo.fileHref}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = props.fileInfo.fileShowName || 'file';
  link.target = '_blank';
  link.click();
}

// 重新加载
function handleReload() {
  loading.value = true;
  iframeLoaded.value = false;
  // 通过改变 key 强制刷新 iframe
  const iframe = document.querySelector('.preview-iframe') as HTMLIFrameElement;
  if (iframe) {
    iframe.src = previewUrl.value;
  }
}

// 监听 src 变化
watch(
  () => props.src,
  () => {
    loading.value = true;
    iframeLoaded.value = false;
  }
);

onMounted(() => {
  // 初始化
});
</script>

<template>
  <div class="iframe-preview-container" :style="contentHeightStyle">
    <!-- 加载状态 -->
    <div v-if="loading && !iframeLoaded" class="preview-loading">
      <NSpin size="large" />
      <div class="loading-text">正在加载预览...</div>
    </div>

    <!-- 错误状态 -->
    <div v-if="errorMessage" class="preview-error">
      <NEmpty :description="errorMessage">
        <template #extra>
          <NSpace>
            <NButton @click="handleReload">重新加载</NButton>
            <NButton type="primary" @click="handleDownload">下载查看</NButton>
          </NSpace>
        </template>
      </NEmpty>
    </div>

    <!-- Iframe 预览 -->
    <iframe
      v-show="!errorMessage"
      :key="previewUrl"
      :src="previewUrl"
      class="preview-iframe"
      frameborder="0"
      @load="handleLoad"
      @error="handleError"
    ></iframe>
  </div>
</template>

<style scoped lang="scss">
.iframe-preview-container {
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  position: relative;
}

.preview-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  z-index: 10;
  background: rgba(255, 255, 255, 0.9);
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  .loading-text {
    margin-top: 16px;
    color: #666;
    font-size: 14px;
  }
}

.preview-error {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100%;
  z-index: 10;
}

.preview-iframe {
  width: 100%;
  height: 100%;
  border: none;
  min-height: inherit;
}
</style>
