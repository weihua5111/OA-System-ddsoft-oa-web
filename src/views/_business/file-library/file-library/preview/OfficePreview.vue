<script setup lang="tsx">
/**
 * Office 文档预览组件
 * 支持 Word、Excel、PPT 等 Office 文档预览
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NButton, NEmpty, NSpin, useMessage } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  fileName: '',
  height: 600
});

const emit = defineEmits<{
  (e: 'loaded'): void;
  (e: 'error', error: Error): void;
  (e: 'fallback'): void;
}>();

defineOptions({
  name: 'OfficePreview'
});

interface Props {
  /** 文件URL */
  src: string;
  /** 文件名 */
  fileName?: string;
  /** 文件类型: docx, xlsx, pptx */
  type: 'docx' | 'xlsx' | 'pptx';
  /** 高度 */
  height?: string | number;
}

const message = useMessage();

// 状态
const loading = ref(true);
const errorMessage = ref('');
const containerId = `office-preview-${Date.now()}`;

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
 * 加载 vue-office 库
 */
async function loadVueOfficeLib(): Promise<boolean> {
  try {
    // 动态导入 vue-office 组件
    await loadScript('https://cdn.jsdelivr.net/npm/@vue-office/lib@1.3.1/lib/vue-office.js');
    return true;
  } catch (error) {
    console.error('加载 vue-office 失败:', error);
    return false;
  }
}

/**
 * 初始化 Office 预览
 */
async function initOfficePreview() {
  if (!props.src) {
    errorMessage.value = '文件路径无效';
    loading.value = false;
    return;
  }

  loading.value = true;
  errorMessage.value = '';

  try {
    const loaded = await loadVueOfficeLib();
    if (!loaded) {
      throw new Error('Office预览库加载失败');
    }

    loading.value = false;
    emit('loaded');
  } catch (error: any) {
    console.error('Office预览初始化失败:', error);
    loading.value = false;
    errorMessage.value = error.message || '预览初始化失败';
    emit('error', error);
    emit('fallback');
  }
}

/**
 * 重新加载
 */
function handleReload() {
  initOfficePreview();
}

/**
 * 降级预览
 */
function handleFallback() {
  emit('fallback');
}

onMounted(() => {
  initOfficePreview();
});
</script>

<template>
  <div class="office-preview-container" :style="contentHeightStyle">
    <!-- 加载状态 -->
    <div v-if="loading" class="office-loading">
      <NSpin size="large" />
      <div class="loading-text">
        正在加载 {{ type === 'docx' ? 'Word' : type === 'xlsx' ? 'Excel' : 'PPT' }} 文档...
      </div>
    </div>

    <!-- 错误状态 -->
    <div v-else-if="errorMessage" class="office-error">
      <NEmpty :description="errorMessage">
        <template #extra>
          <NSpace>
            <NButton @click="handleReload">重新加载</NButton>
            <NButton type="primary" @click="handleFallback">兼容模式</NButton>
          </NSpace>
        </template>
      </NEmpty>
    </div>

    <!-- Office 预览区域 -->
    <div v-show="!loading && !errorMessage" :id="containerId" class="office-content">
      <!-- 使用 iframe 方式预览 Office 文件 -->
      <iframe
        v-if="fileUrl"
        :src="`/onlineFilePreview/onlinePreview?url=${encodeURIComponent(btoa(fileUrl))}`"
        class="office-iframe"
        frameborder="0"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.office-preview-container {
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  position: relative;
}

.office-loading {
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

.office-error {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}

.office-content {
  width: 100%;
  height: 100%;
}

.office-iframe {
  width: 100%;
  height: 100%;
  border: none;
}
</style>
