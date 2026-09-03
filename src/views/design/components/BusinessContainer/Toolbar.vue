<template>
  <div
    v-show="visible"
    ref="toolbarDomRef"
    class="bc-toolbar"
    :style="toolbarStyle"
    @mouseenter="handleToolbarMouseEnter"
    @mouseleave="handleToolbarMouseLeave"
  >
    <div class="bc-toolbar-btn" @click="handleSettings" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">设置</div>
    <div class="bc-toolbar-btn" @click="handleTitle" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">标题</div>
    <div class="bc-toolbar-btn" @click="handleCopy" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">复制</div>
    <div class="bc-toolbar-btn bc-toolbar-btn-danger" @click="handleDelete" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">删除</div>
    <ConfirmDialog
      ref="confirmDialogRef"
      title="提示"
      :message="'确定要删除该业务容器吗？'"
      confirm-text="确定"
      cancel-text="取消"
      type="warning"
      @confirm="handleDeleteConfirm"
      @cancel="handleDeleteCancel"
    />
  </div>
</template>

<script lang="ts" setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { BusinessContainer } from '@/views/design/extension/object/BusinessContainer'
import useCanvas from '@/views/design/views/Canvas/useCanvas'
import { useMainStore, useTemplatesStore } from '@/views/design/store'
import useHandleElement from '@/views/design/hooks/useHandleElement'
import { storeToRefs } from 'pinia'
import { nanoid } from 'nanoid'
import ConfirmDialog from '@/views/design/components/ConfirmDialog/index.vue'

const props = defineProps<{
  container: BusinessContainer | null
}>()

const emit = defineEmits<{
  (e: 'openSettings'): void
  (e: 'openTitle'): void
  (e: 'deleted'): void
}>()

const templatesStore = useTemplatesStore()

const toolbarDomRef = ref<HTMLElement | null>(null)
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null)
const visible = ref(false)
const isToolbarHovering = ref(false)
const isContainerHovering = ref(false)
const toolbarPosition = ref({ left: 0, top: 0 })
const pendingDeleteId = ref<string | null>(null)

// 工具栏样式
const toolbarStyle = computed(() => ({
  left: `${toolbarPosition.value.left}px`,
  top: `${toolbarPosition.value.top}px`
}))

// 更新工具栏位置- 使用相对于画布容器的坐标（包含缩放和平移）
const updatePosition = () => {
  if (!props.container) return
  
  const [canvas] = useCanvas()
  if (!canvas) return
  
  // 获取画布的 DOM 元素位置
  const canvasEl = canvas.getElement()
  const canvasRect = canvasEl.getBoundingClientRect()
  
  // 获取容器在画布中的边界框 (Scene Coordinates)
  const bound = props.container.getBoundingRect()
  
  // 获取视口变换矩阵 (Viewport Transform)
  const vpt = canvas.viewportTransform
  if (!vpt) return
  
  // 计算场景中的关键点：容器右上角
  const sceneX = bound.left + bound.width
  const sceneY = bound.top
  
  // 将场景坐标转换为视口坐标
  const viewportX = sceneX * vpt[0] + vpt[4]
  const viewportY = sceneY * vpt[3] + vpt[5]
  
  // 加上画布在页面中的偏移量
  const left = canvasRect.left + viewportX
  const top = canvasRect.top + viewportY
  
  toolbarPosition.value = { left, top }
}

// 显示工具栏
const showToolbar = async () => {
  // 先设置为可见，然后等待 DOM 和 props 更新
  visible.value = true
  await nextTick()
  // 再次检查容器是否还存在
  if (!props.container) {
    visible.value = false
    return
  }
  updatePosition()
}

// 隐藏工具栏
const hideToolbar = () => {
  // 如果鼠标在工具栏或容器上，不隐藏
  if (isToolbarHovering.value || isContainerHovering.value) return
  visible.value = false
}

// 延迟隐藏检查 - 3秒延迟
let hideTimer: ReturnType<typeof setTimeout> | null = null

