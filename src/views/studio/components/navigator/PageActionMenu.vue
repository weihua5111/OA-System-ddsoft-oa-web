<script setup lang="ts">
/**
 * 结构导航 · 页面行右键菜单：复制 / 重命名 / 隐藏·显示 / 锁定·解锁 / 访问口令。
 *
 * 依赖：useMenuRoaming、stores/prefs、composables/usePageActions(仅类型)
 * 被依赖：navigator/PageNavigator
 * 约束：
 *   1. 本组件只画菜单、回抛命令，业务动作全部交给宿主（usePageActions 在 PageNavigator 里）；
 *   2. 不复用画布 ContextMenu 的模块单例状态 —— 页行菜单的上下文是 pageId，
 *      两者共用一份 open/screenX/screenY 会互相抢占（画布菜单会把页菜单的项换掉）。
 *      但复用同一套 .studio-context-menu* 类，保证两个菜单视觉、键盘行为完全一致；
 *   3. 定位用指针屏幕坐标（fixed）+ 视口收敛，靠右/靠下边缘不裁切。
 * 20261216-chenweihua
 */

import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { useMenuRoaming } from '../../composables/useFloatingMenu';
import type { ContextMenuItem } from '../../composables/useContextMenu';
import type { PageActionId, PageListItem } from '../../composables/usePageActions';
import { usePrefsStore } from '../../stores';

const emit = defineEmits<{
  command: [id: PageActionId, pageId: string];
}>();

defineOptions({ name: 'StudioPageActionMenu' });

const MENU_ID = 'studio-page-menu';
const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);

const open = ref(false);
const target = ref<PageListItem | null>(null);
const panelRef = ref<HTMLElement | null>(null);
const activeIndex = ref(0);
const panelStyle = ref<Record<string, string>>({ left: '0px', top: '0px', visibility: 'hidden' });

/**
 * 菜单项按目标页当前态生成：隐藏/锁定/口令三项都是「一个键位随态换文案」，
 * 分成两项会让用户先数位置再找状态，合一项反而一眼看懂现在是什么态。
 */
const items = computed<ContextMenuItem[]>(() => {
  const page = target.value;
  if (!page) return [];
  const list: ContextMenuItem[] = [
    { id: 'duplicate', label: '复制页面', icon: 'i-lucide-copy' },
    { id: 'rename', label: '重命名', icon: 'i-lucide-pencil' },
    {
      id: 'toggle-hidden',
      label: page.hidden ? '显示页面' : '隐藏页面',
      icon: page.hidden ? 'i-lucide-eye' : 'i-lucide-eye-off',
      dividerBefore: true
    },
    {
      id: 'toggle-locked',
      label: page.locked ? '解锁页面' : '锁定页面',
      icon: page.locked ? 'i-lucide-lock-open' : 'i-lucide-lock'
    },
    {
      id: 'set-password',
      label: page.hasPassword ? '修改访问密码' : '设置访问密码',
      icon: 'i-lucide-key-round',
      dividerBefore: true
    }
  ];
  if (page.hasPassword) {
    list.push({ id: 'clear-password', label: '清除访问密码', icon: 'i-lucide-key' });
  }
  return list;
});

const menuCount = computed(() => items.value.length);
const activeDescendant = computed(() => (open.value ? `${MENU_ID}-${activeIndex.value}` : undefined));

const { onPanelKeydown } = useMenuRoaming({
  open,
  count: menuCount,
  activeIndex,
  onSelect: index => {
    const item = items.value[index];
    if (item) pick(item.id as PageActionId);
  },
  panelRef,
  itemIdPrefix: MENU_ID
});

/** 视口收敛：菜单高约 6 项，靠底部时向上翻，与画布菜单同一套算法 */
function placePanel(x: number, y: number) {
  const panel = panelRef.value;
  if (!panel) return;
  const pad = 8;
  let left = x;
  let top = y;
  if (left + panel.offsetWidth + pad > window.innerWidth) {
    left = Math.max(pad, window.innerWidth - panel.offsetWidth - pad);
  }
  if (top + panel.offsetHeight + pad > window.innerHeight) {
    top = Math.max(pad, window.innerHeight - panel.offsetHeight - pad);
  }
  panelStyle.value = { left: `${left}px`, top: `${top}px`, visibility: 'visible' };
}

function pick(id: PageActionId) {
  const page = target.value;
  close();
  if (page) emit('command', id, page.id);
}

function close() {
  open.value = false;
}

function onDocPointerDown(event: PointerEvent) {
  if (!open.value) return;
  const t = event.target;
  if (!(t instanceof Node)) return;
  if (panelRef.value?.contains(t)) return;
  event.preventDefault();
  event.stopPropagation();
  close();
}

function onPanelKey(event: KeyboardEvent) {
  if (!open.value) return;
  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    close();
    return;
  }
  onPanelKeydown(event);
}

/** 宿主在 li 的 contextmenu 上调用：先记目标页再开，watch 里统一摆位抢焦点 */
function openAt(event: MouseEvent, page: PageListItem) {
  target.value = page;
  panelStyle.value = { ...panelStyle.value, left: `${event.clientX}px`, top: `${event.clientY}px` };
  open.value = true;
  event.preventDefault();
  event.stopPropagation();
}

watch(open, value => {
  if (!value) {
    panelStyle.value = { ...panelStyle.value, visibility: 'hidden' };
    return;
  }
  nextTick(() => {
    placePanel(Number.parseFloat(panelStyle.value.left) || 0, Number.parseFloat(panelStyle.value.top) || 0);
    panelRef.value?.focus();
  }).catch(() => undefined);
});

defineExpose({ openAt, close, open });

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
      :data-theme="resolvedTheme"
      :style="panelStyle"
      role="menu"
      tabindex="0"
      aria-label="页面菜单"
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
            :class="{ 'is-active': activeIndex === index }"
            role="menuitem"
            @click.stop="pick(item.id as PageActionId)"
            @mouseenter="activeIndex = index"
          >
            <span v-if="item.icon" class="studio-context-menu__icon" :class="item.icon" />
            <span class="studio-context-menu__label">{{ item.label }}</span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
