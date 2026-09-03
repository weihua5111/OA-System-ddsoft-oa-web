<script setup lang="ts">
import { computed } from 'vue';
import type { RouteKey } from '@elegant-router/types';
import { GLOBAL_HEADER_MENU_ID, GLOBAL_SIDER_MENU_ID } from '@/constants/app';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouterPush } from '@/hooks/common/router';
import FirstLevelMenu from '../components/first-level-menu.vue';
import { useMenu, useMixMenuContext } from '../context';

defineOptions({
  name: 'TopHybridSidebarFirst'
});

const appStore = useAppStore();
const themeStore = useThemeStore();
const { routerPushByKeyWithMetaQuery } = useRouterPush();
const {
  firstLevelMenus,
  secondLevelMenus,
  activeFirstLevelMenuKey,
  handleSelectFirstLevelMenu,
  activeDeepestLevelMenuKey
} = useMixMenuContext('TopHybridSidebarFirst');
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

/**
 * Handle first level menu select
 * @param key RouteKey
 */
function handleSelectMenu(key: RouteKey) {
  handleSelectFirstLevelMenu(key);

  // if there are second level menus, select the deepest one by default
  activeDeepestLevelMenuKey();
}
</script>

<template>
  <Teleport :to="`#${GLOBAL_HEADER_MENU_ID}`">
    <!--
      20260903-陈伟华-顶层 div 用于承载系统菜单 CSS 变量与守卫类，
      顶栏侧边优先布局下二级菜单放在顶栏，通用设置需要在这里生效。
      背景样式由 global-header 上的容器 div 承载。
    -->
    <div class="relative h-full flex-1-hidden" :class="containerClass" :style="themeStore.systemMenuVars">
      <NMenu
        mode="horizontal"
        :value="selectedKey"
        :options="secondLevelMenus"
        :indent="18"
        responsive
        @update:value="routerPushByKeyWithMetaQuery"
      />
    </div>
  </Teleport>
  <Teleport :to="`#${GLOBAL_SIDER_MENU_ID}`">
    <!--
      20260903-陈伟华-侧栏侧渲染 FirstLevelMenu（带容器），背景与守卫类由
      global-sider 承载，这里仅包一层 pt-2 间距。
    -->
    <div class="h-full pt-2" :class="containerClass" :style="themeStore.systemMenuVars">
      <FirstLevelMenu
        :menus="firstLevelMenus"
        :active-menu-key="activeFirstLevelMenuKey"
        :sider-collapse="appStore.siderCollapse"
        :dark-mode="themeStore.darkMode"
        :theme-color="themeStore.themeColor"
        @select="handleSelectMenu"
        @toggle-sider-collapse="appStore.toggleSiderCollapse"
      />
    </div>
  </Teleport>
</template>

<style scoped></style>
