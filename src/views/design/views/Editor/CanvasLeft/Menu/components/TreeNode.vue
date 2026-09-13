<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import type { Template } from '@/views/design/types/canvas';
import type { ContextMenu } from '@/views/design/components/Contextmenu/types';

const props = defineProps<{
  node: Template;
  index: number;
  depth: number;
  path: number[];
  templateIndex: number;
  activeTemplateId?: string;
  editingId: string | null;
  editingName: string;
  isLast?: boolean;
}>();

const emit = defineEmits<{
  (e: 'click', path: number[]): void;
  (e: 'dblclick', data: { node: Template; index: number; path: number[] }): void;
  (e: 'toggleExpand', id: string): void;
  (e: 'updateName', value: string): void;
  (e: 'finishRename', node: Template): void;
  (e: 'cancelRename'): void;
  (e: 'contextMenu', data: { action: string; path: number[]; node: Template }): void;
  (e: 'addChild', path: number[]): void;
  (e: 'move', data: { direction: string; path: number[] }): void;
}>();

// �ݹ������Ҫ��ʽ����
defineOptions({
  name: 'TreeNode'
});

const inputRef = ref<HTMLInputElement | null>(null);

// �Ƿ����ӽڵ�
const hasChildren = computed(() => props.node.children && props.node.children.length > 0);

// �ڵ����� - ֱ��ʹ��ҳ���name ���ԣ����ٸ���������̬����
const nodeName = computed(() => {
  return props.node.name || 'δ����ҳ��';
});

// �Ƿ񼤻ͨ�� ID �жϣ�֧����ҳ�棩
const isActive = computed(() => {
  // �����activeTemplateId������ʹ�� ID �ж�
  if (props.activeTemplateId) {
    return props.node.id === props.activeTemplateId;
  }
  // ����ֻ�ж϶���ҳ��
  if (props.depth === 0) {
    return props.templateIndex === props.index;
  }
  return false;
});

// ��ȡ�Ҽ��˵�
const getContextMenu = (): ContextMenu[] => {
  // ����������㣨depth: 0=һ��, 1=����, 2=������
  const canAddChild = props.depth < 2;

  const addMenuChildren = [
    {
      text: '�Ϸ�����ҳ��',
      handler: () => emit('contextMenu', { action: 'addBefore', path: props.path, node: props.node })
    },
    {
      text: '�·�����ҳ��',
      handler: () => emit('contextMenu', { action: 'addAfter', path: props.path, node: props.node })
    }
  ];

  // ֻ��ǰ�������������ҳ��
  if (canAddChild) {
    addMenuChildren.unshift({ text: '��ҳ��', handler: () => emit('addChild', props.path) });
  }

  return [
    {
      text: '����',
      children: addMenuChildren
    },
    {
      text: '�ƶ�',
      children: [
        { text: '�Ƶ�����', handler: () => emit('move', { direction: 'top', path: props.path }) },
        { text: '����', handler: () => emit('move', { direction: 'up', path: props.path }) },
        { text: '����', handler: () => emit('move', { direction: 'down', path: props.path }) },
        { text: '�Ƶ��ײ�', handler: () => emit('move', { direction: 'bottom', path: props.path }) }
      ]
    },
    {
      text: '��������',
      handler: () => emit('contextMenu', { action: 'duplicate', path: props.path, node: props.node })
    },
    {
      text: '������',
      handler: () => emit('dblclick', { node: props.node, index: props.index, path: props.path })
    },
    {
      text: '����URL',
      handler: () => emit('contextMenu', { action: 'copyUrl', path: props.path, node: props.node })
    },
    {
      text: 'Ԥ��',
      handler: () => emit('contextMenu', { action: 'preview', path: props.path, node: props.node })
    },
    {
      text: '��Ϊģ��',
      handler: () => emit('contextMenu', { action: 'saveAsTemplate', path: props.path, node: props.node })
    },
    { divider: true },
    {
      text: 'ɾ��ҳ��',
      handler: () => emit('contextMenu', { action: 'delete', path: props.path, node: props.node })
    }
  ];
};

// ���༭״̬�仯ʱ���Զ��������
watch(
  () => props.editingId,
  newId => {
    if (newId === props.node.id && inputRef.value) {
      setTimeout(() => {
        inputRef.value?.focus();
        inputRef.value?.select();
      }, 0);
    }
  }
);

// ��ק״̬
const dragOverPosition = ref<'before' | 'after' | 'inside' | null>(null);

// ��ק��ʼ
const handleDragStart = (e: DragEvent) => {
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({
        path: props.path,
        nodeId: props.node.id
      })
    );
  }
};

