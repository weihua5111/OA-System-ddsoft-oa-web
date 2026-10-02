<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 缩放控件壳：可输入 + 预设菜单（文档 16 附录 C SB-03）。
 * variant=statusbar 挂底栏；variant=topbar 挂顶栏。真源均为 viewport store。
 *
 * 依赖：useZoomControl
 * 被依赖：StatusZoom、Toolbar
 */

import { computed } from 'vue';
import { useZoomControl } from '../composables/useZoomControl';

const props = withDefaults(
  defineProps<{
    variant?: 'statusbar' | 'topbar';
  }>(),
  { variant: 'statusbar' }
);

defineOptions({ name: 'StudioZoomControl' });

// variant 挂载后不变；菜单 id 须在 useZoomControl 初始化时固定
// eslint-disable-next-line vue/no-setup-props-reactivity-loss -- mount-fixed variant
const menuId = props.variant === 'topbar' ? 'studio-zoom-menu-top' : 'studio-zoom-menu';

const {
  zoomPercent,
  draft,
  menuOpen,
  btnRef,
  panelRef,
  activeIndex,
  activeDescendant,
  panelStyle,
  resolvedTheme,
  menuItems,
  itemDisabled,
  onFocus,
  onBlur,
  onKeydown,
  onWheel,
  onDblClick,
  resetView,
  toggleMenu,
  runItem,
  onPanelKeydown,
  isSepBefore
} = useZoomControl({ menuId, align: 'end' });

const rootClass = computed(() =>
  props.variant === 'topbar' ? 'studio-zoom-control studio-zoom-control--topbar' : 'studio-zoom-control'
);
const chevronClass = computed(() => (props.variant === 'topbar' ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'));
</script>

<template>
  <div :class="rootClass">
    <label
      class="studio-zoom-control__field"
      :class="{ 'studio-statusbar__slot': variant === 'statusbar' }"
      title="输入百分比；↑↓ / 滚轮增减；双击 100%"
    >
      <span v-if="variant === 'statusbar'" class="i-lucide-zoom-in" aria-hidden="true" />
      <input
        v-model="draft"
        class="studio-zoom-control__input"
        type="text"
        inputmode="numeric"
        aria-label="缩放百分比"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeydown"
        @wheel.prevent="onWheel"
        @dblclick.stop="onDblClick"
      />
      <span class="studio-zoom-control__suffix">%</span>
    </label>
    <button
      ref="btnRef"
      type="button"
      class="studio-zoom-control__menu-btn"
      title="缩放选项"
      aria-label="缩放选项"
      :aria-expanded="menuOpen"
      aria-haspopup="menu"
      :aria-controls="menuId"
      @click.stop="toggleMenu"
    >
      <span :class="[chevronClass, { 'is-open': menuOpen }]" />
    </button>

    <!--
      恢复视图：只挂底栏。底栏空间宽裕，且是「找不回画布」时离手最近的位置；
      顶栏同壳偏紧凑，再塞一个按钮会让输入框与菜单箭头挤成一团。
    -->
    <button
      v-if="variant === 'statusbar'"
      type="button"
      class="studio-zoom-control__reset-btn"
      title="恢复视图（100% · 居中）"
      aria-label="恢复视图"
      @click.stop="resetView"
    >
      <span class="i-lucide-maximize" aria-hidden="true" />
    </button>

    <Teleport to="body">
      <div
        v-if="menuOpen"
        :id="menuId"
        ref="panelRef"
        class="studio-status-pop studio-status-pop--zoom"
        :data-theme="resolvedTheme"
        :style="panelStyle"
        role="menu"
        tabindex="0"
        aria-label="缩放选项"
        :aria-activedescendant="activeDescendant"
        @keydown="onPanelKeydown"
      >
        <div v-for="(item, index) in menuItems" :key="item.id" class="studio-status-pop__block">
          <div v-if="isSepBefore(item.id)" class="studio-status-pop__sep" role="separator" />
          <button
            :id="`${menuId}-${index}`"
            type="button"
            class="studio-status-pop__item"
            role="menuitem"
            tabindex="-1"
            :class="{ 'is-active': index === activeIndex }"
            :disabled="itemDisabled(item)"
            @mouseenter="activeIndex = index"
            @click="runItem(item)"
          >
            <span class="studio-status-pop__label">{{ item.label }}</span>
            <span v-if="item.percent === zoomPercent" class="studio-status-pop__check i-lucide-check" />
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
