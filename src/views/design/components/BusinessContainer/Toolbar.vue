<script lang="ts" setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { Point, util } from 'fabric';
import { nanoid } from 'nanoid';
import type { BusinessContainer } from '@/views/design/extension/object/BusinessContainer';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import { useTemplatesStore } from '@/views/design/store';
import useHandleElement from '@/views/design/hooks/useHandleElement';
import ConfirmDialog from '@/views/design/components/ConfirmDialog/index.vue';

const props = defineProps<{
  container: BusinessContainer | null;
}>();

const emit = defineEmits<{
  (e: 'openSettings'): void;
  (e: 'openTitle'): void;
  (e: 'deleted'): void;
}>();

const templatesStore = useTemplatesStore();

const toolbarDomRef = ref<HTMLElement | null>(null);
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const visible = ref(false);
const isToolbarHovering = ref(false);
const isContainerHovering = ref(false);
const isDragging = ref(false);
const toolbarPosition = ref({ left: 0, top: 0 });
const pendingDeleteId = ref<string | null>(null);

const toolbarStyle = computed(() => ({
  left: `${toolbarPosition.value.left}px`,
  top: `${toolbarPosition.value.top}px`
}));

/**
 * 2026-09-14 chenweihua：锚在标题栏右上角；仅悬停静止时定位，拖动中不跟绘。
 */
const updatePosition = () => {
  if (!props.container) return;

  const [canvas] = useCanvas();
  if (!canvas) return;

  const canvasEl = canvas.getElement();
  const canvasRect = canvasEl.getBoundingClientRect();
  const vpt = canvas.viewportTransform;
  if (!vpt) return;

  const bound = props.container.getBoundingRect();
  const titleH =
    typeof (props.container as any).getTitleBarHeight === 'function'
      ? Number((props.container as any).getTitleBarHeight()) || 0
      : 0;

  const sceneX = bound.left + bound.width;
  const sceneY = bound.top - titleH;
  const screen = util.transformPoint(new Point(sceneX, sceneY), vpt);

  toolbarPosition.value = {
    left: canvasRect.left + screen.x,
    top: canvasRect.top + screen.y
  };
};

const showToolbar = async () => {
  // 拖动中不显示
  if (isDragging.value) return;
  visible.value = true;
  await nextTick();
  if (!props.container || isDragging.value) {
    visible.value = false;
    return;
  }
  updatePosition();
};

const hideToolbar = () => {
  if (isToolbarHovering.value || isContainerHovering.value) return;
  visible.value = false;
};

let hideTimer: ReturnType<typeof setTimeout> | null = null;

// 2026-09-14 chenweihua：离开元素后延时 2s 再隐藏；鼠标在工具条上则始终保留
const delayedHideCheck = () => {
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (!isToolbarHovering.value && !isContainerHovering.value && !isDragging.value) {
      visible.value = false;
    }
    hideTimer = null;
  }, 2000);
};

const cancelHideTimer = () => {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
};

const handleToolbarMouseEnter = () => {
  isToolbarHovering.value = true;
  cancelHideTimer();
};

const handleToolbarMouseLeave = () => {
  isToolbarHovering.value = false;
  delayedHideCheck();
};

const onContainerMouseEnter = () => {
  isContainerHovering.value = true;
  cancelHideTimer();
  showToolbar();
};

const onContainerMouseLeave = () => {
  isContainerHovering.value = false;
  delayedHideCheck();
};

const handleSettings = () => {
  emit('openSettings');
};

const handleTitle = () => {
  emit('openTitle');
};

const handleCopy = async () => {
  if (!props.container) return;

  const [canvas] = useCanvas();
  if (!canvas) return;

  try {
    const cloned = await props.container.cloneBusinessContainer();
    cloned.set({
      left: (props.container.left || 0) + 20,
      top: (props.container.top || 0) + 20,
      id: nanoid(10)
    });
    canvas.add(cloned);
    canvas.setActiveObject(cloned);
    canvas.requestRenderAll();
    templatesStore.addElement(cloned);
  } catch (error) {
    console.error('复制业务容器失败:', error);
  }
};

const handleDelete = () => {
  const containerToDelete = props.container;
  if (!containerToDelete) {
    console.error('No container to delete');
    return;
  }
  pendingDeleteId.value = containerToDelete.id;
  confirmDialogRef.value?.show();
};

