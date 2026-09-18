<script setup lang="ts">
/**
 * 快捷键总览面板（? 打开）。焦点陷阱 + aria-modal。
 *
 * 依赖：core/shortcuts.ts、stores/ui.ts、useFocusTrap
 * 被依赖：editor/index.vue
 * 20260918-chenweihua
 */

import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { SHORTCUTS, SHORTCUT_GROUP_LABELS } from '../core/shortcuts';
import type { ShortcutGroup } from '../core/shortcuts';
import { useFocusTrap } from '../composables/useFocusTrap';
import { usePrefsStore, useUiStore } from '../stores';

defineOptions({ name: 'StudioShortcutCheatSheet' });

const ui = useUiStore();
const prefs = usePrefsStore();
const { shortcutSheetOpen } = storeToRefs(ui);
const { resolvedTheme } = storeToRefs(prefs);
const query = ref('');
const panelRef = ref<HTMLElement | null>(null);

useFocusTrap(panelRef, shortcutSheetOpen);

watch(shortcutSheetOpen, open => {
  if (open) query.value = '';
});

const groups = computed(() => {
  const q = query.value.trim().toLowerCase();
  const byGroup = new Map<ShortcutGroup, typeof SHORTCUTS>();
  for (const def of SHORTCUTS) {
    const hit = !q || def.label.toLowerCase().includes(q) || def.chord.toLowerCase().includes(q);
    if (hit) {
      const list = byGroup.get(def.group);
      if (list) list.push(def);
      else byGroup.set(def.group, [def]);
    }
  }
  return [...byGroup.entries()].map(([group, items]) => ({
    group,
    title: SHORTCUT_GROUP_LABELS[group],
    items
  }));
});

function close() {
  ui.setShortcutSheetOpen(false);
}

function onOverlayClick(event: MouseEvent) {
  if (event.target === event.currentTarget) close();
}

function onOverlayKeydown(event: KeyboardEvent) {
  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    close();
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="shortcutSheetOpen"
      class="studio-cheat-sheet"
      :data-theme="resolvedTheme"
      role="presentation"
      @click="onOverlayClick"
      @keydown="onOverlayKeydown"
    >
      <div
        ref="panelRef"
        class="studio-cheat-sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-label="快捷键总览"
        @click.stop
      >
        <header class="studio-cheat-sheet__head">
          <h2 id="studio-cheat-title">快捷键</h2>
          <input
            v-model="query"
            class="studio-cheat-sheet__search"
            type="search"
            placeholder="搜索…"
            aria-labelledby="studio-cheat-title"
            autofocus
          />
          <button type="button" class="studio-text-btn" aria-label="关闭" @click="close">
            <span class="i-lucide-x" />
          </button>
        </header>
        <div class="studio-cheat-sheet__body">
          <section v-for="section in groups" :key="section.group" class="studio-cheat-sheet__section">
            <h3>{{ section.title }}</h3>
            <ul>
              <li v-for="item in section.items" :key="item.id">
                <span class="studio-cheat-sheet__label">{{ item.label }}</span>
                <kbd class="studio-cheat-sheet__chord">{{ item.chord }}</kbd>
              </li>
            </ul>
          </section>
          <p v-if="groups.length === 0" class="studio-cheat-sheet__empty">无匹配项</p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
