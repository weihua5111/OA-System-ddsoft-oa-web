<script setup lang="tsx">
/**
 * kkFileView 预览组件
 *
 * 使用 kkFileView 进行文件预览
 * 开发时间：2026-09-07
 * 作者：chenweihua
 */
import { ref, computed, onMounted, watch } from 'vue';
import { NSpin, NEmpty, NButton, NIcon, useMessage } from 'naive-ui';
import { fetchFilePreviewUrl } from './file-preview-api';

defineOptions({
  name: 'KkFileViewPreview'
});

interface Props {
  /** 文件ID */
  fileId: string | number;
  /** 文件信息 */
  fileInfo?: {
    fileShowName?: string;
    fileHref?: string;
  };
  /** 高度 */
  height?: string | number;
}

const props = withDefaults(defineProps<Props>(), {
  height: 600
});

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
  (e: 'fallback'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(true);
const iframeLoaded = ref(false);
const errorMessage = ref('');
const previewResult = ref<{
  url: string;
  previewType: string;
  mode?: string;
  options?: {
    fileUrl?: string;
    reason?: string;
  };
} | null>(null);

// 计算预览 URL
const previewUrl = computed(() => {
  if (!previewResult.value?.url) return '';
  return previewResult.value.url;
});

// 计算高度样式
const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height || '600px';
  return { height: h };
});

// 加载预览URL
async function loadPreviewUrl() {
  if (!props.fileId) {
    errorMessage.value = '文件ID不存在';
    loading.value = false;
    return;
  }

  loading.value = true;
  errorMessage.value = '';
  previewResult.value = null;

  try {
    const res = await fetchFilePreviewUrl(props.fileId);
    if (res.code === 0 && res.data) {
      previewResult.value = res.data;
      
      // 如果是下载模式，触发fallback
      if (res.data.mode === 'download') {
        message.warning(res.data.options?.reason || '文件过大，请下载查看');
        emit('fallback');
      }
    } else {
      errorMessage.value = res.message || '获取预览地址失败';
      message.error(errorMessage.value);
      emit('error', new Error(errorMessage.value));
    }
  } catch (error) {
    console.error('加载预览地址失败:', error);
    errorMessage.value = '加载预览地址失败';
    message.error(errorMessage.value);
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

// iframe 加载完成
function handleLoad() {
  loading.value = false;
  iframeLoaded.value = true;
  emit('load');
}

// iframe 加载错误
function handleError() {
  loading.value = false;
  errorMessage.value = '预览加载失败，请检查网络或尝试下载查看';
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
  loadPreviewUrl();
}

// 监听 fileId 变化
watch(
  () => props.fileId,
  () => {
    loadPreviewUrl();
  }
);

onMounted(() => {
  loadPreviewUrl();
});
</script>

<template>
  <div class="kkfileview-preview-container" :style="contentHeightStyle">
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
      v-show="!errorMessage && previewUrl"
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
.kkfileview-preview-container {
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
