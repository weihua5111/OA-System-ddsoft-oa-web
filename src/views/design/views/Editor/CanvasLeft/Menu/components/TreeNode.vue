<template>
  <div class="tree-node" :class="{ 'has-tree-line': depth > 0 }">
    <!-- 树结构竖线（子节点前显示） -->
    <div v-if="depth > 0" class="tree-line-vertical"></div>
    <!-- 树结构横线（子节点前显示） -->
    <div v-if="depth > 0" class="tree-line-horizontal"></div>
    
    <!-- 当前节点 -->
    <div
      class="page-tree-item"
      :class="{ 
        'active': isActive,
        'drag-over-before': dragOverPosition === 'before',
        'drag-over-after': dragOverPosition === 'after',
        'drag-over-inside': dragOverPosition === 'inside'
      }"
      :style="{ paddingLeft: `${depth * 8 + 4}px` }"
      @click="$emit('click', path)"
      @dblclick="$emit('dblclick', { node, index, path })"
      v-contextmenu="getContextMenu"
      draggable="true"
      @dragstart="handleDragStart"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
     role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
      <!-- 拖拽把手 -->
      <div class="drag-handle">
        <svg class="drag-icon" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="9" cy="6" r="1.5"/>
          <circle cx="15" cy="6" r="1.5"/>
          <circle cx="9" cy="12" r="1.5"/>
          <circle cx="15" cy="12" r="1.5"/>
          <circle cx="9" cy="18" r="1.5"/>
          <circle cx="15" cy="18" r="1.5"/>
        </svg>
      </div>
      
      <!-- 展开/收起按钮 -->
      <div 
        v-if="hasChildren"
        class="expand-btn"
        @click.stop="$emit('toggleExpand', node.id)"
       role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <IconRight class="expand-icon" :class="{ 'expanded': node.expanded }" />
      </div>
      <div v-else class="expand-placeholder"></div>
      
      <!-- 页面名称 -->
      <div class="page-name" v-if="editingId !== node.id">
        {{ nodeName }}
      </div>
      <input
        v-else
        class="rename-input"
        :value="editingName"
        @input="$emit('updateName', ($event.target as HTMLInputElement).value)"
        @blur="$emit('finishRename', node)"
        @keyup.enter="$emit('finishRename', node)"
        @keyup.escape="$emit('cancelRename')"
        @click.stop
        ref="inputRef"
      />
      
      <div class="page-indicator" v-if="isActive">
        <span class="dot"></span>
      </div>
    </div>
    
    <!-- 子节点容器 -->
    <div v-if="hasChildren && node.expanded" class="children-container">
      <TreeNode
        v-for="(child, childIndex) in node.children"
        :key="child.id"
        :node="child"
        :index="childIndex"
        :depth="depth + 1"
        :path="[...path, childIndex]"
        :templateIndex="templateIndex"
        :activeTemplateId="activeTemplateId"
        :editingId="editingId"
        :editingName="editingName"
        :isLast="childIndex === node.children!.length - 1"
        @click="$emit('click', $event)"
        @dblclick="$emit('dblclick', $event)"
        @toggleExpand="$emit('toggleExpand', $event)"
        @updateName="$emit('updateName', $event)"
        @finishRename="$emit('finishRename', $event)"
        @cancelRename="$emit('cancelRename')"
        @contextMenu="$emit('contextMenu', $event)"
        @addChild="$emit('addChild', $event)"
        @move="$emit('move', $event)"
      />
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, onMounted, watch } from 'vue'
import { Template } from '@/views/design/types/canvas'
import { ContextMenu } from '@/views/design/components/Contextmenu/types'

// 递归组件需要显式声明
defineOptions({
  name: 'TreeNode'
})

const props = defineProps<{
  node: Template
  index: number
  depth: number
  path: number[]
  templateIndex: number
  activeTemplateId?: string
  editingId: string | null
  editingName: string
  isLast?: boolean
}>()

