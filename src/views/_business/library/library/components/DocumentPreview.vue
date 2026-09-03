<script setup lang="ts">
/**
 * DocumentPreview - 文档在线预览组件
 * 支持 PDF、Word、Excel、PPT、图片等文档的在线预览
 * 通过 iframe 内嵌预览
 */
import { ref, computed, watch, onMounted } from 'vue';
import {
  NSpin,
  NEmpty,
  NButton,
  NIcon,
  NSpace,
  useMessage,
  NImage,
  NImageGroup
} from 'naive-ui';
;

defineOptions({
  name: 'DocumentPreview'
});

// Props 定义
interface Props {
  /** 文档URL */
  src: string;
  /** 文档类型: pdf, docx, xlsx, pptx, doc, xls, ppt, txt, md, image */
  fileType?: string;
  /** 文件名（用于下载） */
  fileName?: string;
  /** 高度 */
  height?: string | number;
  /** 是否全屏 */
  fullscreen?: boolean;
  /** 预览服务地址 */
  previewBaseUrl?: string;
}

const props = withDefaults(defineProps<Props>(), {
  fileType: 'pdf',
  fileName: 'document',
  height: '100%',
  fullscreen: false,
  previewBaseUrl: '/onlineFilePreview/onlinePreview'
});

// Emits 定义
const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
  (e: 'download'): void;
  (e: 'fullscreen', isFullscreen: boolean): void;
  (e: 'update:fullscreen', isFullscreen: boolean): void;
}>();

const message = useMessage();

// 状态
const loading = ref(true);
const iframeLoaded = ref(false);
const errorMessage = ref('');
const isFullscreen = ref(props.fullscreen);
const containerRef = ref<HTMLElement | null>(null);

// 文件类型映射
const fileTypeMap: Record<string, { label: string; color: string }> = {
  pdf: { label: 'PDF', color: '#e74c3c' },
  docx: { label: 'Word', color: '#2b579a' },
  doc: { label: 'Word', color: '#2b579a' },
  xlsx: { label: 'Excel', color: '#217346' },
  xls: { label: 'Excel', color: '#217346' },
  pptx: { label: 'PPT', color: '#d24726' },
  ppt: { label: 'PPT', color: '#d24726' },
  txt: { label: '文本', color: '#666' },
  md: { label: 'Markdown', color: '#083fa1' },
  image: { label: '图片', color: '#27ae60' }
};

// 计算文件类型信息
const fileTypeInfo = computed(() => {
  const ext = props.fileType?.toLowerCase() || 'unknown';
  return fileTypeMap[ext] || { label: ext.toUpperCase(), color: '#666' };
});

// 计算完整预览 URL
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

  // Office 文件使用在线预览服务
  if (['docx', 'doc', 'xlsx', 'xls', 'pptx', 'ppt'].includes(props.fileType?.toLowerCase() || '')) {
    const encodedUrl = btoa(props.src);
    return `${props.previewBaseUrl}?url=${encodeURIComponent(encodedUrl)}`;
  }

  // 其他文件添加 /api 前缀
  return `/api${props.src}`;
});

// 计算图片URL列表（用于多图预览）
const imageUrls = computed(() => {
  if (!props.src) return [];
  const url = props.src.startsWith('http') ? props.src : `/api${props.src}`;
  return [url];
});

// 计算高度样式
const contentHeightStyle = computed(() => {
  if (isFullscreen.value) {
    return { height: '100vh' };
  }
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height || '100%';
  return { height: h };
});

// 是否是图片类型
const isImageType = computed(() => {
  const ext = props.fileType?.toLowerCase() || '';
  return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'].includes(ext) || ext === 'image';
});

// 是否是 Markdown
const isMarkdownType = computed(() => {
  return props.fileType?.toLowerCase() === 'md' || props.fileType?.toLowerCase() === 'markdown';
});

// 是否是文本类型
const isTextType = computed(() => {
  return ['txt', 'text', 'json', 'xml', 'html', 'css', 'js', 'ts', 'java', 'py'].includes(
    props.fileType?.toLowerCase() || ''
  );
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
  const url = props.src.startsWith('http') ? props.src : `/api${props.src}`;
  const link = document.createElement('a');
  link.href = url;
  link.download = props.fileName || 'document';
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  emit('download');
  message.success('开始下载');
}

// 重新加载
function handleReload() {
  loading.value = true;
  iframeLoaded.value = false;
  errorMessage.value = '';
}

// 切换全屏
function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  emit('update:fullscreen', isFullscreen.value);
  emit('fullscreen', isFullscreen.value);

  if (isFullscreen.value) {
    // 进入全屏
    if (containerRef.value?.requestFullscreen) {
      containerRef.value.requestFullscreen();
    }
  } else {
    // 退出全屏
    if (document.fullscreenElement) {
      document.exitFullscreen();
    }
  }
}

