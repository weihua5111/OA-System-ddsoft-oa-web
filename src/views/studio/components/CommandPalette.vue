<script setup lang="ts">
/**
 * 命令面板（Ctrl+K）。
 *
 * 依赖：core/commands.ts、core/shortcuts.ts、stores/{ui,prefs}
 * 被依赖：editor/index.vue
 * 约束：执行动作由父组件通过 @run 注入，本组件只负责检索 UI。
 *
 * 20260918-chenweihua
 */

import { computed, nextTick, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { COMMAND_GROUP_LABELS, searchCommands } from '../core/commands';
import type { CommandDef } from '../core/commands';
import { shortcutById } from '../core/shortcuts';
import { usePrefsStore, useUiStore } from '../stores';

const emit = defineEmits<{
  run: [commandId: string];
}>();

defineOptions({ name: 'StudioCommandPalette' });

const ui = useUiStore();
const prefs = usePrefsStore();
const { commandPaletteOpen } = storeToRefs(ui);
const { resolvedTheme } = storeToRefs(prefs);
const query = ref('');
const activeIndex = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);

const ranked = computed(() => searchCommands({ query: query.value, recentIds: prefs.recentCommands }));

watch(commandPaletteOpen, async open => {
  if (!open) return;
  query.value = '';
  activeIndex.value = 0;
  await nextTick();
  inputRef.value?.focus();
});

watch(ranked, () => {
  activeIndex.value = 0;
});

function close() {
  ui.setCommandPaletteOpen(false);
}

function chordOf(cmd: CommandDef): string {
  if (!cmd.shortcutId) return '';
  return shortcutById(cmd.shortcutId)?.chord ?? '';
}

function runAt(index: number) {
  const item = ranked.value[index];
  if (!item) return;
  prefs.pushRecentCommand(item.command.id);
  emit('run', item.command.id);
  close();
}

function onKeydown(event: KeyboardEvent) {
  if (event.code === 'Escape') {
    event.preventDefault();
    close();
    return;
  }
  if (event.code === 'ArrowDown') {
    event.preventDefault();
    activeIndex.value = Math.min(activeIndex.value + 1, Math.max(0, ranked.value.length - 1));
    return;
  }
  if (event.code === 'ArrowUp') {
    event.preventDefault();
    activeIndex.value = Math.max(activeIndex.value - 1, 0);
    return;
  }
  if (event.code === 'Enter') {
    event.preventDefault();
    runAt(activeIndex.value);
  }
}

function onOverlayClick(event: MouseEvent) {
  if (event.target === event.currentTarget) close();
}

function groupLabel(group: CommandDef['group']): string {
  return COMMAND_GROUP_LABELS[group];
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="commandPaletteOpen"
      class="studio-cmd-palette"
      :data-theme="resolvedTheme"
      role="dialog"
      aria-label="命令面板"
      @click="onOverlayClick"
    >
      <div class="studio-cmd-palette__panel" @click.stop @keydown="onKeydown">
        <input
          ref="inputRef"
          v-model="query"
          class="studio-cmd-palette__input"
          type="search"
          placeholder="输入命令…"
          autocomplete="off"
        />
        <ul class="studio-cmd-palette__list" role="listbox">
          <li
            v-for="(item, index) in ranked"
            :key="item.command.id"
            class="studio-cmd-palette__item"
            :class="{ 'is-active': index === activeIndex }"
            role="option"
            :aria-selected="index === activeIndex"
            @mouseenter="activeIndex = index"
            @click="runAt(index)"
          >
            <span class="studio-cmd-palette__group">{{ groupLabel(item.command.group) }}</span>
            <span class="studio-cmd-palette__title">{{ item.command.title }}</span>
            <kbd v-if="chordOf(item.command)" class="studio-cmd-palette__chord">{{ chordOf(item.command) }}</kbd>
          </li>
        </ul>
        <p v-if="ranked.length === 0" class="studio-cmd-palette__empty">无匹配命令</p>
      </div>
    </div>
  </Teleport>
</template>
