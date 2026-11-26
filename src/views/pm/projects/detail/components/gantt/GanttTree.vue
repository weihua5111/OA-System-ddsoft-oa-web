<script setup lang="ts">
// 20261127-chenweihua：甘特左侧 WBS 树表（280px，sticky 左列，与右侧 SVG 行高对齐）
import { ChevronDown, ChevronForward, FlagOutline } from '@vicons/ionicons5';
import { ROW_H } from './model';
import type { GanttRow } from './model';

defineProps<{
  rows: GanttRow[];
  collapsed: ReadonlySet<string>;
}>();

const emit = defineEmits<{
  (e: 'toggle', key: string): void;
  (e: 'select', row: GanttRow): void;
}>();

function onCaret(ev: MouseEvent, row: GanttRow) {
  ev.stopPropagation();
  emit('toggle', row.key);
}
</script>

<template>
  <div class="gt-tree">
    <div
      v-for="row in rows"
      :key="row.key"
      class="gt-tree-row"
      :class="{ 'is-summary': row.isSummary }"
      :style="{ height: `${ROW_H}px` }"
      @click="emit('select', row)"
    >
      <span class="gt-indent" :style="{ width: `${row.depth * 16}px` }" />
      <button v-if="row.hasChildren" type="button" class="gt-caret" @click="onCaret($event, row)">
        <NIcon :size="14" :component="collapsed.has(row.key) ? ChevronForward : ChevronDown" />
      </button>
      <span v-else class="gt-caret-placeholder" />
      <span v-if="row.critical" class="gt-critical-dot" title="关键路径任务" />
      <NIcon v-if="row.kind === 'milestone'" :size="13" class="gt-ms-icon" :component="FlagOutline" />
      <span class="gt-title" :title="row.title">{{ row.title }}</span>
      <span v-if="row.assigneeName" class="gt-assignee">{{ row.assigneeName }}</span>
    </div>
  </div>
</template>

<style scoped>
.gt-tree {
  position: sticky;
  left: 0;
  z-index: 4;
  flex: none;
  width: 280px;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
}
.gt-tree-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  border-bottom: 1px solid rgb(var(--base-text-color) / 0.06);
  cursor: pointer;
  transition: background 0.15s;
}
.gt-tree-row:hover {
  background: var(--hover-bg-color);
}
.gt-tree-row.is-summary .gt-title {
  font-weight: 600;
}
.gt-indent {
  flex: none;
}
.gt-caret {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: rgb(var(--base-text-color) / 0.55);
  cursor: pointer;
  transition: background 0.15s;
}
.gt-caret:hover {
  background: rgb(var(--base-text-color) / 0.08);
}
.gt-caret-placeholder {
  flex: none;
  width: 18px;
}
.gt-critical-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgb(var(--error-color));
}
.gt-ms-icon {
  flex: none;
  color: rgb(var(--warning-color));
}
.gt-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: rgb(var(--base-text-color));
}
.gt-assignee {
  flex: none;
  max-width: 64px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
