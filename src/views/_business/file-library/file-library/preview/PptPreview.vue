<script setup lang="tsx">
/**
 * PPT 预览组件
 * 支持 PPT/PPTX 文件预览
 */
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { NSpin, NEmpty, NButton, NIcon, NSpace, useMessage } from 'naive-ui';

import { Icon } from '@iconify/vue';;

defineOptions({
  name: 'PptPreview'
});

interface Props {
  /** 文件URL */
  src: string;
  /** 文件名 */
  fileName?: string;
  /** 高度 */
  height?: string | number;
}

const props = withDefaults(defineProps<Props>(), {
  fileName: '',
  height: 600
});

const emit = defineEmits<{
  (e: 'loaded'): void;
  (e: 'error', error: Error): void;
  (e: 'fallback'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(true);
const errorMessage = ref('');
const currentSlide = ref(1);
const totalSlides = ref(1);
const scale = ref(1);
const containerRef = ref<HTMLElement | null>(null);
const slideContainerId = `ppt-preview-${Date.now()}`;

// 计算完整文件路径
const fileUrl = computed(() => {
  if (!props.src) return '';
  if (props.src.startsWith('http')) return props.src;
  return `/api${props.src}`;
});

// 计算高度样式
const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? props.height : parseInt(props.height) || 600;
  return { height: `${h}px` };
});

const scaleStyle = computed(() => ({
  transform: `scale(${scale.value})`,
  transformOrigin: 'top left'
}));

// 脚本加载器
const loadedScripts = new Set<string>();

/**
 * 动态加载脚本
 */
function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (loadedScripts.has(src)) {
      resolve();
      return;
    }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      loadedScripts.add(src);
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => {
      loadedScripts.add(src);
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load: ${src}`));
    document.head.appendChild(script);
  });
}

/**
 * 动态加载CSS
 */
function loadCSS(href: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`link[href="${href}"]`)) {
      resolve();
      return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => reject(new Error(`Failed to load CSS: ${href}`));
    document.head.appendChild(link);
  });
}

/**
 * 加载 Pptist 库
 */
async function loadPptistLib(): Promise<boolean> {
  try {
    await loadCSS('https://cdn.jsdelivr.net/npm/pptist@2.0.2/lib/index.css');
    await loadScript('https://cdn.jsdelivr.net/npm/pptist@2.0.2/lib/pptist.umd.js');
    return true;
  } catch (error) {
    console.error('加载 pptist 失败:', error);
    return false;
  }
}

/**
 * 初始化 PPT 预览
 */
async function initPptPreview() {
  if (!props.src) {
    errorMessage.value = '文件路径无效';
    loading.value = false;
    return;
  }

  loading.value = true;
  errorMessage.value = '';
  currentSlide.value = 1;

  try {
    // 尝试加载 Pptist
    const loaded = await loadPptistLib();
    
    if (loaded && (window as any).Pptist) {
      // 使用 Pptist 渲染
      const PptistClass = (window as any).Pptist;
      const pptist = new PptistClass(fileUrl.value, slideContainerId, {
        renderType: 'slide',
        onRendered: () => {
          loading.value = false;
          totalSlides.value = 1; // Pptist 单页模式
          emit('loaded');
        },
        onError: (err: Error) => {
          console.error('Pptist 渲染错误:', err);
          throw err;
        }
      });
      
      pptist.render();
    } else {
      throw new Error('PPT预览库不可用');
    }
  } catch (error: any) {
    console.error('PPT预览初始化失败:', error);
    // 降级使用 iframe
    loading.value = false;
    errorMessage.value = '';
    emit('fallback');
  }
}

// 上一页
function handlePrevSlide() {
  if (currentSlide.value > 1) {
    currentSlide.value--;
  }
}

// 下一页
function handleNextSlide() {
  if (currentSlide.value < totalSlides.value) {
    currentSlide.value++;
  }
}

// 放大
function handleZoomIn() {
  scale.value = Math.min(scale.value + 0.1, 2);
}

// 缩小
function handleZoomOut() {
  scale.value = Math.max(scale.value - 0.1, 0.5);
}

// 重新加载
function handleReload() {
  initPptPreview();
}

// 降级预览
function handleFallback() {
  emit('fallback');
}

watch(() => props.src, () => {
  initPptPreview();
});

onMounted(() => {
  initPptPreview();
});

onUnmounted(() => {
  // 清理
});

const formatPercent = (value: number) => {
  return Math.round(value * 100);
};
</script>

<template>
  <div class="ppt-preview-container" :style="contentHeightStyle">
    <!-- PPT 渲染区域 -->
    <div v-show="!loading && !errorMessage" :id="slideContainerId" class="ppt-content">
      <!-- 使用 iframe 方式预览（降级方案） -->
      <iframe
        v-if="fileUrl && errorMessage"
        :src="`/onlineFilePreview/onlinePreview?url=${encodeURIComponent(btoa(fileUrl))}`"
        class="ppt-iframe"
        frameborder="0"
      />
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="ppt-loading">
      <NSpin size="large" />
      <div class="loading-text">正在加载 PPT...</div>
    </div>

    <!-- 错误状态 -->
    <div v-else-if="errorMessage" class="ppt-error">
      <NEmpty :description="errorMessage">
        <template #extra>
          <NSpace>
            <NButton @click="handleReload">重新加载</NButton>
            <NButton type="primary" @click="handleFallback">兼容模式</NButton>
          </NSpace>
        </template>
      </NEmpty>
    </div>

    <!-- 控制栏 -->
    <div v-if="!loading && !errorMessage && totalSlides > 1" class="ppt-controls">
      <NSpace align="center">
        <NButton
          size="small"
          :disabled="currentSlide <= 1"
          @click="handlePrevSlide"
        >
          <template #icon>
            <Icon icon="ion:-caret-left" aria-hidden="true" />
          </template>
        </NButton>
        
        <span class="slide-info">
          {{ currentSlide }} / {{ totalSlides }}
        </span>
        
        <NButton
          size="small"
          :disabled="currentSlide >= totalSlides"
          @click="handleNextSlide"
        >
          <template #icon>
            <Icon icon="ion:-caret-right" aria-hidden="true" />
          </template>
        </NButton>
        
        <NDivider vertical />
        
        <NButton size="small" @click="handleZoomOut">
          <template #icon>
            <Icon icon="ion:-zoom-out" aria-hidden="true" />
          </template>
        </NButton>
        
        <span class="scale-info">{{ formatPercent(scale) }}%</span>
        
        <NButton size="small" @click="handleZoomIn">
          <template #icon>
            <Icon icon="ion:-zoom-in" aria-hidden="true" />
          </template>
        </NButton>
      </NSpace>
    </div>
  </div>
</template>

<style scoped lang="scss">
.ppt-preview-container {
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
}

.ppt-loading {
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

.ppt-error {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}

.ppt-content {
  flex: 1;
  overflow: auto;
  background: var(--hover-bg-color);
}

.ppt-iframe {
  width: 100%;
  height: 100%;
  border: none;
}

.ppt-controls {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(255, 255, 255, 0.95);
  padding: 8px 16px;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.15);
  z-index: 100;
}

.slide-info,
.scale-info {
  min-width: 60px;
  text-align: center;
  font-size: 14px;
  color: #666;
}
</style>