// 监听全屏变化
function handleFullscreenChange() {
  if (!document.fullscreenElement && isFullscreen.value) {
    isFullscreen.value = false;
    emit('update:fullscreen', false);
    emit('fullscreen', false);
  }
}

// 监听外部 fullscreen 变化
watch(
  () => props.fullscreen,
  (val) => {
    if (val !== isFullscreen.value) {
      isFullscreen.value = val;
    }
  }
);

// 监听 src 变化
watch(
  () => props.src,
  () => {
    loading.value = true;
    iframeLoaded.value = false;
    errorMessage.value = '';
  }
);

onMounted(() => {
  document.addEventListener('fullscreenchange', handleFullscreenChange);
});
</script>

<template>
  <div
    ref="containerRef"
    :class="['document-preview-container', { fullscreen: isFullscreen }]"
    :style="contentHeightStyle"
  >
    <!-- 工具栏 -->
    <div class="preview-toolbar">
      <div class="toolbar-left">
        <n-space :size="12">
          <span class="file-type-badge" :style="{ backgroundColor: fileTypeInfo.color }">
            {{ fileTypeInfo.label }}
          </span>
          <span class="file-name" :title="fileName">{{ fileName }}</span>
        </n-space>
      </div>
      <div class="toolbar-right">
        <n-space :size="8">
          <n-button size="small" quaternary @click="handleReload">
            <template #icon>
              <n-icon aria-hidden="true"><RefreshIcon /></n-icon>
            </template>
            刷新
          </n-button>
          <n-button size="small" quaternary @click="handleDownload">
            <template #icon>
              <n-icon aria-hidden="true"><DownloadIcon /></n-icon>
            </template>
            下载
          </n-button>
          <n-button size="small" quaternary @click="toggleFullscreen">
            <template #icon>
              <n-icon aria-hidden="true">
                <ContractIcon v-if="isFullscreen" />
                <ExpandIcon v-else />
              </n-icon>
            </template>
            {{ isFullscreen ? '退出全屏' : '全屏' }}
          </n-button>
        </n-space>
      </div>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading && !iframeLoaded" class="preview-loading">
      <n-spin size="large" />
      <div class="loading-text">正在加载文档预览...</div>
    </div>

    <!-- 错误状态 -->
    <div v-if="errorMessage" class="preview-error">
      <n-empty :description="errorMessage">
        <template #extra>
          <n-space>
            <n-button @click="handleReload">重新加载</n-button>
            <n-button type="primary" @click="handleDownload">下载查看</n-button>
          </n-space>
        </template>
      </n-empty>
    </div>

    <!-- 图片预览 -->
    <div v-if="isImageType && !errorMessage" class="preview-image-container">
      <n-image-group>
        <n-image
          v-for="(url, index) in imageUrls"
          :key="index"
          :src="url"
          :alt="fileName"
          :preview-src-list="imageUrls"
          :fallback-src="'/placeholder-image.png'"
          object-fit="contain"
          class="preview-image"
        />
      </n-image-group>
    </div>

    <!-- Markdown 预览（使用 iframe） -->
    <div v-else-if="isMarkdownType && !errorMessage" class="preview-markdown-container">
      <iframe
        v-show="!loading || iframeLoaded"
        :key="previewUrl"
        :src="previewUrl"
        class="preview-iframe"
        frameborder="0"
        @load="handleLoad"
        @error="handleError"
      />
    </div>

    <!-- 通用 iframe 预览 -->
    <div v-else-if="!errorMessage" class="preview-content">
      <iframe
        v-show="!loading || iframeLoaded"
        :key="previewUrl"
        :src="previewUrl"
        class="preview-iframe"
        frameborder="0"
        @load="handleLoad"
        @error="handleError"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.document-preview-container {
  width: 100%;
  background: var(--surface-bg-color);
  border-radius: 8px;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;

  &.fullscreen {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 9999;
    border-radius: 0;
  }
}

.preview-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid #eee;
  flex-shrink: 0;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-type-badge {
  padding: 2px 8px;
  border-radius: 4px;
  color: #fff;
  font-size: 12px;
  font-weight: 500;
}

.file-name {
  font-size: 14px;
  color: #333;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toolbar-right {
  display: flex;
  align-items: center;
}

.preview-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  z-index: 10;
  background: rgba(255, 255, 255, 0.95);
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 16px;

  .loading-text {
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
  padding: 20px;
}

.preview-content,
.preview-markdown-container {
  flex: 1;
  overflow: hidden;
}

.preview-image-container {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  overflow: auto;
  background: var(--hover-bg-color);
}

.preview-image {
  max-width: 100%;
  max-height: 100%;

  :deep(.n-image img) {
    max-width: 100%;
    max-height: calc(100vh - 100px);
    object-fit: contain;
  }
}

.preview-iframe {
  width: 100%;
  height: 100%;
  border: none;
  background: rgb(var(--container-bg-color));
}
</style>
