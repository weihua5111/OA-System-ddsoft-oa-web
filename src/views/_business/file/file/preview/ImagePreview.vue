<script setup lang="tsx">
/**
 * 图片预览组件
 */
import { ref, computed, onMounted } from 'vue';
import {
  NIcon,
  NButton,
  NSpin,
  NText,
  NSpace,
  NImage,
  NImageGroup,
  useMessage
} from 'naive-ui';
import {
  ChevronForwardOutline,
  ChevronBackOutline,
  DownloadOutline,
  ExpandOutline
} from '@vicons/ionicons5';;;
defineOptions({
  name: 'ImagePreview'
});

interface Props {
  /** 文件ID */
  fileId: string | number;
  /** 图片URL */
  imageUrl?: string;
  /** 文件名 */
  fileName?: string;
  /** 图片列表（用于多图切换） */
  imageList?: string[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: any): void;
}>();

const message = useMessage();

// 状态
const loading = ref(true);
const error = ref<string | null>(null);
const currentIndex = ref(0);
const scale = ref(1);
const showPreviewer = ref(false);

// 图片列表
const imageUrls = computed(() => {
  if (props.imageList && props.imageList.length > 0) {
    return props.imageList.map(url => ({
      src: getImageUrl(url),
      thumbnailSrc: getImageUrl(url)
    }));
  }
  
  if (props.imageUrl) {
    return [{
      src: getImageUrl(props.imageUrl),
      thumbnailSrc: getImageUrl(props.imageUrl)
    }];
  }
  
  return [{
    src: `/api/fe/file_manager/download?fileId=${props.fileId}`,
    thumbnailSrc: `/api/fe/file_manager/download?fileId=${props.fileId}`
  }];
});

// 当前图片
const currentImage = computed(() => {
  return imageUrls.value[currentIndex.value] || imageUrls.value[0];
});

// 总数
const total = computed(() => imageUrls.value.length);

// 加载完成
function handleLoad() {
  loading.value = false;
  emit('load');
}

// 加载错误
function handleError(err: any) {
  loading.value = false;
  error.value = '图片加载失败';
  emit('error', err);
}

// 上一张
function handlePrev() {
  if (currentIndex.value > 0) {
    currentIndex.value--;
  }
}

// 下一张
function handleNext() {
  if (currentIndex.value < total.value - 1) {
    currentIndex.value++;
  }
}

// 放大
function handleZoomIn() {
  scale.value = Math.min(3, scale.value + 0.25);
}

// 缩小
function handleZoomOut() {
  scale.value = Math.max(0.25, scale.value - 0.25);
}

// 重置缩放
function handleResetZoom() {
  scale.value = 1;
}

// 下载
function handleDownload() {
  const link = document.createElement('a');
  link.href = currentImage.value.src;
  link.download = props.fileName || 'image';
  link.target = '_blank';
  link.click();
}

// 打开全屏预览
function handleFullscreen() {
  showPreviewer.value = true;
}

// 生命周期
onMounted(() => {
  // 初始化
});

const formatPercent = (value: number) => {
  return Math.round(value * 100);
};
</script>

<template>
  <div class="image-preview">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace align="center">
        <NButton
          v-if="total > 1"
          size="small"
          :disabled="currentIndex <= 0"
          @click="handlePrev"
        >
          <template #icon>
            <NIcon aria-hidden="true"><ChevronBackOutline /></NIcon>
          </template>
        </NButton>
        
        <NText v-if="total > 1">
          {{ currentIndex + 1 }} / {{ total }}
        </NText>
        
        <NButton
          v-if="total > 1"
          size="small"
          :disabled="currentIndex >= total - 1"
          @click="handleNext"
        >
          <template #icon>
            <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
          </template>
        </NButton>
        
        <NDivider vertical />
        
        <NButton size="small" :disabled="scale <= 0.25" @click="handleZoomOut">
          <template #icon>
            <Icon icon="ion:-zoom-out-outline" aria-hidden="true" />
          </template>
        </NButton>
        
        <NText @click="handleResetZoom" style="cursor: pointer;">
          {{ formatPercent(scale) }}%
        </NText>
        
        <NButton size="small" :disabled="scale >= 3" @click="handleZoomIn">
          <template #icon>
            <Icon icon="ion:-zoom-in-outline" aria-hidden="true" />
          </template>
        </NButton>
        
        <NDivider vertical />
        
        <NButton size="small" @click="handleFullscreen">
          <template #icon>
            <NIcon aria-hidden="true"><ExpandOutline /></NIcon>
          </template>
        </NButton>
        
        <NButton size="small" @click="handleDownload">
          <template #icon>
            <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
          </template>
          下载
        </NButton>
      </NSpace>
    </div>

    <!-- 图片容器 -->
    <div class="image-container">
      <NSpin v-if="loading" />
      
      <NText v-else-if="error" type="error">
        {{ error }}
      </NText>
      
      <div 
        v-else 
        class="image-wrapper"
        :style="{ transform: `scale(${scale})` }"
      >
        <img 
          :src="currentImage.src" 
          :alt="fileName"
          @load="handleLoad"
          @error="handleError"
        />
      </div>
    </div>

    <!-- 缩略图列表 -->
    <div v-if="total > 1" class="thumbnail-list">
      <div
        v-for="(img, index) in imageUrls"
        :key="index"
        class="thumbnail-item"
        :class="{ active: index === currentIndex }"
        @click="currentIndex = index"
       role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <img :src="img.thumbnailSrc" alt="" />
      </div>
    </div>

    <!-- 全屏预览 -->
    <NImageGroup v-if="showPreviewer">
      <NImage
        v-for="(img, index) in imageUrls"
        :key="index"
        :src="img.src"
        :preview-src="img.src"
        :previewed-index="currentIndex"
      />
    </NImageGroup>
  </div>
</template>

<style scoped lang="scss">
.image-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #000;
  
  .toolbar {
    flex-shrink: 0;
    padding: 12px 16px;
    background: rgba(0, 0, 0, 0.8);
    display: flex;
    justify-content: center;
    
    :deep(.n-button) {
      color: #fff;
    }
    
    :deep(.n-text) {
      color: #fff;
    }
  }
  
  .image-container {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: auto;
    padding: 20px;
    
    .image-wrapper {
      transition: transform 0.2s;
      transform-origin: center center;
      
      img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
      }
    }
  }
  
  .thumbnail-list {
    flex-shrink: 0;
    display: flex;
    justify-content: center;
    gap: 8px;
    padding: 12px;
    background: rgba(0, 0, 0, 0.6);
    overflow-x: auto;
    
    .thumbnail-item {
      width: 60px;
      height: 60px;
      border-radius: 4px;
      overflow: hidden;
      cursor: pointer;
      border: 2px solid transparent;
      opacity: 0.6;
      transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
      
      &:hover {
        opacity: 0.8;
      }
      
      &.active {
        border-color: #fff;
        opacity: 1;
      }
      
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }
  }
}
</style>
