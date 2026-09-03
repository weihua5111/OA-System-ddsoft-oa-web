<script setup lang="ts">
/**
 * 网格设计器主体组件
 * 支持拖拽和调整大小的网格布局
 * 
 * 功能说明：
 * 1. 网格布局展示
 * 2. 拖拽移动
 * 3. 调整大小
 * 4. 组件渲染
 * 5. 拖拽放置
 */
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { NIcon, NButton, NSpin } from 'naive-ui';
;
import type { GridItemConfig } from '../types';

interface Props {
  /** 网格布局数据 */
  layout: GridItemConfig[];
  /** 是否可拖拽 */
  draggable?: boolean;
  /** 是否可调整大小 */
  resizable?: boolean;
  /** 列数 */
  colNum?: number;
  /** 行高 */
  rowHeight?: number;
  /** 是否加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  draggable: true,
  resizable: true,
  colNum: 12,
  rowHeight: 30,
  loading: false
});

const emit = defineEmits<{
  (e: 'update:layout', layout: GridItemConfig[]): void;
  (e: 'remove', index: number): void;
  (e: 'item-click', item: GridItemConfig, index: number): void;
  (e: 'layout-updated', layout: GridItemConfig[]): void;
  (e: 'item-drop', event: DragEvent, item: GridItemConfig): void;
}>();

/** 容器引用 */
const containerRef = ref<HTMLElement | null>(null);
/** 容器宽度 */
const containerWidth = ref(1200);
/** 实际列宽 */
const colWidth = computed(() => Math.floor(containerWidth.value / props.colNum));
/** 拖拽状态 */
const isDragging = ref(false);
/** 调整大小状态 */
const isResizing = ref(false);
/** 当前拖拽项索引 */
const draggingIndex = ref<number | null>(null);
/** 当前调整大小项索引 */
const resizingIndex = ref<number | null>(null);
/** 拖拽起始位置 */
const dragStartPos = ref({ x: 0, y: 0 });
/** 拖拽起始项位置 */
const dragStartItemPos = ref({ x: 0, y: 0 });
/** 选中项 */
const selectedIndex = ref<number | null>(null);

/** 组件映射 - 预设组件 */
const componentMap: Record<string, unknown> = {
  // 基础面板
  HomePanel: () => import('../../panels/HomePanel.vue').then(m => m.default),
  TaskPanel: () => import('../../panels/TaskPanel.vue').then(m => m.default),
  ProjectPanel: () => import('../../panels/ProjectPanel.vue').then(m => m.default),
  CalendarPanel: () => import('../../panels/CalendarPanel.vue').then(m => m.default),
  
  // 原有组件
  BusinessPanel: () => import('../../panels/BusinessPanel.vue').then(m => m.default),
  CommentPanel: () => import('../../panels/CommentPanel.vue').then(m => m.default),
  NewsPanel: () => import('../../panels/NewsPanel.vue').then(m => m.default),
  ConferencePanel: () => import('../../panels/ConferencePanel.vue').then(m => m.default),
  RankingPanel: () => import('../../panels/RankingPanel.vue').then(m => m.default),
  QuickApplication: () => import('../../panels/QuickApplicationPanel.vue').then(m => m.default),
  BacklogPanel: () => import('../../panels/BacklogPanel.vue').then(m => m.default),
  CheckInPanel: () => import('../../panels/CheckInPanel.vue').then(m => m.default),
  WeatherPanel: () => import('../../panels/WeatherPanel.vue').then(m => m.default),
  TablePanel: () => import('../../panels/TablePanel.vue').then(m => m.default),
  CarouselPanel: () => import('../../panels/CarouselPanel.vue').then(m => m.default),
  FliePanel: () => import('../../panels/FliePanel.vue').then(m => m.default),
  
  // 高级组件
  DataCenterPanel: () => import('../../panels/DataCenterPanel.vue').then(m => m.default),
  WorkGroupPanel: () => import('../../panels/WorkGroupPanel.vue').then(m => m.default),
  LearningPanel: () => import('../../panels/LearningPanel.vue').then(m => m.default),
  TaskDataPanel: () => import('../../panels/TaskDataPanel.vue').then(m => m.default),
  KeyTaskPanel: () => import('../../panels/KeyTaskPanel.vue').then(m => m.default),
};

/** 已加载的组件缓存 */
const componentCache = ref<Record<string, unknown>>({});

/** 样式计算 */
function getItemStyle(item: GridItemConfig) {
  const x = item.x * colWidth.value;
  const y = item.y * props.rowHeight;
  const w = item.w * colWidth.value;
  const h = item.h * props.rowHeight;
  
  return {
    position: 'absolute' as const,
    left: `${x}px`,
    top: `${y}px`,
    width: `${w}px`,
    height: `${h}px`,
    transition: isDragging.value || isResizing.value ? 'none' : 'all 0.15s ease'
  };
}

/** 获取网格容器高度 */
const containerHeight = computed(() => {
  if (props.layout.length === 0) return 400;
  const maxY = Math.max(...props.layout.map(l => l.y + l.h));
  return (maxY + 2) * props.rowHeight;
});

/** 处理删除 */
function handleRemove(index: number) {
  emit('remove', index);
}

/** 处理点击 */
function handleItemClick(item: GridItemConfig, index: number) {
  selectedIndex.value = index;
  emit('item-click', item, index);
}

/** 拖拽开始 */
function handleDragStart(index: number, event: MouseEvent) {
  if (!props.draggable) return;
  
  const item = props.layout[index];
  if (item.static || item.locked) return;
  
  isDragging.value = true;
  draggingIndex.value = index;
  selectedIndex.value = index;
  dragStartPos.value = { x: event.clientX, y: event.clientY };
  dragStartItemPos.value = { x: item.x, y: item.y };
  
  document.addEventListener('mousemove', handleDragMove);
  document.addEventListener('mouseup', handleDragEnd);
}

/** 拖拽移动 */
function handleDragMove(event: MouseEvent) {
  if (!isDragging.value || draggingIndex.value === null) return;
  
  const deltaX = event.clientX - dragStartPos.value.x;
  const deltaY = event.clientY - dragStartPos.value.y;
  
  const item = props.layout[draggingIndex.value];
  const newX = Math.max(0, Math.round((item.x * colWidth.value + deltaX) / colWidth.value));
  const newY = Math.max(0, Math.round((item.y * props.rowHeight + deltaY) / props.rowHeight));
  
  // 边界检查
  const maxX = props.colNum - item.w;
  const clampedX = Math.min(newX, maxX);
  
  const newLayout = [...props.layout];
  newLayout[draggingIndex.value] = { ...item, x: clampedX, y: newY };
  emit('update:layout', newLayout);
}

/** 拖拽结束 */
function handleDragEnd() {
  isDragging.value = false;
  draggingIndex.value = null;
  document.removeEventListener('mousemove', handleDragMove);
  document.removeEventListener('mouseup', handleDragEnd);
  emit('layout-updated', props.layout);
}

/** 调整大小开始 */
function handleResizeStart(index: number, event: MouseEvent) {
  if (!props.resizable) return;
  
  const item = props.layout[index];
  if (item.static || item.locked) return;
  
  isResizing.value = true;
  resizingIndex.value = index;
  selectedIndex.value = index;
  dragStartPos.value = { x: event.clientX, y: event.clientY };
  dragStartItemPos.value = { x: item.w, y: item.h };
  
  document.addEventListener('mousemove', handleResizeMove);
  document.addEventListener('mouseup', handleResizeEnd);
}

/** 调整大小移动 */
function handleResizeMove(event: MouseEvent) {
  if (!isResizing.value || resizingIndex.value === null) return;
  
  const deltaX = event.clientX - dragStartPos.value.x;
  const deltaY = event.clientY - dragStartPos.value.y;
  
  const item = props.layout[resizingIndex.value];
  const newW = Math.max(1, item.w + Math.round(deltaX / colWidth.value));
  const newH = Math.max(1, item.h + Math.round(deltaY / props.rowHeight));
  
  // 边界检查
  const maxW = props.colNum - item.x;
  const clampedW = Math.min(newW, maxW);
  
  // 应用约束
  const minW = item.minW || 1;
  const maxWItem = item.maxW || props.colNum;
  const minH = item.minH || 1;
  const maxHItem = item.maxH || 50;
  
  const finalW = Math.max(minW, Math.min(clampedW, maxWItem));
  const finalH = Math.max(minH, Math.min(newH, maxHItem));
  
  const newLayout = [...props.layout];
  newLayout[resizingIndex.value] = { ...item, w: finalW, h: finalH };
  emit('update:layout', newLayout);
}

/** 调整大小结束 */
function handleResizeEnd() {
  isResizing.value = false;
  resizingIndex.value = null;
  document.removeEventListener('mousemove', handleResizeMove);
  document.removeEventListener('mouseup', handleResizeEnd);
  emit('layout-updated', props.layout);
}

/** 计算容器宽度 */
function updateContainerWidth() {
  if (containerRef.value) {
    containerWidth.value = containerRef.value.offsetWidth;
  }
}

/** 处理外部拖放 */
function handleDrop(event: DragEvent) {
  event.preventDefault();
  
  if (!event.dataTransfer) return;
  
  try {
    const data = event.dataTransfer.getData('application/json');
    if (data) {
      const component = JSON.parse(data);
      emit('item-drop', event, component as GridItemConfig);
    }
  } catch (e) {
    console.error('拖放数据解析失败:', e);
  }
}

function handleDragOver(event: DragEvent) {
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy';
  }
}