const handleDeleteConfirm = () => {
  if (!pendingDeleteId.value) return;
  // 2026-09-14 chenweihua：先收起工具条再删，并立刻 requestRenderAll，保证画布与 Overlay 同步消失
  visible.value = false;
  isContainerHovering.value = false;
  isToolbarHovering.value = false;
  const id = pendingDeleteId.value;
  pendingDeleteId.value = null;
  const { deleteElement } = useHandleElement();
  deleteElement(id);
  emit('deleted');
  const [canvas] = useCanvas();
  canvas?.discardActiveObject?.();
  canvas?.requestRenderAll?.();
};

const handleDeleteCancel = () => {
  pendingDeleteId.value = null;
};

watch(
  () => props.container,
  (newContainer, oldContainer) => {
    if (newContainer) {
      if (!isDragging.value) updatePosition();
      if (isContainerHovering.value && newContainer !== oldContainer && !isDragging.value) {
        visible.value = true;
      }
    } else {
      visible.value = false;
    }
  },
  { immediate: true }
);

// 2026-09-14 chenweihua：拖动中隐藏工具条，不跟元素移动；松手后若鼠标仍在元素上再显示
const onDragStart = () => {
  isDragging.value = true;
  visible.value = false;
  cancelHideTimer();
};

const onDragEnd = (e?: any) => {
  isDragging.value = false;
  if (!props.container) return;
  const stillOnContainer = isContainerHovering.value || e?.target === props.container;
  if (stillOnContainer) {
    isContainerHovering.value = true;
    showToolbar();
  }
};

const onViewportChange = () => {
  if (visible.value && props.container && !isDragging.value) {
    updatePosition();
  }
};

onMounted(() => {
  const [canvas] = useCanvas();
  if (canvas) {
    canvas.on('object:moving', onDragStart);
    canvas.on('object:scaling', onDragStart);
    canvas.on('object:rotating', onDragStart);
    canvas.on('object:resizing', onDragStart);
    canvas.on('mouse:up', onDragEnd);
    canvas.on('object:modified', onDragEnd);
    canvas.on('mouse:wheel', onViewportChange);
  }
});

onUnmounted(() => {
  const [canvas] = useCanvas();
  if (canvas) {
    canvas.off('object:moving', onDragStart);
    canvas.off('object:scaling', onDragStart);
    canvas.off('object:rotating', onDragStart);
    canvas.off('object:resizing', onDragStart);
    canvas.off('mouse:up', onDragEnd);
    canvas.off('object:modified', onDragEnd);
    canvas.off('mouse:wheel', onViewportChange);
  }
  cancelHideTimer();
});

defineExpose({
  showToolbar,
  hideToolbar,
  updatePosition,
  onContainerMouseEnter,
  onContainerMouseLeave
});
</script>

<template>
  <div
    v-show="visible"
    ref="toolbarDomRef"
    class="bc-toolbar"
    :style="toolbarStyle"
    @mouseenter="handleToolbarMouseEnter"
    @mouseleave="handleToolbarMouseLeave"
  >
    <div
      class="bc-toolbar-btn"
      role="button"
      tabindex="0"
      @click="handleSettings"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      设置
    </div>
    <div
      class="bc-toolbar-btn"
      role="button"
      tabindex="0"
      @click="handleTitle"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      标题
    </div>
    <div
      class="bc-toolbar-btn"
      role="button"
      tabindex="0"
      @click="handleCopy"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      复制
    </div>
    <div
      class="bc-toolbar-btn bc-toolbar-btn-danger"
      role="button"
      tabindex="0"
      @click="handleDelete"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      删除
    </div>
    <ConfirmDialog
      ref="confirmDialogRef"
      title="提示"
      message="确定要删除该业务容器吗？"
      confirm-text="确定"
      cancel-text="取消"
      type="warning"
      @confirm="handleDeleteConfirm"
      @cancel="handleDeleteCancel"
    />
  </div>
</template>

<style lang="scss" scoped>
.bc-toolbar {
  position: fixed;
  display: flex;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  z-index: 9999;
  user-select: none;
  transform: translate(-100%, -100%);
  margin-top: -5px;
  pointer-events: auto;

  &-btn {
    padding: 8px 16px;
    font-size: 14px;
    color: var(--text-1, rgb(26, 26, 26));
    cursor: pointer;
    border-right: 1px solid #e0e0e0;
    transition: background-color 0.2s;
    white-space: nowrap;

    &:last-child {
      border-right: none;
    }

    &:hover {
      background-color: #f5f5f5;
    }

    &.active {
      color: #409eff;
      background-color: #ecf5ff;
    }

    &-danger {
      color: #f56c6c;

      &:hover {
        background-color: #fef0f0;
      }
    }
  }
}
</style>
