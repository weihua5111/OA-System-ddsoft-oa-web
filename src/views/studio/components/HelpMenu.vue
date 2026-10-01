<script setup lang="ts">
/**
 * 底栏帮助入口：问号展开菜单；占位项显式「即将上线」；快捷键进总览。
 *
 * 依赖：stores/ui|prefs、useFloatingMenu
 * 被依赖：editor/index.vue
 * 约束：菜单 Teleport 到 body —— .studio-app overflow:hidden 会裁切就地 absolute。
 * 20260918-chenweihua
 */

import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useFloatingMenu, useMenuRoaming } from '../composables/useFloatingMenu';
import { usePrefsStore, useUiStore } from '../stores';

defineOptions({ name: 'StudioHelpMenu' });

const MENU_ID = 'studio-help-menu';

interface HelpItem {
  id: string;
  label: string;
  icon: string;
  /** shortcuts = 打开总览；其余一期占位 */
  action?: 'shortcuts';
  available: boolean;
}

const ITEMS: HelpItem[] = [
  { id: 'quickstart', label: '快速入门', icon: 'i-lucide-circle-play', available: false },
  { id: 'help', label: '帮助中心', icon: 'i-lucide-circle-question-mark', available: false },
  { id: 'feedback', label: '需求反馈', icon: 'i-lucide-mail', available: false },
  { id: 'support', label: '在线客服', icon: 'i-lucide-message-circle', available: false },
  { id: 'shortcuts', label: '快捷键', icon: 'i-lucide-keyboard', action: 'shortcuts', available: true }
];

const ui = useUiStore();
const prefs = usePrefsStore();
const { helpMenuOpen } = storeToRefs(ui);
const { resolvedTheme } = storeToRefs(prefs);
const btnRef = ref<HTMLButtonElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);
const activeIndex = ref(0);
const hint = ref('');

const menuCount = computed(() => ITEMS.length);
const activeDescendant = computed(() => (helpMenuOpen.value ? `${MENU_ID}-${activeIndex.value}` : undefined));

const { panelStyle, close } = useFloatingMenu({
  open: helpMenuOpen,
  anchorRef: btnRef,
  panelRef,
  align: 'end',
  focusOnOpen: true,
  onClose: () => {
    hint.value = '';
  }
});

const { onPanelKeydown } = useMenuRoaming({
  open: helpMenuOpen,
  count: menuCount,
  activeIndex,
  onSelect: index => onPick(ITEMS[index]),
  panelRef,
  itemIdPrefix: MENU_ID
});

function toggle() {
  ui.setHelpMenuOpen(!helpMenuOpen.value);
}

function onPick(item: HelpItem | undefined) {
  if (!item) return;
  if (!item.available) {
    hint.value = `「${item.label}」即将上线`;
    return;
  }
  close();
  if (item.action === 'shortcuts') {
    ui.setShortcutSheetOpen(true);
  }
}
</script>

<template>
  <div class="studio-help-menu">
    <button
      ref="btnRef"
      type="button"
      class="studio-statusbar__help"
      :title="helpMenuOpen ? '关闭' : '帮助'"
      :aria-label="helpMenuOpen ? '关闭帮助菜单' : '打开帮助菜单'"
      :aria-expanded="helpMenuOpen"
      aria-haspopup="menu"
      :aria-controls="MENU_ID"
      @click.stop="toggle"
    >
      <span :class="helpMenuOpen ? 'i-lucide-x' : 'i-lucide-circle-question-mark'" />
    </button>

    <Teleport to="body">
      <div
        v-if="helpMenuOpen"
        :id="MENU_ID"
        ref="panelRef"
        class="studio-help-menu__panel"
        :data-theme="resolvedTheme"
        :style="panelStyle"
        role="menu"
        tabindex="0"
        aria-label="帮助"
        :aria-activedescendant="activeDescendant"
        @keydown="onPanelKeydown"
      >
        <button
          v-for="(item, index) in ITEMS"
          :id="`${MENU_ID}-${index}`"
          :key="item.id"
          type="button"
          class="studio-help-menu__item"
          role="menuitem"
          tabindex="-1"
          :class="{ 'is-active': index === activeIndex, 'is-pending': !item.available }"
          :aria-disabled="!item.available"
          @mouseenter="activeIndex = index"
          @click="onPick(item)"
        >
          <span :class="item.icon" class="studio-help-menu__icon" aria-hidden="true" />
          <span class="studio-help-menu__label">{{ item.label }}</span>
          <span v-if="!item.available" class="studio-help-menu__badge">即将上线</span>
        </button>
        <p v-if="hint" class="studio-help-menu__hint" role="status">{{ hint }}</p>
      </div>
    </Teleport>
  </div>
</template>