/** 初始化 */
onMounted(() => {
  updateContainerWidth();
  window.addEventListener('resize', updateContainerWidth);
});

/** 清理 */
onUnmounted(() => {
  window.removeEventListener('resize', updateContainerWidth);
  document.removeEventListener('mousemove', handleDragMove);
  document.removeEventListener('mouseup', handleDragEnd);
  document.removeEventListener('mousemove', handleResizeMove);
  document.removeEventListener('mouseup', handleResizeEnd);
});

/** 监听布局变化 */
watch(() => props.layout, () => {
  nextTick(updateContainerWidth);
}, { deep: true });

/** 暴露方法 */
defineExpose({
  updateContainerWidth
});
</script>

<template>
  <div 
    ref="containerRef"
    class="grid-design-body"
    :class="{ 'is-dragging': isDragging, 'is-resizing': isResizing }"
    @drop="handleDrop"
    @dragover="handleDragOver"
  >
    <NSpin :show="loading" description="加载中...">
      <div 
        class="grid-container" 
        :style="{ height: `${containerHeight}px` }"
      >
        <!-- 网格辅助线（可选） -->
        <div class="grid-lines">
          <div 
            v-for="i in colNum" 
            :key="'line-' + i" 
            class="grid-line-v"
            :style="{ left: `${i * colWidth}px` }"
          />
        </div>
        
        <!-- 网格项 -->
        <div
          v-for="(item, index) in layout"
          :key="item.i"
          class="grid-item"
          :class="{ 
            'is-dragging': draggingIndex === index,
            'is-resizing': resizingIndex === index,
            'is-static': item.static,
            'is-locked': item.locked,
            'is-selected': selectedIndex === index
          }"
          :style="getItemStyle(item)"
          @mousedown="handleDragStart(index, $event)"
          @click="handleItemClick(item, index)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <!-- 删除按钮 -->
          <NButton
            v-if="!item.static && !item.locked"
            text
            circle
            size="small"
            class="delete-btn"
            @click.stop="handleRemove(index)"
          >
            <template #icon>
              <NIcon :component="CloseOutline" aria-hidden="true" />
            </template>
          </NButton>
          
          <!-- 锁定按钮 -->
          <NButton
            v-if="item.locked"
            text
            circle
            size="small"
            class="lock-btn"
          >
            <template #icon>
              <NIcon :component="LockClosedOutline" aria-hidden="true" />
            </template>
          </NButton>
          
          <!-- 组件内容 -->
          <div class="grid-item-content">
            <div class="placeholder-component">
              <span class="component-icon">{{ item.component.charAt(0) }}</span>
              <span class="component-name">{{ item.component }}</span>
            </div>
          </div>
          
          <!-- 拖拽手柄 -->
          <div 
            v-if="draggable && !item.static && !item.locked" 
            class="drag-handle"
          ></div>
          
          <!-- 调整大小手柄 -->
          <div 
            v-if="resizable && !item.static && !item.locked" 
            class="resize-handle"
            @mousedown.stop="handleResizeStart(index, $event)"
          ></div>
        </div>
        
        <!-- 空状态 -->
        <div v-if="layout.length === 0 && !loading" class="empty-state">
          <p>暂无组件</p>
          <p>点击上方"添加组件"按钮添加</p>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.grid-design-body {
  width: 100%;
  min-height: 400px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 16px;
  position: relative;
  overflow: hidden;
}

