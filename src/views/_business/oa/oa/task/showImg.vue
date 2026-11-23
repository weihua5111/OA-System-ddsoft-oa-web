<script setup lang="ts">
/**
 * 图片展示组件
 * @author chenweihua
 * @description 支持多图预览、缩略图展示和图片放大查看
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { NButton, NIcon, NSpin } from 'naive-ui';
import {
  ChevronBackOutline,
  ChevronForwardOutline,
  CloseOutline,
  CloudDownloadOutline,
  ContractOutline,
  ExpandOutline,
  RefreshOutline
} from '@vicons/ionicons5';
import type { TaskFile } from '../api';

const props = defineProps<{
  files: TaskFile[];
  visible: boolean;
  initialIndex?: number;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
}>();

// 状态
const loading = ref(false);
const currentIndex = ref(props.initialIndex || 0);
const scale = ref(1);
const rotation = ref(0);
const isDragging = ref(false);
const dragStart = ref({ x: 0, y: 0 });
const translate = ref({ x: 0, y: 0 });

// 当前图片
const currentImage = computed(() => {
  if (props.files.length === 0) return null;
  return props.files[currentIndex.value];
});

// 是否有上一张
const hasPrev = computed(() => currentIndex.value > 0);

// 是否有下一张
const hasNext = computed(() => currentIndex.value < props.files.length - 1);

// 切换到上一张
function handlePrev() {
  if (hasPrev.value) {
    currentIndex.value--;
    resetTransform();
  }
}

// 切换到下一张
function handleNext() {
  if (hasNext.value) {
    currentIndex.value++;
    resetTransform();
  }
}

// 重置变换
function resetTransform() {
  scale.value = 1;
  rotation.value = 0;
  translate.value = { x: 0, y: 0 };
}

// 放大
function handleZoomIn() {
  scale.value = Math.min(scale.value + 0.25, 5);
}

// 缩小
function handleZoomOut() {
  scale.value = Math.max(scale.value - 0.25, 0.25);
}

// 旋转
function handleRotate(direction: 'left' | 'right') {
  rotation.value += direction === 'left' ? -90 : 90;
}

// 重置视图
function handleReset() {
  resetTransform();
}

// 下载图片
function handleDownload() {
  if (!currentImage.value) return;
  const link = document.createElement('a');
  link.href = currentImage.value.filePath;
  link.download = currentImage.value.fileName;
  link.click();
}

// 关闭
function handleClose() {
  emit('update:visible', false);
}

// 键盘事件
function handleKeyDown(e: KeyboardEvent) {
  switch (e.key) {
    case 'ArrowLeft':
      handlePrev();
      break;
    case 'ArrowRight':
      handleNext();
      break;
    case 'Escape':
      handleClose();
      break;
    case '+':
    case '=':
      handleZoomIn();
      break;
    case '-':
      handleZoomOut();
      break;
  }
}

// 鼠标滚轮缩放
function handleWheel(e: WheelEvent) {
  e.preventDefault();
  if (e.deltaY < 0) {
    handleZoomIn();
  } else {
    handleZoomOut();
  }
}

// 鼠标拖拽开始
function handleDragStart(e: MouseEvent) {
  isDragging.value = true;
  dragStart.value = { x: e.clientX - translate.value.x, y: e.clientY - translate.value.y };
}

// 鼠标拖拽移动
function handleDragMove(e: MouseEvent) {
  if (!isDragging.value) return;
  translate.value = {
    x: e.clientX - dragStart.value.x,
    y: e.clientY - dragStart.value.y
  };
}

// 鼠标拖拽结束
function handleDragEnd() {
  isDragging.value = false;
}

// 监听 props.initialIndex 变化
watch(
  () => props.initialIndex,
  val => {
    if (val !== undefined) {
      currentIndex.value = val;
      resetTransform();
    }
  }
);

// 监听 visible 变化
watch(
  () => props.visible,
  val => {
    if (val) {
      document.addEventListener('keydown', handleKeyDown);
    } else {
      document.removeEventListener('keydown', handleKeyDown);
    }
  }
);

onMounted(() => {
  if (props.visible) {
    document.addEventListener('keydown', handleKeyDown);
  }
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeyDown);
});

const formatPercent = (value: number) => {
  return Math.round(value * 100);
};
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="visible"
        class="image-preview-overlay"
        role="button"
        tabindex="0"
        @click.self="handleClose"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="preview-container">
          <!-- 工具栏 -->
          <div class="preview-toolbar">
            <div class="toolbar-left">
              <span class="image-counter">{{ currentIndex + 1 }} / {{ files.length }}</span>
              <span class="image-name">{{ currentImage?.fileName }}</span>
            </div>

            <div class="toolbar-center">
              <NButton quaternary circle size="small" :disabled="!hasPrev" @click="handlePrev">
                <template #icon>
                  <NIcon aria-hidden="true"><ChevronBackOutline /></NIcon>
                </template>
              </NButton>

              <NButton quaternary circle size="small" :disabled="scale <= 0.25" @click="handleZoomOut">
                <template #icon>
                  <NIcon aria-hidden="true"><ContractOutline /></NIcon>
                </template>
              </NButton>

              <span class="scale-text">{{ formatPercent(scale) }}%</span>

              <NButton quaternary circle size="small" :disabled="scale >= 5" @click="handleZoomIn">
                <template #icon>
                  <NIcon aria-hidden="true"><ExpandOutline /></NIcon>
                </template>
              </NButton>

              <NButton quaternary circle size="small" @click="handleRotate('left')">
                <template #icon>
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </template>
              </NButton>

              <NButton quaternary circle size="small" @click="handleReset">
                <template #icon>
                  <NIcon aria-hidden="true"><ContractOutline /></NIcon>
                </template>
                重置
              </NButton>

              <NButton quaternary circle size="small" :disabled="!hasNext" @click="handleNext">
                <template #icon>
                  <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
                </template>
              </NButton>
            </div>

            <div class="toolbar-right">
              <NButton quaternary circle size="small" @click="handleDownload">
                <template #icon>
                  <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
                </template>
              </NButton>
              <NButton quaternary circle size="small" @click="handleClose">
                <template #icon>
                  <NIcon aria-hidden="true"><CloseOutline /></NIcon>
                </template>
              </NButton>
            </div>
          </div>

          <!-- 图片区域 -->
          <div
            class="preview-image-wrapper"
            @wheel="handleWheel"
            @mousedown="handleDragStart"
            @mousemove="handleDragMove"
            @mouseup="handleDragEnd"
            @mouseleave="handleDragEnd"
          >
            <NSpin v-if="loading" class="image-loading" />
            <img
              v-if="currentImage"
              :src="currentImage.filePath"
              :alt="currentImage.fileName"
              class="preview-image"
              :style="{
                transform: `scale(${scale}) rotate(${rotation}deg) translate(${translate.x / scale}px, ${translate.y / scale}px)`,
                cursor: isDragging ? 'grabbing' : 'grab'
              }"
              @load="loading = false"
              @error="loading = false"
            />
          </div>

          <!-- 缩略图列表 -->
          <div v-if="files.length > 1" class="thumbnail-list">
            <div
              v-for="(file, index) in files"
              :key="file.id"
              class="thumbnail-item"
              :class="{ active: index === currentIndex }"
              role="button"
              tabindex="0"
              @click="
                currentIndex = index;
                resetTransform();
              "
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <img :src="file.filePath" :alt="file.fileName" />
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.image-preview-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.9);
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.preview-toolbar {
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: rgba(0, 0, 0, 0.8);
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.toolbar-center {
  display: flex;
  align-items: center;
  gap: 4px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.preview-toolbar :deep(.n-button) {
  color: #fff;
}

.preview-toolbar :deep(.n-button:hover:not(:disabled)) {
  background: rgba(255, 255, 255, 0.1);
}

.preview-toolbar :deep(.n-button:disabled) {
  color: rgba(255, 255, 255, 0.3);
}

.image-counter {
  color: #fff;
  font-size: 14px;
  font-weight: 500;
}

.image-name {
  color: rgba(255, 255, 255, 0.7);
  font-size: 13px;
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scale-text {
  color: #fff;
  font-size: 13px;
  min-width: 50px;
  text-align: center;
}

.preview-image-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
}

.preview-image {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  transition: transform 0.2s;
  user-select: none;
}

.image-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.thumbnail-list {
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px;
  background: rgba(0, 0, 0, 0.8);
  overflow-x: auto;
}

.thumbnail-item {
  width: 60px;
  height: 60px;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  opacity: 0.5;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 2px solid transparent;
  flex-shrink: 0;
}

.thumbnail-item:hover {
  opacity: 0.8;
}

.thumbnail-item.active {
  opacity: 1;
  border-color: rgb(var(--primary-color));
}

.thumbnail-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