// ��ק����
const handleDragOver = (e: DragEvent) => {
  e.preventDefault();
  if (!e.currentTarget) return;

  const target = e.currentTarget as HTMLElement;
  const rect = target.getBoundingClientRect();
  const y = e.clientY - rect.top;
  const height = rect.height;

  // �������λ���жϲ���λ��
  // ��1/3�����뵽ǰ��
  // ��1/3����Ϊ�ӽڵ�
  // ��1/3�����뵽����
  if (y < height / 3) {
    dragOverPosition.value = 'before';
  } else if (y > (height * 2) / 3) {
    dragOverPosition.value = 'after';
  } else {
    dragOverPosition.value = 'inside';
  }
};

// ��ק�뿪
const handleDragLeave = () => {
  dragOverPosition.value = null;
};

// ��ק����
const handleDrop = (e: DragEvent) => {
  e.preventDefault();
  dragOverPosition.value = null;

  if (e.dataTransfer) {
    try {
      const data = JSON.parse(e.dataTransfer.getData('application/json'));
      if (data.nodeId !== props.node.id) {
        const target = e.currentTarget as HTMLElement;
        const rect = target.getBoundingClientRect();
        const y = e.clientY - rect.top;
        const height = rect.height;

        let position: 'before' | 'after' | 'inside';
        if (y < height / 3) {
          position = 'before';
        } else if (y > (height * 2) / 3) {
          position = 'after';
        } else {
          position = 'inside';
        }

        emit('move', {
          direction: 'drop',
          path: props.path,
          sourcePath: data.path,
          position
        } as any);
      }
    } catch (err) {
      console.error('��ק���ݷ���ʧ��', err);
    }
  }
};
</script>

<template>
  <div class="tree-node" :class="{ 'has-tree-line': depth > 0 }">
    <!-- ���ṹ���ߣ��ӽڵ�ǰ��ʾ�� -->
    <div v-if="depth > 0" class="tree-line-vertical"></div>
    <!-- ���ṹ���ߣ��ӽڵ�ǰ��ʾ�� -->
    <div v-if="depth > 0" class="tree-line-horizontal"></div>

    <!-- ��ǰ�ڵ� -->
    <div
      v-design-contextmenu="getContextMenu"
      class="page-tree-item"
      :class="{
        active: isActive,
        'drag-over-before': dragOverPosition === 'before',
        'drag-over-after': dragOverPosition === 'after',
        'drag-over-inside': dragOverPosition === 'inside'
      }"
      :style="{ paddingLeft: `${depth * 8 + 4}px` }"
      draggable="true"
      role="button"
      tabindex="0"
      @click="$emit('click', path)"
      @dblclick="$emit('dblclick', { node, index, path })"
      @dragstart="handleDragStart"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <!-- ��ק���� -->
      <div class="drag-handle">
        <svg class="drag-icon" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="9" cy="6" r="1.5" />
          <circle cx="15" cy="6" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="9" cy="18" r="1.5" />
          <circle cx="15" cy="18" r="1.5" />
        </svg>
      </div>

      <!-- չ��/����ť -->
      <div
        v-if="hasChildren"
        class="expand-btn"
        role="button"
        tabindex="0"
        @click.stop="$emit('toggleExpand', node.id)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        <IconRight class="expand-icon" :class="{ expanded: node.expanded }" />
      </div>
      <div v-else class="expand-placeholder"></div>

      <!-- ҳ������ -->
      <div v-if="editingId !== node.id" class="page-name">
        {{ nodeName }}
      </div>
      <input
        v-else
        ref="inputRef"
        class="rename-input"
        :value="editingName"
        @input="$emit('updateName', ($event.target as HTMLInputElement).value)"
        @blur="$emit('finishRename', node)"
        @keyup.enter="$emit('finishRename', node)"
        @keyup.escape="$emit('cancelRename')"
        @click.stop
      />

      <div v-if="isActive" class="page-indicator">
        <span class="dot"></span>
      </div>
    </div>

    <!-- �ӽڵ����� -->
    <div v-if="hasChildren && node.expanded" class="children-container">
      <TreeNode
        v-for="(child, childIndex) in node.children"
        :key="child.id"
        :node="child"
        :index="childIndex"
        :depth="depth + 1"
        :path="[...path, childIndex]"
        :template-index="templateIndex"
        :active-template-id="activeTemplateId"
        :editing-id="editingId"
        :editing-name="editingName"
        :is-last="childIndex === node.children!.length - 1"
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

<style lang="scss" scoped>
.tree-node {
  position: relative;

  // ���ṹ���ߣ��Ӹ��ڵ�����������
  &.has-tree-line {
    .tree-line-vertical {
      position: absolute;
      left: 6px;
      top: 0;
      bottom: 0;
      width: 1px;
      background-color: #d9d9d9;
    }

    // ���һ���ӽڵ������ֻ��һ��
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

  // ��קλ��ָʾ��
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
  transition:
    visibility 0.2s,
    opacity 0.2s;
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
