<script setup lang="ts">
/**
 * 文件域命令面板（20261228-chenweihua）：Ctrl+K 搜索已登记快捷任务与传统视图入口。
 */
import { computed, nextTick, ref, watch } from 'vue';
import type { CommandItem } from './commandItems';

const props = defineProps<{ show: boolean; items: CommandItem[] }>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'select', item: CommandItem): void }>();

defineOptions({ name: 'FilemanagerCommandPalette' });

const keyword = ref('');
const activeIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  if (!text) return props.items;
  return props.items.filter(item => `${item.label} ${item.hint} ${item.kind}`.toLowerCase().includes(text));
});

watch(
  () => props.show,
  show => {
    if (show) {
      keyword.value = '';
      activeIndex.value = 0;
      nextTick(() => inputRef.value?.focus());
    }
  }
);

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    activeIndex.value = Math.min(activeIndex.value + 1, Math.max(filtered.value.length - 1, 0));
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    activeIndex.value = Math.max(activeIndex.value - 1, 0);
  } else if (event.key === 'Enter') {
    const item = filtered.value[activeIndex.value];
    if (item) emit('select', item);
  }
}
</script>

<template>
  <div v-if="show" class="fmp-mask" @click.self="emit('close')">
    <div class="fmp-panel" role="dialog" aria-label="文件管理命令面板" data-testid="filemanager-command-palette">
      <input
        ref="inputRef"
        v-model="keyword"
        type="text"
        class="fmp-input"
        placeholder="搜索快捷任务或传统视图..."
        data-testid="filemanager-command-input"
        @keydown="onKeydown"
      />
      <ul class="fmp-list">
        <li v-if="!filtered.length" class="fmp-empty">无匹配命令</li>
        <li v-for="(item, idx) in filtered" :key="item.id">
          <button
            type="button"
            class="fmp-item"
            :class="{ 'is-active': idx === activeIndex }"
            @mouseenter="activeIndex = idx"
            @click="emit('select', item)"
          >
            <span class="fmp-label">{{ item.label }}</span>
            <span class="fmp-hint">{{ item.hint }}</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.fmp-mask {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 12vh;
  background: rgb(0 0 0 / 28%);
}
.fmp-panel {
  width: min(560px, 92vw);
  border: 1px solid var(--line-color);
  border-radius: 10px;
  background: var(--mix-base);
  box-shadow: 0 12px 32px rgb(0 0 0 / 12%);
  overflow: hidden;
}
.fmp-input {
  width: 100%;
  height: 42px;
  padding: 0 14px;
  border: 0;
  border-bottom: 1px solid var(--line-color);
  background: transparent;
  color: var(--text-1);
  font-size: 13px;
  outline: none;
}
.fmp-list {
  max-height: 340px;
  margin: 0;
  padding: 6px;
  overflow-y: auto;
  list-style: none;
}
.fmp-item {
  width: 100%;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-1);
  text-align: left;
  cursor: pointer;
}
.fmp-item.is-active {
  background: var(--fill-2);
}
.fmp-label {
  font-size: 13px;
  font-weight: 500;
}
.fmp-hint {
  color: var(--text-2);
  font-size: 11.5px;
  white-space: nowrap;
}
.fmp-empty {
  padding: 16px;
  color: var(--text-2);
  font-size: 12px;
  text-align: center;
}
</style>
