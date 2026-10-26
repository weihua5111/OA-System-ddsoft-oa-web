<script setup lang="ts">
/**
 * 文件右键上下文菜单组件
 */
import { computed, ref } from 'vue';
import type { FileItem } from '@/types/api/file';
import { $t } from '@/locales';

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

const contextMenuActions = computed<ContextMenuAction[]>(() => [
  { key: 'open', label: $t('fileLibrary.contextMenu.open') },
  { key: 'divided-rename', label: '', divided: true },
  { key: 'rename', label: $t('fileLibrary.contextMenu.rename') },
  { key: 'copy', label: $t('fileLibrary.contextMenu.copy') },
  { key: 'cut', label: $t('fileLibrary.contextMenu.cut') },
  { key: 'paste', label: $t('fileLibrary.contextMenu.paste'), disabled: true },
  { key: 'divided-file', label: '', divided: true },
  { key: 'delete', label: $t('common.delete') },
  { key: 'divided-share', label: '', divided: true },
  { key: 'share', label: $t('fileLibrary.contextMenu.share') },
  { key: 'favorite', label: $t('fileLibrary.contextMenu.addFavorite') },
  { key: 'commonUse', label: $t('fileLibrary.contextMenu.addCommonUse') },
  { key: 'divided-download', label: '', divided: true },
  { key: 'download', label: $t('common.download') },
  { key: 'property', label: $t('fileLibrary.contextMenu.property') }
]);

const recycleMenuActions = computed<ContextMenuAction[]>(() => [
  { key: 'restore', label: $t('fileLibrary.contextMenu.restore') },
  { key: 'delete', label: $t('fileLibrary.contextMenu.permanentDelete') },
  { key: 'divided-refresh', label: '', divided: true },
  { key: 'refresh', label: $t('common.refresh') }
]);

const blankMenuActions = computed<ContextMenuAction[]>(() => [
  { key: 'newFolder', label: $t('fileLibrary.contextMenu.newFolder') },
  { key: 'newDoc', label: $t('fileLibrary.contextMenu.newWordDoc') },
  { key: 'newExcel', label: $t('fileLibrary.contextMenu.newExcelSheet') },
  { key: 'newPpt', label: $t('fileLibrary.contextMenu.newPptPresentation') },
  { key: 'divided-paste', label: '', divided: true },
  { key: 'paste', label: $t('fileLibrary.contextMenu.paste'), disabled: true },
  { key: 'divided-refresh', label: '', divided: true },
  { key: 'refresh', label: $t('common.refresh') },
  { key: 'folderLog', label: $t('fileLibrary.contextMenu.folderLog') }
]);

const position = ref<ContextMenuPosition>({ x: 0, y: 0 });
const targetFile = ref<FileItem | null>(null);
const actions = ref<ContextMenuAction[]>([]);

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
  actions.value = contextMenuActions.value.map(a => {
    if (a.key === 'paste') {
      return { ...a, disabled: !hasPaste };
    }
    if (a.key === 'favorite') {
      return { ...a, label: $t('fileLibrary.contextMenu.addFavorite') };
    }
    return a;
  });
}

function showBlankMenu(e: MouseEvent, hasPaste = false, hasCopy = false, hasMove = false) {
  e.preventDefault();
  e.stopPropagation();

  position.value = { x: e.clientX, y: e.clientY };
  targetFile.value = null;

  const pasteDisabled = !hasPaste && !hasCopy && !hasMove;
  actions.value = blankMenuActions.value.map(a => (a.key === 'paste' ? { ...a, disabled: pasteDisabled } : a));
}

function showRecycleMenu(e: MouseEvent, file?: FileItem, hasSelection = false) {
  e.preventDefault();
  e.stopPropagation();

  position.value = { x: e.clientX, y: e.clientY };
  targetFile.value = file || null;
  actions.value = recycleMenuActions.value.map(a => {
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
