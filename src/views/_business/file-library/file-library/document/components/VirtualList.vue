<script setup lang="ts">
/**
 * 虚拟滚动列表组件
 * 【对齐旧tr 旧tr/src/components/File/DocumentPage/VirtualList.vue:虚拟滚动】
 *
 * 功能：
 * - 支持大量文件的高性能渲染
 * - 计算可视区域，只渲染可见部分 + buffer
 * - 使用 transform: translateY() 定位
 * - 支持 box 和 list 两种视图模式
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import folderIcon from '@/assets/images/png/filesystem/wenjianjia.svg';
import type { FileItem } from '@/types/api/file';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  itemHeight: 40,
  bufferSize: 5,
  viewType: 'list',
  cols: 5
});

// 事件
const emit = defineEmits<{
  (e: 'open-xls', id: string | number): void;
  (e: 'get-into-folder', id: string | number): void;
  (e: 'input-new-name-enter', newName: string): void;
  (e: 'show-log', file: FileItem): void;
  (e: 'updade-ueditor', file: FileItem): void;
}>();

defineOptions({
  name: 'VirtualList'
});

interface Props {
  /** 完整数据列表 */
  listData: FileItem[];
  /** 每项高度 (默认40px) */
  itemHeight?: number;
  /** 缓冲区大小 (默认5项) */
  bufferSize?: number;
  /** 视图类型: box | list */
  viewType?: 'box' | 'list';
  /** 网格列数 (box模式) */
  cols?: number;
}

// 滚动容器引用
const containerRef = ref<HTMLElement | null>(null);

// 滚动位置
const scrollTop = ref(0);

// 容器尺寸
const containerHeight = ref(0);
const containerWidth = ref(0);

// 计算每项高度
const actualItemHeight = computed(() => {
  if (props.viewType === 'box') {
    // box 模式：每个文件项高度约为 120px (64px 图标 + 16px padding + 40px 名称)
    return 120;
  }
  return props.itemHeight;
});

// 计算可视区域内的项数
const visibleCount = computed(() => {
  return Math.ceil(containerHeight.value / actualItemHeight.value) + props.bufferSize * 2;
});

// 计算起始索引
const startIndex = computed(() => {
  return Math.max(0, Math.floor(scrollTop.value / actualItemHeight.value) - props.bufferSize);
});

// 计算结束索引
const endIndex = computed(() => {
  return Math.min(props.listData.length, startIndex.value + visibleCount.value);
});

// 可见数据
const visibleData = computed(() => {
  return props.listData.slice(startIndex.value, endIndex.value);
});

// 总高度
const totalHeight = computed(() => {
  if (props.viewType === 'box') {
    // 计算总行数
    const totalRows = Math.ceil(props.listData.length / props.cols);
    return totalRows * actualItemHeight.value;
  }
  return props.listData.length * actualItemHeight.value;
});

// 偏移量
const offsetY = computed(() => {
  return startIndex.value * actualItemHeight.value;
});

// 滚动处理
function handleScroll(e: Event) {
  const target = e.target as HTMLElement;
  scrollTop.value = target.scrollTop;
}

// 计算容器尺寸
function updateContainerSize() {
  if (containerRef.value) {
    containerHeight.value = containerRef.value.clientHeight;
    containerWidth.value = containerRef.value.clientWidth;
  }
}

// 滚动到顶部
function scrollToTop() {
  if (containerRef.value) {
    containerRef.value.scrollTop = 0;
    scrollTop.value = 0;
  }
}

// 文件操作事件转发
function handleOpenXls(id: string | number) {
  emit('open-xls', id);
}

function handleGetIntoFolder(id: string | number) {
  emit('get-into-folder', id);
}

function handleShowLog(file: FileItem) {
  emit('show-log', file);
}

function handleUpdateUeditor(file: FileItem) {
  emit('updade-ueditor', file);
}

function handleInputNewNameEnter(newName: string) {
  emit('input-new-name-enter', newName);
}

// 获取文件夹图标
function getFolderIcon() {
  return folderIcon;
}

// 监听数据变化，重置滚动位置
watch(
  () => props.listData,
  () => {
    nextTick(() => {
      scrollToTop();
      updateContainerSize();
    });
  },
  { deep: true }
);

// 监听窗口大小变化
let resizeObserver: ResizeObserver | null = null;

onMounted(() => {
  updateContainerSize();

  // 使用 ResizeObserver 监听容器尺寸变化
  if (containerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      updateContainerSize();
    });
    resizeObserver.observe(containerRef.value);
  }
});

onUnmounted(() => {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
});

// 暴露方法给父组件
defineExpose({
  scrollToTop
});
</script>

<template>
  <div ref="containerRef" class="virtual-list-container" @scroll="handleScroll">
    <div class="virtual-list-content" :style="{ height: `${totalHeight}px` }">
      <div class="virtual-list-visible" :style="{ transform: `translateY(${offsetY}px)` }">
        <!-- Box 视图模式：网格布局 -->
        <template v-if="viewType === 'box'">
          <div class="virtual-box-grid" :style="{ gridTemplateColumns: `repeat(${cols}, 1fr)` }">
            <div
              v-for="file in visibleData"
              :key="String(file.id)"
              class="file-box"
              role="button"
              tabindex="0"
              @click="$emit('select', file)"
              @dblclick="handleGetIntoFolder(file.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="pic-box">
                <img :src="folderIcon" class="file-box-pic" :alt="$t('fileLibrary.virtualList.folderIconAlt')" />
              </div>
              <div class="file-box-name" :title="file.fileShowName">
                {{ file.fileShowName }}
              </div>
            </div>
          </div>
        </template>

        <!-- List 视图模式：列表布局 -->
        <template v-else>
          <div class="virtual-list-rows">
            <div
              v-for="file in visibleData"
              :key="String(file.id)"
              class="file-list"
              role="button"
              tabindex="0"
              @click="$emit('select', file)"
              @dblclick="handleGetIntoFolder(file.id)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <img :src="folderIcon" class="file-list-pic" :alt="$t('fileLibrary.virtualList.folderIconAlt')" />
              <div class="file-list-name" :title="file.fileShowName">
                {{ file.fileShowName }}
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.virtual-list-container {
  width: 100%;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
}

.virtual-list-content {
  width: 100%;
  position: relative;
}

.virtual-list-visible {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  will-change: transform;
}

/* Box 视图样式 */
.virtual-box-grid {
  display: grid;
  gap: 8px;
  padding: 8px;
}

/* List 视图样式 */
.virtual-list-rows {
  display: flex;
  flex-direction: column;
}

/* 文件盒子样式 */
.file-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--hover-bg-color);
  }
}

.pic-box {
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.file-box-pic {
  max-width: 64px;
  max-height: 64px;
}

.file-box-name {
  width: 100%;
  text-align: center;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 4px;
  color: #333;
}

/* 文件列表样式 */
.file-list {
  display: flex;
  flex-direction: row;
  align-items: center;
  padding: 8px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-bottom: 1px solid #f0f0f0;

  &:hover {
    background-color: #e6f7ff;
  }
}

.file-list-pic {
  max-width: 32px;
  max-height: 20px;
  margin-right: 8px;
  flex-shrink: 0;
}

.file-list-name {
  flex-grow: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #333;
}
</style>
