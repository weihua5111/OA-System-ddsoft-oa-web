<script setup lang="ts">
/**
 * 画布左下悬浮工具栏：缩放、适配、整理、撤销重做、复制粘贴、高亮、快捷键。20261223-chenweihua
 */
import { NIcon, NTooltip } from 'naive-ui';
import {
  AddOutline,
  ArrowRedoOutline,
  ArrowUndoOutline,
  ClipboardOutline,
  CopyOutline,
  ExpandOutline,
  FlashOutline,
  LocateOutline,
  RemoveOutline,
  TrashOutline
} from '@vicons/ionicons5';

defineProps<{
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  hasSelection: boolean;
  hasClipboard: boolean;
  highlightOn: boolean;
}>();

const emit = defineEmits<{
  zoomIn: [];
  zoomOut: [];
  fit: [];
  layout: [];
  undo: [];
  redo: [];
  copy: [];
  paste: [];
  remove: [];
  toggleHighlight: [];
  shortcuts: [];
}>();

function zoomPercent(zoom: number): string {
  return `${Math.round((zoom || 1) * 100)}%`;
}
</script>

<template>
  <div class="wf-toolbar">
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" title="缩小" @click="emit('zoomOut')">
        <NIcon :size="16"><RemoveOutline /></NIcon>
      </button>
    </template>缩小画布</NTooltip>
    <span class="wf-tool-zoom" title="当前缩放">{{ zoomPercent(zoom) }}</span>
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" title="放大" @click="emit('zoomIn')">
        <NIcon :size="16"><AddOutline /></NIcon>
      </button>
    </template>放大画布</NTooltip>
    <span class="wf-tool-sep" />
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" title="适应画布 (Ctrl+1)" @click="emit('fit')">
        <NIcon :size="16"><ExpandOutline /></NIcon>
      </button>
    </template>适应画布 Ctrl+1</NTooltip>
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" title="自动整理布局" @click="emit('layout')">
        <NIcon :size="16"><LocateOutline /></NIcon>
      </button>
    </template>自动整理布局</NTooltip>
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" :class="{ 'is-on': highlightOn }" title="高亮上下游链路" @click="emit('toggleHighlight')">
        <NIcon :size="16"><FlashOutline /></NIcon>
      </button>
    </template>高亮上下游链路</NTooltip>
    <span class="wf-tool-sep" />
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" :disabled="!canUndo" title="撤销 (Ctrl+Z)" @click="emit('undo')">
        <NIcon :size="16"><ArrowUndoOutline /></NIcon>
      </button>
    </template>撤销 Ctrl+Z</NTooltip>
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" :disabled="!canRedo" title="重做 (Ctrl+Y)" @click="emit('redo')">
        <NIcon :size="16"><ArrowRedoOutline /></NIcon>
      </button>
    </template>重做 Ctrl+Y</NTooltip>
    <span class="wf-tool-sep" />
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" :disabled="!hasSelection" title="复制 (Ctrl+C)" @click="emit('copy')">
        <NIcon :size="16"><CopyOutline /></NIcon>
      </button>
    </template>复制节点 Ctrl+C</NTooltip>
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool" :disabled="!hasClipboard" title="粘贴 (Ctrl+V)" @click="emit('paste')">
        <NIcon :size="16"><ClipboardOutline /></NIcon>
      </button>
    </template>粘贴节点 Ctrl+V</NTooltip>
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool danger" :disabled="!hasSelection" title="删除 (Delete)" @click="emit('remove')">
        <NIcon :size="16"><TrashOutline /></NIcon>
      </button>
    </template>删除选中 Delete</NTooltip>
    <span class="wf-tool-sep" />
    <NTooltip trigger="hover"><template #trigger>
      <button type="button" class="wf-tool wf-tool-text" title="快捷键" @click="emit('shortcuts')">?</button>
    </template>快捷键说明</NTooltip>
  </div>
</template>

<style scoped>
.wf-toolbar {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 5px 7px;
  border-radius: 13px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color) / 94%);
  backdrop-filter: blur(10px);
  box-shadow: 0 6px 20px rgb(var(--base-text-color) / 12%);
}
.wf-tool {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: rgb(var(--base-text-color) / 68%);
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.wf-tool:hover:not(:disabled) { background: rgb(var(--primary-color) / 11%); color: rgb(var(--primary-color)); }
.wf-tool:disabled { opacity: 0.32; cursor: not-allowed; }
.wf-tool.is-on { color: rgb(var(--primary-color)); background: rgb(var(--primary-color) / 12%); }
.wf-tool.danger:hover:not(:disabled) { background: rgb(var(--error-color) / 11%); color: rgb(var(--error-color)); }
.wf-tool-zoom {
  min-width: 42px;
  text-align: center;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color) / 70%);
}
.wf-tool-text { font-size: 14px; font-weight: 600; }
.wf-tool-sep { width: 1px; height: 17px; margin: 0 2px; background: rgb(var(--base-text-color) / 12%); }
</style>