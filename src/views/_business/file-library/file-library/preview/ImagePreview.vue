<script setup lang="tsx">
/**
 * 图片预览组件
 *
 * 支持多种图片格式的预览
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NButton, NIcon, NImage, NImagePreview, NSpin } from 'naive-ui';

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  height: 600
});

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
}>();

defineOptions({
  name: 'ImagePreview'
});

interface Props {
  /** 图片URL */
  src: string;
  /** 图片列表（用于多图预览） */
  list?: string[];
  /** 文件名 */
  fileName?: string;
  /** 高度 */
  height?: string | number;
}

// 状态
const loading = ref(true);
const showPreview = ref(false);
const previewIndex = ref(0);

// 计算预览列表
const previewList = computed(() => {
  if (props.list && props.list.length > 0) {
    return props.list;
  }
  return props.src ? [props.src] : [];
});

// 高度样式
const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height || '600px';
  return { height: h };
});

// 打开预览
function openPreview() {
  previewIndex.value = 0;
  showPreview.value = true;
}

// 关闭预览
function closePreview() {
  showPreview.value = false;
}

// 图片加载成功
function handleLoad() {
  loading.value = false;
  emit('load');
}

// 图片加载失败
function handleError(e: Event) {
  loading.value = false;
  const error = new Error('图片加载失败');
  emit('error', error);
}

// 下载图片
function downloadImage() {
  const link = document.createElement('a');
  link.href = props.src;
  link.download = props.fileName || 'image';
  link.target = '_blank';
  link.click();
}

// ESC 键关闭预览
function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && showPreview.value) {
    closePreview();
  }
}

onMounted(() => {
  document.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div class="image-preview-container" :style="contentHeightStyle">
    <!-- 加载状态 -->
    <div v-if="loading" class="image-loading">
      <NSpin size="large" />
      <div class="loading-text">正在加载图片...</div>
    </div>

    <!-- 图片容器 -->
    <div
      v-show="!loading"
      class="image-wrapper"
      role="button"
      tabindex="0"
      @click="openPreview"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <img :src="src" :alt="fileName" class="preview-image" @load="handleLoad" @error="handleError" />
    </div>

    <!-- 操作栏 -->
    <div v-show="!loading" class="image-toolbar">
      <NButton size="small" @click="openPreview">
        <template #icon>
          <icon-material-symbols:fullscreen />
        </template>
        全屏预览
      </NButton>
      <NButton size="small" @click="downloadImage">
        <template #icon>
          <icon-material-symbols:download />
        </template>
        下载
      </NButton>
    </div>

    <!-- 图片预览组 -->
    <NImagePreview v-model:show="showPreview" :src-list="previewList" :current="previewIndex" :show-toolbar="true">
      <template #toolbar>
        <div class="preview-toolbar">
          <NButton size="small" quaternary @click="downloadImage">
            <template #icon>
              <icon-material-symbols:download />
            </template>
          </NButton>
        </div>
      </template>
    </NImagePreview>
  </div>
</template>

<style scoped lang="scss">
.image-preview-container {
  width: 100%;
  background: var(--hover-bg-color);
  border-radius: 12px;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
}

.image-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  z-index: 10;

  .loading-text {
    margin-top: 16px;
    color: #666;
    font-size: 14px;
  }
}

.image-wrapper {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 20px;
  cursor: zoom-in;
  overflow: auto;
  min-height: 0;

  &:hover {
    .preview-image {
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
    }
  }
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 8px;
  transition: box-shadow 0.3s;
}

.image-toolbar {
  display: flex;
  justify-content: center;
  gap: 12px;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-top: 1px solid #f0f0f0;
}

.preview-toolbar {
  display: flex;
  gap: 8px;
}
</style>
