<script setup lang="ts">
/**
 * 多标签页查询窗口（Navicat 风格）
 * 支持：
 * - 新建/关闭/重命名标签
 * - 双击重命名
 * - 切换标签
 */
import { ref, computed, watch } from 'vue';
import { NButton, NInput, NDropdown, NIcon, NTooltip, useMessage } from 'naive-ui';

import { h } from 'vue';

export interface QueryTab {
  id: string;
  name: string;
  content: string;
  dirty?: boolean;
  connectionId?: string | null;
}

interface Props {
  tabs: QueryTab[];
  modelValue: string; // 当前激活的 tab id
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: ''
});

const emit = defineEmits<{
  (e: 'update:modelValue', id: string): void;
  (e: 'new-tab'): void;
  (e: 'close-tab', id: string): void;
  (e: 'rename-tab', payload: { id: string; name: string }): void;
  (e: 'update-tab', payload: { id: string; content: string }): void;
  (e: 'clone-tab', id: string): void;
}>();

const editingTabId = ref<string | null>(null);
const editingName = ref('');

function startEdit(tab: QueryTab) {
  editingTabId.value = tab.id;
  editingName.value = tab.name;
}

function finishEdit(tab: QueryTab) {
  if (editingName.value.trim() && editingName.value !== tab.name) {
    emit('rename-tab', { id: tab.id, name: editingName.value.trim() });
  }
  editingTabId.value = null;
}

function handleClose(e: MouseEvent, tab: QueryTab) {
  e.stopPropagation();
  emit('close-tab', tab.id);
}

const contextMenu = ref<{ x: number; y: number; tab: QueryTab } | null>(null);

function handleContextMenu(e: MouseEvent, tab: QueryTab) {
  e.preventDefault();
  contextMenu.value = { x: e.clientX, y: e.clientY, tab };
}

const contextMenuOptions = computed(() => {
  if (!contextMenu.value) return [];
  return [
    { label: '重命名', key: 'rename' },
    { label: '克隆标签', key: 'clone' },
    { type: 'divider', key: 'd1' },
    { label: '关闭', key: 'close' },
    { label: '关闭其他', key: 'close-others' }
  ];
});

function handleMenuSelect(key: string) {
  if (!contextMenu.value) return;
  const tab = contextMenu.value.tab;
  contextMenu.value = null;
  switch (key) {
    case 'rename':
      startEdit(tab);
      break;
    case 'clone':
      emit('clone-tab', tab.id);
      break;
    case 'close':
      emit('close-tab', tab.id);
      break;
    case 'close-others':
      props.tabs.forEach(t => {
        if (t.id !== tab.id) emit('close-tab', t.id);
      });
      break;
  }
}
</script>

<template>
  <div class="tab-bar">
    <div class="tab-list">
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="tab-item"
        :class="{ active: modelValue === tab.id }"
        role="button"
        tabindex="0"
        @click="emit('update:modelValue', tab.id)"
        @keydown.enter.prevent="$event.currentTarget?.click()"
        @keydown.space.prevent="$event.currentTarget?.click()"
        @dblclick="startEdit(tab)"
        @contextmenu="(e) => handleContextMenu(e, tab)"
      >
        <NIcon size="14" class="tab-icon" aria-hidden="true">
          <i class="i-material-symbols-code-blocks" />
        </NIcon>
        <NInput
          v-if="editingTabId === tab.id"
          v-model:value="editingName"
          size="tiny"
          autofocus
          :on-blur="() => finishEdit(tab)"
          @keydown.enter="finishEdit(tab)"
          @keydown.esc="editingTabId = null"
          @click.stop
        />
        <span v-else class="tab-name" :title="tab.name">
          {{ tab.name }}
          <span v-if="tab.dirty" class="dirty-mark">●</span>
        </span>
        <span
          v-if="editingTabId !== tab.id"
          class="tab-close"
          @click="(e) => handleClose(e, tab)"
        >
          <NIcon size="12" aria-hidden="true"><i class="i-material-symbols-close" /></NIcon>
        </span>
      </div>
    </div>
    <NTooltip>
      <template #trigger>
        <NButton text size="small" class="new-tab-btn" @click="emit('new-tab')">
          <NIcon size="14" aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
        </NButton>
      </template>
      新建查询
    </NTooltip>
    <NDropdown
      trigger="manual"
      :x="contextMenu?.x"
      :y="contextMenu?.y"
      :options="contextMenuOptions"
      :show="!!contextMenu"
      @clickoutside="contextMenu = null"
      @select="handleMenuSelect"
    />
  </div>
</template>

<style scoped>
.tab-bar {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--border-color);
  padding: 0 8px;
  height: 36px;
  gap: 4px;
  flex-shrink: 0;
}

.tab-list {
  display: flex;
  flex: 1;
  overflow-x: auto;
  scrollbar-width: none;
}

.tab-list::-webkit-scrollbar {
  display: none;
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px;
  height: 28px;
  background: transparent;
  border-radius: 6px 6px 0 0;
  cursor: pointer;
  user-select: none;
  font-size: 12px;
  color: var(--text-color-2);
  white-space: nowrap;
  border: 1px solid transparent;
  border-bottom: none;
  margin-top: 4px;
}

.tab-item:hover {
  background: var(--card-color);
  color: var(--text-color);
}

.tab-item.active {
  background: rgb(var(--container-bg-color));
  color: var(--primary-color);
  border-color: var(--border-color);
  border-bottom: 1px solid #ffffff;
  margin-bottom: -1px;
}

.tab-icon {
  flex-shrink: 0;
  opacity: 0.7;
}

.tab-name {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dirty-mark {
  color: #f0a020;
  margin-left: 2px;
}

.tab-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  flex-shrink: 0;
}

.tab-close:hover {
  background: rgba(255, 0, 0, 0.15);
  color: #d03050;
}

.new-tab-btn {
  flex-shrink: 0;
  margin-left: 4px;
}
</style>
