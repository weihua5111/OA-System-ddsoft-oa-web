<script setup lang="ts">
/**
 * 工作台 Ctrl+K 命令面板：搜索快捷任务、已登记能力与传统页面。
 */
import { computed, nextTick, ref, watch } from 'vue';
import type { CommandItem } from './commandItems';
import { filterWorkflowCommandItems } from './commandItems';

const props = defineProps<{
  open: boolean;
  items: CommandItem[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'execute', item: CommandItem): void;
}>();

defineOptions({ name: 'WorkspacePalette' });

const paletteQuery = ref('');
const paletteIndex = ref(0);
const paletteInput = ref<HTMLInputElement | null>(null);
const filteredCommands = computed<CommandItem[]>(() => filterWorkflowCommandItems(props.items, paletteQuery.value));

function onClose(): void {
  emit('close');
}

function movePalette(delta: number): void {
  const length = filteredCommands.value.length;
  if (!length) return;
  paletteIndex.value = (paletteIndex.value + delta + length) % length;
}

function onSelect(item: CommandItem): void {
  emit('execute', item);
}

function onPaletteKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    movePalette(1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    movePalette(-1);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const selected = filteredCommands.value[paletteIndex.value];
    if (selected) emit('execute', selected);
  } else if (event.key === 'Escape') {
    event.preventDefault();
    onClose();
  }
}

watch(paletteQuery, () => {
  paletteIndex.value = 0;
});

watch(
  () => props.open,
  open => {
    if (open) {
      paletteQuery.value = '';
      paletteIndex.value = 0;
      nextTick(() => paletteInput.value?.focus());
    }
  }
);
</script>

<template>
  <div
    v-if="open"
    class="wfaw-palette-mask"
    role="dialog"
    aria-modal="true"
    aria-label="命令面板"
    @click.self="onClose"
  >
    <div class="wfaw-palette">
      <input
        ref="paletteInput"
        v-model="paletteQuery"
        class="wfaw-palette-input"
        type="text"
        placeholder="搜索能力、快捷任务、传统页面…"
        aria-label="搜索命令"
        @keydown="onPaletteKeydown"
      />
      <ul class="wfaw-palette-list" role="listbox" aria-label="命令列表">
        <li
          v-for="(item, index) in filteredCommands"
          :key="item.id"
          role="option"
          :aria-selected="index === paletteIndex"
        >
          <button
            type="button"
            class="wfaw-palette-item"
            :class="{ active: index === paletteIndex }"
            @click="onSelect(item)"
            @mouseenter="paletteIndex = index"
          >
            <span class="wfaw-palette-group">{{ item.group }}</span>
            <span class="wfaw-palette-label">{{ item.label }}</span>
            <span class="wfaw-palette-hint">{{ item.hint }}</span>
          </button>
        </li>
        <li v-if="!filteredCommands.length" class="wfaw-palette-empty">无匹配命令</li>
      </ul>
      <div class="wfaw-palette-foot">↑↓ 选择 · Enter 执行 · Esc 关闭</div>
    </div>
  </div>
</template>
