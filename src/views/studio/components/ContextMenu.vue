<script setup lang="ts">
/**
 * 画布右键菜单：分组 / 灰显 / 和弦 / 对齐子菜单 / 键盘漫游；Teleport 到 body（文档 18）。
 *
 * 依赖：useContextMenu、useMenuRoaming、prefs 主题
 * 被依赖：editor/index.vue
 * 20260918-chenweihua
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMenuRoaming } from '../composables/useFloatingMenu';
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
const activeIndex = ref(0);
const submenuActiveIndex = ref(0);
const submenuFlipLeft = ref(false);
/** 子菜单超出视口底部时的垂直位移（≤0，向上收敛） */
const submenuShiftY = ref(0);
const panelStyle = ref<Record<string, string>>({
  left: '0px',
  top: '0px',
  visibility: 'hidden'
});

const menuCount = computed(() => items.value.length);
const activeDescendant = computed(() => {
  if (!open.value) return undefined;
  if (submenuOpenId.value) {
    return `${MENU_ID}-sub-${submenuActiveIndex.value}`;
  }
  return `${MENU_ID}-${activeIndex.value}`;
});

const { onPanelKeydown: onTopRoam } = useMenuRoaming({
  open,
  count: menuCount,
  activeIndex,
  isDisabled: index => items.value[index]?.disabled === true,
  onSelect: index => {
    const item = items.value[index];
    if (item) onPick(item);
  },
  panelRef,
  itemIdPrefix: MENU_ID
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
  updateSubmenuFlip();
}

function updateSubmenuFlip() {
  const panel = panelRef.value;
  if (!panel) {
    submenuFlipLeft.value = false;
    return;
  }
  const rect = panel.getBoundingClientRect();
  submenuFlipLeft.value = rect.right + 168 > window.innerWidth - 8;
}

/** 子菜单底部超出视口时整体上移，避免被裁掉（靠近顶部时不强推回底部） */
function updateSubmenuShift() {
  const panel = panelRef.value;
  const sub = panel?.querySelector('.studio-context-menu__sub');
  if (!(sub instanceof HTMLElement)) {
    submenuShiftY.value = 0;
    return;
  }
  const pad = 8;
  const rect = sub.getBoundingClientRect();
  // rect 含上一次的 translateY，先扣除得到未变换的基准位置，避免修正量叠加
  const baseTop = rect.top - submenuShiftY.value;
  const baseBottom = rect.bottom - submenuShiftY.value;
  const overflow = baseBottom + pad - window.innerHeight;
  if (overflow <= 0) {
    submenuShiftY.value = 0;
    return;
  }
  // 上移量以刚好收进视口为准；空间不足时优先保证顶部可见
  submenuShiftY.value = Math.max(-overflow, pad - baseTop);
}

function updateSubmenuPlacement() {
  updateSubmenuFlip();
  updateSubmenuShift();
}

/** 等面板 placePanel 与子菜单渲染都落定后再测量，避免读到摆位前的旧坐标 */
function scheduleSubmenuPlacement() {
  nextTick(() => {
    requestAnimationFrame(updateSubmenuPlacement);
  }).catch(() => undefined);
}

function onDocPointerDown(event: PointerEvent) {
  if (!open.value) return;
  const t = event.target;
  if (!(t instanceof Node)) return;
  if (panelRef.value?.contains(t)) return;
  // 外点只关菜单，不把这次按下交给画布（验收 F）
  event.preventDefault();
  event.stopPropagation();
  close();
  submenuOpenId.value = null;
  submenuShiftY.value = 0;
}

function firstEnabledChild(children: ContextMenuItem[]): number {
  for (let i = 0; i < children.length; i += 1) {
    if (!children[i].disabled) return i;
  }
  return 0;
}

function moveSubmenu(delta: 1 | -1, children: ContextMenuItem[]) {
  let i = submenuActiveIndex.value + delta;
  while (i >= 0 && i < children.length) {
    if (!children[i].disabled) {
      submenuActiveIndex.value = i;
      return;
    }
    i += delta;
  }
}

function onPanelKey(event: KeyboardEvent) {
  if (!open.value) return;
  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    if (submenuOpenId.value) {
      submenuOpenId.value = null;
      submenuShiftY.value = 0;
      return;
    }
    close();
    return;
  }

  const top = items.value[activeIndex.value];
  const children = top?.children;

  if (submenuOpenId.value && children?.length) {
    if (event.code === 'ArrowLeft') {
      event.preventDefault();
      submenuOpenId.value = null;
      return;
    }
    if (event.code === 'ArrowDown') {
      event.preventDefault();
      moveSubmenu(1, children);
      return;
    }
    if (event.code === 'ArrowUp') {
      event.preventDefault();
      moveSubmenu(-1, children);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      const child = children[submenuActiveIndex.value];
      if (child && !child.disabled) onPick(child);
      return;
    }
    return;
  }

  if (event.code === 'ArrowRight' && top?.children?.length && !top.disabled) {
    event.preventDefault();
    submenuOpenId.value = top.id;
    submenuActiveIndex.value = firstEnabledChild(top.children);
    scheduleSubmenuPlacement();
    return;
  }

  onTopRoam(event);
}