const emit = defineEmits<{
  (e: 'click', path: number[]): void
  (e: 'dblclick', data: { node: Template, index: number, path: number[] }): void
  (e: 'toggleExpand', id: string): void
  (e: 'updateName', value: string): void
  (e: 'finishRename', node: Template): void
  (e: 'cancelRename'): void
  (e: 'contextMenu', data: { action: string, path: number[], node: Template }): void
  (e: 'addChild', path: number[]): void
  (e: 'move', data: { direction: string, path: number[] }): void
}>()

const inputRef = ref<HTMLInputElement | null>(null)

// 是否有子节点
const hasChildren = computed(() => props.node.children && props.node.children.length > 0)

// 节点名称 - 直接使用页面的name 属性，不再根据索引动态生成
const nodeName = computed(() => {
  return props.node.name || '未命名页面'
})

// 是否激活（通过 ID 判断，支持子页面）
const isActive = computed(() => {
  // 如果有activeTemplateId，优先使用 ID 判断
  if (props.activeTemplateId) {
    return props.node.id === props.activeTemplateId
  }
  // 否则只判断顶层页面
  if (props.depth === 0) {
    return props.templateIndex === props.index
  }
  return false
})

// 获取右键菜单
const getContextMenu = (): ContextMenu[] => {
  // 限制最多三层（depth: 0=一级, 1=二级, 2=三级）
  const canAddChild = props.depth < 2
  
  const addMenuChildren = [
    { text: '上方添加页面', handler: () => emit('contextMenu', { action: 'addBefore', path: props.path, node: props.node }) },
    { text: '下方添加页面', handler: () => emit('contextMenu', { action: 'addAfter', path: props.path, node: props.node }) },
  ]
  
  // 只有前两层才能添加子页面
  if (canAddChild) {
    addMenuChildren.unshift({ text: '子页面', handler: () => emit('addChild', props.path) })
  }
  
  return [
    {
      text: '添加',
      children: addMenuChildren,
    },
    {
      text: '移动',
      children: [
        { text: '移到顶部', handler: () => emit('move', { direction: 'top', path: props.path }) },
        { text: '上移', handler: () => emit('move', { direction: 'up', path: props.path }) },
        { text: '下移', handler: () => emit('move', { direction: 'down', path: props.path }) },
        { text: '移到底部', handler: () => emit('move', { direction: 'bottom', path: props.path }) },
      ],
    },
    {
      text: '创建副本',
      handler: () => emit('contextMenu', { action: 'duplicate', path: props.path, node: props.node }),
    },
    {
      text: '重命名',
      handler: () => emit('dblclick', { node: props.node, index: props.index, path: props.path }),
    },
    {
      text: '复制URL',
      handler: () => emit('contextMenu', { action: 'copyUrl', path: props.path, node: props.node }),
    },
    {
      text: '预览',
      handler: () => emit('contextMenu', { action: 'preview', path: props.path, node: props.node }),
    },
    {
      text: '存为模板',
      handler: () => emit('contextMenu', { action: 'saveAsTemplate', path: props.path, node: props.node }),
    },
    { divider: true },
    {
      text: '删除页面',
      handler: () => emit('contextMenu', { action: 'delete', path: props.path, node: props.node }),
    },
  ]
}

// 当编辑状态变化时，自动做输入框
watch(() => props.editingId, (newId) => {
  if (newId === props.node.id && inputRef.value) {
    setTimeout(() => {
      inputRef.value?.focus()
      inputRef.value?.select()
    }, 0)
  }
})

// 拖拽状态
const dragOverPosition = ref<'before' | 'after' | 'inside' | null>(null)

// 拖拽开始
const handleDragStart = (e: DragEvent) => {
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('application/json', JSON.stringify({
      path: props.path,
      nodeId: props.node.id
    }))
  }
}

// 拖拽经过
const handleDragOver = (e: DragEvent) => {
  e.preventDefault()
  if (!e.currentTarget) return
  
  const target = e.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  const y = e.clientY - rect.top
  const height = rect.height
  
  // 根据鼠标位置判断插入位置
  // 上1/3：插入到前面
  // 中1/3：成为子节点
  // 下1/3：插入到后面
  if (y < height / 3) {
    dragOverPosition.value = 'before'
  } else if (y > height * 2 / 3) {
    dragOverPosition.value = 'after'
  } else {
    dragOverPosition.value = 'inside'
  }
}

