<script setup lang="tsx">
/**
 * Word 文档预览组件
 *
 * 使用 vue-office-docx 进行 Word 文档预览，支持：
 * - .docx 格式的在线预览
 * - 顶部操作栏（文件名、下载按钮、返回按钮）
 * - 加载状态和错误处理
 * - 降级方案（下载查看）
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NIcon, NSpin, useMessage } from 'naive-ui';
import { request } from '@/service/request';

const props = withDefaults(defineProps<Props>(), {
  fileId: undefined,
  fileName: '',
  height: 600
});

const emit = defineEmits<{
  (e: 'loaded'): void;
  (e: 'error', error: Error): void;
  (e: 'fallback'): void;
}>();

defineOptions({
  name: 'WordPreview'
});

interface Props {
  /** 文件URL */
  src: string;
  /** 文件ID */
  fileId?: string | number;
  /** 文件名 */
  fileName?: string;
  /** 高度 */
  height?: string | number;
}

const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(true);
const errorMessage = ref('');
const docxComponentRef = ref<any>(null);

// vue-office docx 组件引用
const DocxViewer = ref<any>(null);

// 全局对象类型
declare global {
  interface Window {
    VueOfficeDocx: any;
  }
}

// 计算完整文件路径
const fileUrl = computed(() => {
  if (!props.src) return '';
  if (props.src.startsWith('http')) return props.src;
  return `/api${props.src}`;
});

// 计算高度样式
const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? props.height : Number.parseInt(props.height) || 600;
  return { height: `${h}px` };
});

/**
 * 动态加载脚本
 */
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load: ${src}`));
    document.head.appendChild(script);
  });
}

/**
 * 加载 vue-office-docx 库
 */
async function loadVueOfficeDocxLib(): Promise<boolean> {
  try {
    // 检查是否已加载
    if (window.VueOfficeDocx) {
      DocxViewer.value = window.VueOfficeDocx;
      return true;
    }

    // 动态加载 vue-office-docx
    await loadScript('https://cdn.jsdelivr.net/npm/@vue-office/docx@1.0.5/lib/vue-office-docx.js');

    // 等待脚本执行
    await new Promise(resolve => setTimeout(resolve, 500));

    if (window.VueOfficeDocx) {
      DocxViewer.value = window.VueOfficeDocx;
      return true;
    }

    throw new Error('vue-office-docx 加载失败');
  } catch (error) {
    console.error('加载 vue-office-docx 失败:', error);
    return false;
  }
}

/**
 * 初始化 Word 预览
 */
async function initWordPreview() {
  if (!props.src) {
    errorMessage.value = '文件路径无效';
    loading.value = false;
    return;
  }

  loading.value = true;
  errorMessage.value = '';

  try {
    const loaded = await loadVueOfficeDocxLib();
    if (!loaded) {
      throw new Error('Word预览库加载失败');
    }

    loading.value = false;
    emit('loaded');
  } catch (error: any) {
    console.error('Word预览初始化失败:', error);
    loading.value = false;
    errorMessage.value = error.message || '预览初始化失败';
    emit('error', error);
  }
}

/**
 * 文档加载完成
 */
function handleDocxLoaded() {
  console.log('Word 文档加载完成');
  emit('loaded');
}

/**
 * 文档加载错误
 */
function handleDocxError(error: any) {
  console.error('Word 文档加载错误:', error);
  errorMessage.value = error.message || '文档加载失败';
  emit('error', error);
  emit('fallback');
}

/**
 * 重新加载
 */
function handleReload() {
  initWordPreview();
}

/**
 * 降级预览 - 下载查看
 */
function handleFallback() {
  handleDownload();
  emit('fallback');
}

/**
 * 下载文件
 */
function handleDownload() {
  if (!props.src) return;

  const url = fileUrl.value;
  const link = document.createElement('a');
  link.href = url;
  link.download = props.fileName || 'document.docx';
  link.click();

  message.success('开始下载文件');
}

/**
 * 返回上一页
 */
function handleGoBack() {
  router.go(-1);
}

onMounted(() => {
  initWordPreview();
});

onUnmounted(() => {
  // 清理
  DocxViewer.value = null;
});
</script>

<template>
  <div class="word-preview-container" :style="contentHeightStyle">
    <!-- 顶部操作栏 -->
    <div class="word-toolbar">
      <div class="toolbar-left">
        <NIcon size="20" class="doc-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path
              d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1 1.5L18.5 9H14V3.5zM8.5 16h7v1.5h-7V16zm0-3h7v1.5h-7V13zm0-3h7V11.5h-7V10z"
            />
          </svg>
        </NIcon>
        <span class="file-name">{{ fileName || 'Word文档' }}</span>
      </div>

      <div class="toolbar-right">
        <NButton size="small" @click="handleGoBack">
          <template #icon>
            <NIcon aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
              </svg>
            </NIcon>
          </template>
          返回
        </NButton>
        <NButton size="small" type="primary" @click="handleDownload">
          <template #icon>
            <NIcon aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" />
              </svg>
            </NIcon>
          </template>
          下载
        </NButton>
      </div>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="word-loading">
      <NSpin size="large" />
      <div class="loading-text">正在加载 Word 文档...</div>
    </div>

    <!-- 错误状态 -->
    <div v-else-if="errorMessage" class="word-error">
      <NEmpty :description="errorMessage">
        <template #extra>
          <NSpace>
            <NButton @click="handleReload">重新加载</NButton>
            <NButton type="primary" @click="handleFallback">下载查看</NButton>
          </NSpace>
        </template>
      </NEmpty>
    </div>

    <!-- Word 预览区域 -->
    <div v-show="!loading && !errorMessage" class="word-content">
      <!-- 使用原生 iframe 降级方案 -->
      <iframe
        v-if="fileUrl"
        :src="`/onlineFilePreview/onlinePreview?url=${encodeURIComponent(btoa(fileUrl))}`"
        class="word-iframe"
        frameborder="0"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.word-preview-container {
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
}

.word-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid #f0f0f0;

  .toolbar-left {
    display: flex;
    align-items: center;
    gap: 8px;

    .doc-icon {
      color: #2563eb;
    }

    .file-name {
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }
  }

  .toolbar-right {
    display: flex;
    gap: 8px;
  }
}

.word-loading {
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

.word-error {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}

.word-content {
  flex: 1;
  width: 100%;
  overflow: hidden;
}

.word-iframe {
  width: 100%;
  height: 100%;
  border: none;
}
</style>