function onPick(item: ContextMenuItem) {
  if (item.disabled) return;
  if (item.children?.length) {
    submenuOpenId.value = submenuOpenId.value === item.id ? null : item.id;
    if (submenuOpenId.value) {
      submenuActiveIndex.value = firstEnabledChild(item.children);
    }
    scheduleSubmenuPlacement();
    return;
  }
  const keep = item.id === 'paste' || item.id === 'paste-here';
  close({ keepEmptyAnchor: keep });
  submenuOpenId.value = null;
  emit('run', item.id);
}

function onRowEnter(item: ContextMenuItem, index: number) {
  activeIndex.value = index;
  if (item.children?.length && !item.disabled) {
    submenuOpenId.value = item.id;
    submenuActiveIndex.value = firstEnabledChild(item.children);
    scheduleSubmenuPlacement();
  } else if (!item.children?.length) {
    submenuOpenId.value = null;
  }
}

watch(open, value => {
  if (!value) {
    submenuOpenId.value = null;
    submenuShiftY.value = 0;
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
});

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onDocPointerDown, true);
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      :id="MENU_ID"
      ref="panelRef"
      class="studio-context-menu"
      :class="{ 'has-submenu': submenuOpenId }"
      :data-theme="resolvedTheme"
      :style="panelStyle"
      role="menu"
      tabindex="0"
      aria-label="画布菜单"
      :aria-activedescendant="activeDescendant"
      @keydown="onPanelKey"
    >
      <div v-for="(item, index) in items" :key="item.id" class="studio-context-menu__block">
        <div v-if="item.dividerBefore" class="studio-context-menu__sep" role="separator" />
        <div class="studio-context-menu__row">
          <button
            :id="`${MENU_ID}-${index}`"
            type="button"
            class="studio-context-menu__item"
            :class="{ 'is-active': activeIndex === index && !submenuOpenId }"
            role="menuitem"
            :disabled="item.disabled"
            :aria-disabled="item.disabled || undefined"
            :aria-haspopup="item.children?.length ? 'menu' : undefined"
            :aria-expanded="item.children?.length ? submenuOpenId === item.id : undefined"
            @click.stop="onPick(item)"
            @mouseenter="onRowEnter(item, index)"
          >
            <span v-if="item.icon" class="studio-context-menu__icon" :class="item.icon" />
            <span class="studio-context-menu__label">{{ item.label }}</span>
            <span v-if="item.children?.length" class="studio-context-menu__chevron i-lucide-chevron-right" />
            <span v-else-if="item.chord" class="studio-context-menu__chord">{{ item.chord }}</span>
          </button>
          <div
            v-if="item.children?.length && submenuOpenId === item.id"
            class="studio-context-menu__sub"
            :class="{ 'is-flip-left': submenuFlipLeft }"
            :style="{ transform: submenuShiftY ? `translateY(${submenuShiftY}px)` : undefined }"
            role="menu"
          >
            <button
              v-for="(child, childIndex) in item.children"
              :id="`${MENU_ID}-sub-${childIndex}`"
              :key="child.id"
              type="button"
              class="studio-context-menu__item"
              :class="{ 'is-active': submenuActiveIndex === childIndex }"
              role="menuitem"
              :disabled="child.disabled"
              :aria-disabled="child.disabled || undefined"
              @click.stop="onPick(child)"
              @mouseenter="submenuActiveIndex = childIndex"
            >
              <span v-if="child.icon" class="studio-context-menu__icon" :class="child.icon" />
              <span class="studio-context-menu__label">{{ child.label }}</span>
              <span v-if="child.chord" class="studio-context-menu__chord">{{ child.chord }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
