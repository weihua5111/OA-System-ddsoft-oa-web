<script setup lang="ts">
import { computed } from 'vue';
import { GLOBAL_HEADER_MENU_ID } from '@/constants/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouteStore } from '@/store/modules/route';
import { useRouterPush } from '@/hooks/common/router';
import { useMenu } from '../context';

defineOptions({
  name: 'HorizontalMenu'
});

const themeStore = useThemeStore();
const routeStore = useRouteStore();
const { routerPushByKeyWithMetaQuery } = useRouterPush();
const { selectedKey } = useMenu();

/**
 * 20260903-陈伟华-系统菜单通用设置统一下发：守卫类与全局 CSS 对应，
 * 仅在用户显式设置了对应项时才挂上，避免未设置时覆盖 Naive 默认观感。
 */
const containerClass = computed(() => ({
  'sys-menu-has-active-bg': themeStore.systemMenuFlags.hasActiveBg,
  'sys-menu-has-active-text': themeStore.systemMenuFlags.hasActiveText,
  'sys-menu-has-text': themeStore.systemMenuFlags.hasTextColor
}));
</script>

<template>
  <Teleport :to="`#${GLOBAL_HEADER_MENU_ID}`">
    <!--
      20260903-陈伟华-顶层 div 用于承载系统菜单 CSS 变量与守卫类：
      - :style 把通用设置转为 --sys-menu-* 注入；
      - :class 把守卫类挂上，全局 CSS 据此决定是否应用对应的 Naive 覆盖。
      不在此直接包背景样式（菜单背景由 global-header 上的容器 div 承载），
      避免水平菜单与顶栏其他元素共用背景。
    -->
    <div class="relative h-full flex-1-hidden" :class="containerClass" :style="themeStore.systemMenuVars">
      <NMenu
        mode="horizontal"
        :value="selectedKey"
        :options="routeStore.menus"
        :indent="18"
        responsive
        @update:value="routerPushByKeyWithMetaQuery"
      />
    </div>
  </Teleport>
</template>

<style scoped></style>