const delayedHideCheck = () => {
  // 清除之前的定时器
  if (hideTimer) {
    clearTimeout(hideTimer)
  }
  hideTimer = setTimeout(() => {
    if (!isToolbarHovering.value && !isContainerHovering.value) {
      visible.value = false
    }
    hideTimer = null
  }, 1500) // 1.5秒延迟
}

// 取消隐藏定时器
const cancelHideTimer = () => {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

// 鼠标进入工具栏
const handleToolbarMouseEnter = () => {
  isToolbarHovering.value = true
  cancelHideTimer()
}

// 鼠标离开工具栏
const handleToolbarMouseLeave = () => {
  isToolbarHovering.value = false
  delayedHideCheck()
}

// 容器鼠标进入（由父组件调用）
const onContainerMouseEnter = () => {
  isContainerHovering.value = true
  cancelHideTimer()
  showToolbar()
}

// 容器鼠标离开（由父组件调用）
const onContainerMouseLeave = () => {
  isContainerHovering.value = false
  delayedHideCheck()
}

// 设置按钮点击
const handleSettings = () => {
  emit('openSettings')
}

// 标题按钮点击
const handleTitle = () => {
  emit('openTitle')
}

// 复制按钮点击
const handleCopy = async () => {
  if (!props.container) return
  
  const [canvas] = useCanvas()
  if (!canvas) return
  
  try {
    const cloned = await props.container.cloneBusinessContainer()
    cloned.set({
      left: (props.container.left || 0) + 20,
      top: (props.container.top || 0) + 20,
      id: nanoid(10)
    })
    canvas.add(cloned)
    canvas.setActiveObject(cloned)
    canvas.requestRenderAll()
    templatesStore.addElement(cloned)
  } catch (error) {
    console.error('复制业务容器失败:', error)
  }
}

// 删除按钮点击 - 使用自定义确认弹框
const handleDelete = () => {
  const containerToDelete = props.container
  if (!containerToDelete) {
    console.error('No container to delete')
    return
  }
  pendingDeleteId.value = containerToDelete.id
  confirmDialogRef.value?.show()
}

// 确认删除
const handleDeleteConfirm = () => {
  if (!pendingDeleteId.value) return
  visible.value = false
  const { deleteElement } = useHandleElement()
  deleteElement(pendingDeleteId.value)
  emit('deleted')
  pendingDeleteId.value = null
}

// 取消删除
const handleDeleteCancel = () => {
  pendingDeleteId.value = null
}

// 监听容器变化 - 容器变化时自动更新位置，如果正在悬浮则显示工具栏
watch(() => props.container, (newContainer, oldContainer) => {
  if (newContainer) {
    // 容器变化时更新位置
    updatePosition()
    // 如果是新容器进入且标记为悬浮状态，确保显示
    if (isContainerHovering.value && newContainer !== oldContainer) {
      visible.value = true
    }
  } else {
    visible.value = false
  }
}, { immediate: true })

// 监听画布缩放和平移
let rafId: number | null = null
const onCanvasChange = () => {
  if (visible.value && props.container) {
    if (rafId) cancelAnimationFrame(rafId)
    rafId = requestAnimationFrame(updatePosition)
  }
}

onMounted(() => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.on('object:moving', onCanvasChange)
    canvas.on('object:scaling', onCanvasChange)
    canvas.on('viewport:changed', onCanvasChange)
  }
})

onUnmounted(() => {
  const [canvas] = useCanvas()
  if (canvas) {
    canvas.off('object:moving', onCanvasChange)
    canvas.off('object:scaling', onCanvasChange)
    canvas.off('viewport:changed', onCanvasChange)
  }
  if (rafId) cancelAnimationFrame(rafId)
})

// 暴露方法
defineExpose({
  showToolbar,
  hideToolbar,
  updatePosition,
  onContainerMouseEnter,
  onContainerMouseLeave
})
</script>

<style lang="scss" scoped>
.bc-toolbar {
  position: absolute;
  display: flex;
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  z-index: 999;
  user-select: none;
  transform: translate(-100%, -100%); /* 右上对齐且位于上方 */
  margin-top: -5px; /* 增加一点间距*/
  
  &-btn {
    padding: 8px 16px;
    font-size: 14px;
    color: #333;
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