.grid-container {
  position: relative;
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.grid-lines {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  pointer-events: none;
  opacity: 0.1;
}

.grid-line-v {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: #0088fe;
}

.grid-item {
  position: absolute;
  background: rgb(var(--container-bg-color));
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  overflow: hidden;
  transition: box-shadow 0.2s;
  z-index: 1;
}

.grid-item:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
  z-index: 10;
}

.grid-item.is-selected {
  border-color: #0088fe;
  border-width: 2px;
}

.grid-item.is-dragging,
.grid-item.is-resizing {
  z-index: 100;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
  opacity: 0.9;
  cursor: grabbing;
}

.grid-item.is-static {
  background: var(--hover-bg-color);
  cursor: default;
}

.grid-item.is-locked {
  cursor: not-allowed;
  opacity: 0.7;
}

.grid-item-content {
  width: 100%;
  height: 100%;
  overflow: auto;
}

.placeholder-component {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: var(--hover-bg-color);
  color: #999;
}

.component-icon {
  width: 48px;
  height: 48px;
  background: #0088fe;
  color: #fff;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 600;
  margin-bottom: 8px;
}

.component-name {
  font-size: 14px;
  font-weight: 500;
}

.delete-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 20;
  opacity: 0;
  transition: opacity 0.2s;
  color: #999;
}

.grid-item:hover .delete-btn {
  opacity: 1;
}

.delete-btn:hover {
  color: #d03050 !important;
}

.lock-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 20;
  color: #fa8c16;
}

.drag-handle {
  position: absolute;
  top: 0;
  left: 0;
  right: 20px;
  height: 24px;
  cursor: grab;
  background: transparent;
  z-index: 15;
}

.drag-handle:hover {
  background: rgba(0, 136, 254, 0.1);
}

.resize-handle {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 24px;
  height: 24px;
  cursor: se-resize;
  z-index: 15;
}

.resize-handle::after {
  content: '';
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: 12px;
  height: 12px;
  border-right: 3px solid #ccc;
  border-bottom: 3px solid #ccc;
}

.grid-item:hover .resize-handle::after {
  border-color: #0088fe;
}

.empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  color: #999;
}

.empty-state p {
  margin: 8px 0;
}

.empty-state p:first-child {
  font-size: 18px;
  font-weight: 500;
}

.empty-state p:last-child {
  font-size: 14px;
}

.is-dragging,
.is-resizing {
  user-select: none;
}
</style>
