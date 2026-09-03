<script setup lang="ts">
/**
 * 图片预览组件
 * @author chenweihua
 * @description 图片预览弹窗，支持多图切换
 */
import { ref, computed, watch } from 'vue';
import {
  NModal,
  NIcon,
  NButton,
  NSpace,
  NSpin
} from 'naive-ui';
import {
  CloseOutline,
  ChevronForwardOutline,
  ChevronBackOutline
} from '@vicons/ionicons5';;;
import { ImagePreviewGroup } from 'naive-ui';

const props = withDefaults(defineProps<{
  show: boolean;
  images: string[];
  index?: number;
}>(), {
  index: 0
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
}>();

// 当前索引
const currentIndex = ref(props.index);
const loading = ref(false);

// 监听外部索引变化
watch(() => props.index, (val) => {
  currentIndex.value = val;
});

// 监听图片列表变化
watch(() => props.images, () => {
  if (currentIndex.value >= props.images.length) {
    currentIndex.value = 0;
  }
});

// 上一张
function prev() {
  if (currentIndex.value > 0) {
    currentIndex.value--;
  }
}

// 下一张
function next() {
  if (currentIndex.value < props.images.length - 1) {
    currentIndex.value++;
  }
}

// 关闭
function handleClose() {
  emit('update:show', false);
}

// 检查是否可以切换
const canPrev = computed(() => currentIndex.value > 0);
const canNext = computed(() => currentIndex.value < props.images.length - 1);
const currentImage = computed(() => props.images[currentIndex.value] || '');

// 处理图片加载状态
function handleLoad() {
  loading.value = false;
}

function handleError() {
  loading.value = false;
}
</script>

<template>
  <NModal
    :show="show"
    :mask-closable="true"
    :close-on-esc="true"
    class="image-preview-modal"
    @update:show="emit('update:show', $event)"
  >
    <div class="image-preview-container">
      <!-- 头部工具栏 -->
      <div class="preview-header">
        <span class="preview-title">
          {{ currentIndex + 1 }} / {{ images.length }}
        </span>
        <NSpace>
          <NButton text @click="handleClose">
            <NIcon aria-hidden="true"><CloseOutline /></NIcon>
          </NButton>
        </NSpace>
      </div>

      <!-- 图片区域 -->
      <div class="preview-body">
        <!-- 左侧导航 -->
        <NButton
          v-if="canPrev"
          class="nav-btn nav-prev"
          circle
          @click="prev"
        >
          <NIcon aria-hidden="true"><ChevronBackOutline /></NIcon>
        </NButton>

        <!-- 图片 -->
        <div class="preview-image-wrapper">
          <NSpin :show="loading">
            <img :src="currentImage"
              class="preview-image"
              @load="handleLoad"
              @error="handleError" alt="" />
          </NSpin>
        </div>

        <!-- 右侧导航 -->
        <NButton
          v-if="canNext"
          class="nav-btn nav-next"
          circle
          @click="next"
        >
          <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
        </NButton>
      </div>

      <!-- 缩略图列表 -->
      <div v-if="images.length > 1" class="preview-thumbnails">
        <div
          v-for="(img, idx) in images"
          :key="idx"
          class="thumbnail-item"
          :class="{ active: idx === currentIndex }"
          @click="currentIndex = idx"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <img :src="img" :alt="`图片 ${idx + 1}`" />
        </div>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.image-preview-modal {
  background: rgba(0, 0, 0, 0.85) !important;
}

.image-preview-container {
  display: flex;
  flex-direction: column;
  height: 90vh;
  max-width: 90vw;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  color: #fff;
}

.preview-title {
  font-size: 16px;
}

.preview-body {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
  background: rgba(255, 255, 255, 0.1) !important;
  border: none !important;
  color: #fff !important;
}

.nav-btn:hover {
  background: rgba(255, 255, 255, 0.2) !important;
}

.nav-prev {
  left: 20px;
}

.nav-next {
  right: 20px;
}

.preview-image-wrapper {
  max-width: calc(100% - 100px);
  max-height: calc(100% - 80px);
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 4px;
}

.preview-thumbnails {
  display: flex;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  overflow-x: auto;
}

.thumbnail-item {
  width: 60px;
  height: 60px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity 0.2s;
  border: 2px solid transparent;
}

.thumbnail-item:hover {
  opacity: 0.8;
}

.thumbnail-item.active {
  opacity: 1;
  border-color: #fff;
}

.thumbnail-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
