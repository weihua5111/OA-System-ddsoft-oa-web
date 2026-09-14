<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器顶栏/侧栏共用的 el-menu 壳
 * 意图：两处菜单属性一致，避免双分支复制漏改
 */
import type { LayoutNavMenuConfig } from '@/views/design/types/businessContainer';
import LayoutNavMenuTree, { type LayoutNavNode } from './LayoutNavMenuTree.vue';

defineProps<{
  navMenu: LayoutNavMenuConfig;
  menuTree: LayoutNavNode[];
  activeIndex: string;
  menuRenderKey: number;
  /** aside / header，拼进 key 避免布局切换时残留实例 */
  keyPrefix: string;
  menuClass: (string | Record<string, boolean>)[] | string;
  menuStyle: Record<string, string>;
  popupClass: string;
}>();

const emit = defineEmits<{
  (e: 'select', index: string): void;
}>();
</script>

<template>
  <ElMenu
    :key="`${keyPrefix}-${menuRenderKey}`"
    :class="menuClass"
    :style="menuStyle"
    :mode="navMenu.mode"
    :collapse="navMenu.collapse"
    :background-color="navMenu.backgroundColor"
    :text-color="navMenu.textColor"
    :active-text-color="navMenu.activeTextColor"
    :default-active="activeIndex"
    :unique-opened="navMenu.uniqueOpened"
    :menu-trigger="navMenu.menuTrigger"
    :collapse-transition="navMenu.collapseTransition"
    :router="navMenu.router"
    @select="emit('select', $event)"
  >
    <LayoutNavMenuTree :items="menuTree" :popper-class="popupClass" />
  </ElMenu>
</template>
