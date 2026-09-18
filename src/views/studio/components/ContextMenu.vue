<script setup lang="ts">
/**
 * 画布右键菜单：分组 / 灰显 / 和弦 / 对齐子菜单；Teleport 到 body（文档 18）。
 *
 * 依赖：useContextMenu、prefs 主题
 * 被依赖：editor/index.vue
 * 20260918-chenweihua
 */

import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useContextMenu } from '../composables/useContextMenu';
import type { ContextMenuItem } from '../composables/useContextMenu';
import { usePrefsStore } from '../stores';

const emit = defineEmits<{
  run: [commandId: string];
}>();

defineOptions({ name: 'StudioContextMenu' });

const MENU_ID = 'studio-context-menu';
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
const { open, screenX, screenY, items, close } = useContextMenu();
const panelRef = ref<HTMLElement | null>(null);
const submenuOpenId = ref<string | null>(null);
const panelStyle = ref<Record<string, string>>({
  left: '0px',
  top: '0px',
  visibility: 'hidden'
});

function placePanel() {
  const panel = panelRef.value;
  if (!panel) return;
  const pad = 8;
  const w = panel.offsetWidth;
  const h = panel.offsetHeight;
  let x = screenX.value;
  let y = screenY.value;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (x + w + pad > vw) x = Math.max(pad, vw - w - pad);
  if (y + h + pad > vh) y = Math.max(pad, vh - h - pad);
  panelStyle.value = {
    left: `${x}px`,
    top: `${y}px`,
    visibility: 'visible'
  };
}

function onDocPointerDown(event: PointerEvent) {
  if (!open.value) return;
  const t = event.target;
  if (!(t instanceof Node)) return;
  if (panelRef.value?.contains(t)) return;
  close();
  submenuOpenId.value = null;
}

function onKeyDown(event: KeyboardEvent) {
  if (!open.value) return;
  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    close();
    submenuOpenId.value = null;
  }
}

function onPick(item: ContextMenuItem) {
  if (item.disabled) return;
  if (item.children?.length) {
    submenuOpenId.value = submenuOpenId.value === item.id ? null : item.id;
    return;
  }
  const keep = item.id === 'paste' || item.id === 'paste-here';
  close({ keepEmptyAnchor: keep });
  submenuOpenId.value = null;
  emit('run', item.id);
}

function onRowEnter(item: ContextMenuItem) {
  if (item.children?.length && !item.disabled) {
    submenuOpenId.value = item.id;
  }
}

watch(open, value => {
  if (!value) {
    submenuOpenId.value = null;
    panelStyle.value = { ...panelStyle.value, visibility: 'hidden' };
    return;
  }
  nextTick(() => {
    placePanel();
    panelRef.value?.focus();
  }).catch(() => undefined);
});

watch([screenX, screenY, items], () => {
  if (open.value) {
    nextTick(placePanel).catch(() => undefined);
  }
});

onMounted(() => {
  window.addEventListener('pointerdown', onDocPointerDown, true);
  window.addEventListener('keydown', onKeyDown, true);
});

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onDocPointerDown, true);
  window.removeEventListener('keydown', onKeyDown, true);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      :id="MENU_ID"
      ref="panelRef"
      class="studio-context-menu"
      :data-theme="resolvedTheme"
      :style="panelStyle"
      role="menu"
      tabindex="0"
      aria-label="画布菜单"
    >
      <div v-for="item in items" :key="item.id" class="studio-context-menu__block">
        <div v-if="item.dividerBefore" class="studio-context-menu__sep" role="separator" />
        <div class="studio-context-menu__row">
          <button
            type="button"
            class="studio-context-menu__item"
            role="menuitem"
            :disabled="item.disabled"
            :aria-disabled="item.disabled || undefined"
            :aria-haspopup="item.children?.length ? 'menu' : undefined"
            :aria-expanded="item.children?.length ? submenuOpenId === item.id : undefined"
            @click.stop="onPick(item)"
            @mouseenter="onRowEnter(item)"
          >
            <span v-if="item.icon" class="studio-context-menu__icon" :class="item.icon" />
            <span class="studio-context-menu__label">{{ item.label }}</span>
            <span v-if="item.children?.length" class="studio-context-menu__chevron i-lucide-chevron-right" />
            <span v-else-if="item.chord" class="studio-context-menu__chord">{{ item.chord }}</span>
          </button>
          <div v-if="item.children?.length && submenuOpenId === item.id" class="studio-context-menu__sub" role="menu">
            <button
              v-for="child in item.children"
              :key="child.id"
              type="button"
              class="studio-context-menu__item"
              role="menuitem"
              :disabled="child.disabled"
              :aria-disabled="child.disabled || undefined"
              @click.stop="onPick(child)"
            >
              <span class="studio-context-menu__label">{{ child.label }}</span>
              <span v-if="child.chord" class="studio-context-menu__chord">{{ child.chord }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