// 拖拽离开
const handleDragLeave = () => {
  dragOverPosition.value = null
}

// 拖拽放置
const handleDrop = (e: DragEvent) => {
  e.preventDefault()
  dragOverPosition.value = null
  
  if (e.dataTransfer) {
    try {
      const data = JSON.parse(e.dataTransfer.getData('application/json'))
      if (data.nodeId !== props.node.id) {
        const target = e.currentTarget as HTMLElement
        const rect = target.getBoundingClientRect()
        const y = e.clientY - rect.top
        const height = rect.height
        
        let position: 'before' | 'after' | 'inside'
        if (y < height / 3) {
          position = 'before'
        } else if (y > height * 2 / 3) {
          position = 'after'
        } else {
          position = 'inside'
        }
        
        emit('move', { 
          direction: 'drop', 
          path: props.path,
          sourcePath: data.path,
          position
        } as any)
      }
    } catch (err) {
      console.error('拖拽数据分析失败', err)
    }
  }
}
</script>

<style lang="scss" scoped>
.tree-node {
  position: relative;
  
  // 树结构竖线（从父节点延伸下来）
  &.has-tree-line {
    .tree-line-vertical {
      position: absolute;
      left: 6px;
      top: 0;
      bottom: 0;
      width: 1px;
      background-color: #d9d9d9;
    }
    
    // 最后一个子节点的竖线只到一端
    &:last-child .tree-line-vertical {
      bottom: calc(100% - 14px);
    }
    
    .tree-line-horizontal {
      position: absolute;
      left: 6px;
      top: 14px;
      width: 8px;
      height: 1px;
      background-color: #d9d9d9;
    }
  }
}

.page-tree-item {
  display: flex;
  align-items: center;
  padding: 0 4px;
  cursor: pointer;
  transition: background-color 0.2s;
  height: 32px;
  line-height: 32px;
  position: relative;
  
  &:hover {
    background-color: #f5f5f5;
    
    .drag-handle {
      visibility: visible;
      opacity: 1;
    }
  }
  
  &.active {
    background-color: #e8f4ff;
    color: $themeColor;
  }
  
  // 拖拽位置指示器
  &.drag-over-before::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: -1px;
    height: 2px;
    background-color: $themeColor;
    z-index: 10;
  }
  
  &.drag-over-after::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: -1px;
    height: 2px;
    background-color: $themeColor;
    z-index: 10;
  }
  
  &.drag-over-inside {
    background-color: rgba($themeColor, 0.1);
    border: 1px dashed $themeColor;
  }
}

.drag-handle {
  width: 16px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  color: #bbb;
  margin-right: 4px;
  visibility: hidden;
  opacity: 0;
  transition: visibility 0.2s, opacity 0.2s;
  flex-shrink: 0;
  
  &:hover {
    color: #666;
  }
  
  .drag-icon {
    width: 12px;
    height: 12px;
  }
}

.expand-btn {
  width: 16px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  margin-right: 4px;
  margin-top: -5px;
  flex-shrink: 0;
  
  .expand-icon {
    width: 10px;
    height: 10px;
    transition: transform 0.2s;
    color: #666;
    
    &.expanded {
      transform: rotate(90deg);
    }
  }
}

.expand-placeholder {
  width: 16px;
  height: 32px;
  margin-right: 4px;
  flex-shrink: 0;
}

.page-name {
  flex: 1;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  height: 32px;
  line-height: 32px;
}

.rename-input {
  flex: 1;
  border: 1px solid $themeColor;
  border-radius: 4px;
  padding: 2px 6px;
  font-size: 13px;
  outline: none;
  height: 20px;
}

.page-indicator {
  margin-left: 4px;
  
  .dot {
    display: inline-block;
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: $themeColor;
  }
}

.children-container {
  position: relative;
  margin-left: 8px;
}
</style>
