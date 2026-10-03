<script setup lang="ts">
/**
 * 文件右键上下文菜单组件
 */
import { computed, ref } from 'vue';
import type { FileItem } from '@/types/api/file';

export interface ContextMenuAction {
  key: string;
  label: string;
  icon?: any;
  disabled?: boolean;
  divided?: boolean;
}

export interface ContextMenuPosition {
  x: number;
  y: number;
}

defineProps<{
  visible?: boolean;
}>();

const emit = defineEmits<{
  action: [data: { key: string; file: FileItem | null }];
  close: [];
}>();

defineOptions({ name: 'FileContextMenu' });

const contextMenuActions: ContextMenuAction[] = [
  { key: 'open', label: '打开' },
  { key: 'divided-rename', label: '', divided: true },
  { key: 'rename', label: '重命名' },
  { key: 'copy', label: '复制' },
  { key: 'cut', label: '剪切' },
  { key: 'paste', label: '粘贴', disabled: true },
  { key: 'divided-file', label: '', divided: true },
  { key: 'delete', label: '删除' },
  { key: 'divided-share', label: '', divided: true },
  { key: 'share', label: '分享' },
  { key: 'favorite', label: '添加到收藏' },
  { key: 'commonUse', label: '添加到常用' },
  { key: 'divided-download', label: '', divided: true },
  { key: 'download', label: '下载' },
  { key: 'property', label: '属性' }
];

const recycleMenuActions: ContextMenuAction[] = [
  { key: 'restore', label: '还原' },
  { key: 'delete', label: '彻底删除' },
  { key: 'divided-refresh', label: '', divided: true },
  { key: 'refresh', label: '刷新' }
];

const blankMenuActions: ContextMenuAction[] = [
  { key: 'newFolder', label: '新建文件夹' },
  { key: 'newDoc', label: '新建文字处理' },
  { key: 'newExcel', label: '新建电子表格' },
  { key: 'newPpt', label: '新建演示文档' },
  { key: 'divided-paste', label: '', divided: true },
  { key: 'paste', label: '粘贴', disabled: true },
  { key: 'divided-refresh', label: '', divided: true },
  { key: 'refresh', label: '刷新' },
  { key: 'folderLog', label: '文件夹日志' }
];

const position = ref<ContextMenuPosition>({ x: 0, y: 0 });
const targetFile = ref<FileItem | null>(null);
const actions = ref<ContextMenuAction[]>(contextMenuActions);

const computedStyle = computed(() => {
  const style: Record<string, string | number> = {
    position: 'fixed',
    left: position.value.x,
    top: position.value.y,
    zIndex: 9999
  };

  if (typeof window !== 'undefined') {
    const menuWidth = 180;
    const menuHeight = 400;
    const rect = document.documentElement.getBoundingClientRect();

    if (position.value.x + menuWidth > rect.width) {
      style.left = position.value.x - menuWidth;
    }
    if (position.value.y + menuHeight > rect.height) {
      style.top = position.value.y - menuHeight;
    }
  }

  return style;
});

const visibleActions = computed(() => {
  return actions.value.filter(a => !a.divided);
});

const menuOptions = computed(() => {
  return visibleActions.value.map(action => ({
    key: action.key,
    label: action.label,
    disabled: action.disabled
  }));
});

function showFileMenu(e: MouseEvent, file: FileItem, hasPaste = false) {
  e.preventDefault();
  e.stopPropagation();

  position.value = { x: e.clientX, y: e.clientY };
  targetFile.value = file;
  actions.value = contextMenuActions.map(a => {
    if (a.key === 'paste') {
      return { ...a, disabled: !hasPaste };
    }
    if (a.key === 'favorite') {
      return { ...a, label: '添加到收藏' };
    }
    return a;
  });
}

function showBlankMenu(e: MouseEvent, hasPaste = false, hasCopy = false, hasMove = false) {
  e.preventDefault();
  e.stopPropagation();

  position.value = { x: e.clientX, y: e.clientY };
  targetFile.value = null;

  const pasteAction = blankMenuActions.find(a => a.key === 'paste');
  if (pasteAction) {
    pasteAction.disabled = !hasPaste && !hasCopy && !hasMove;
  }

  actions.value = blankMenuActions;
}

function showRecycleMenu(e: MouseEvent, file?: FileItem, hasSelection = false) {
  e.preventDefault();
  e.stopPropagation();

  position.value = { x: e.clientX, y: e.clientY };
  targetFile.value = file || null;
  actions.value = recycleMenuActions.map(a => {
    if (a.key === 'restore') {
      return { ...a, disabled: !hasSelection };
    }
    return a;
  });
}

function hide() {
  emit('close');
}

function handleAction(key: string) {
  emit('action', { key, file: targetFile.value });
  hide();
}

function handleMenuClick(key: string) {
  if (key) {
    handleAction(key);
  }
}

defineExpose({ showFileMenu, showBlankMenu, showRecycleMenu, hide });
</script>

<template>
  <div v-if="visible" class="file-context-menu" :style="computedStyle" @click.stop>
    <div class="context-menu-content">
      <div
        v-for="action in visibleActions"
        :key="action.key"
        class="menu-item"
        :class="[{ 'is-disabled': action.disabled }]"
        role="button"
        tabindex="0"
        @click="!action.disabled && handleAction(action.key)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
      >
        {{ action.label }}
      </div>
    </div>
  </div>
</template>
