<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { SimpleScrollbar } from '@sa/materials';
import type { RouteKey } from '@elegant-router/types';
import { GLOBAL_HEADER_MENU_ID, GLOBAL_SIDER_MENU_ID } from '@/constants/app';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouteStore } from '@/store/modules/route';
import { useRouterPush } from '@/hooks/common/router';
import { useMenu, useMixMenuContext } from '../context';

defineOptions({
  name: 'TopHybridHeaderFirst'
});

const route = useRoute();
const appStore = useAppStore();
const themeStore = useThemeStore();
const routeStore = useRouteStore();
const { routerPushByKeyWithMetaQuery } = useRouterPush();
const {
  firstLevelMenus,
  secondLevelMenus,
  activeFirstLevelMenuKey,
  handleSelectFirstLevelMenu,
  activeDeepestLevelMenuKey
} = useMixMenuContext('TopHybridHeaderFirst');
const { selectedKey } = useMenu();

const expandedKeys = ref<string[]>([]);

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

function updateExpandedKeys() {
  if (appStore.siderCollapse || !selectedKey.value) {
    expandedKeys.value = [];
    return;
  }
  expandedKeys.value = routeStore.getSelectedMenuKeyPath(selectedKey.value);
}

watch(
  () => route.name,
  () => {
    updateExpandedKeys();
  },
  { immediate: true }
);
</script>

<template>
  <Teleport :to="`#${GLOBAL_HEADER_MENU_ID}`">
    <!--
      20260903-陈伟华-顶层 div 用于承载系统菜单 CSS 变量与守卫类，
      让通用设置在水平顶栏菜单（顶栏菜单模式 / 顶栏侧边优先 / 顶栏头部优先）下也生效。
      背景样式由 global-header 上的容器 div 承载，避免污染顶栏其他元素。
    -->
    <div class="relative h-full flex-1-hidden" :class="containerClass" :style="themeStore.systemMenuVars">
      <NMenu
        mode="horizontal"
        :value="activeFirstLevelMenuKey"
        :options="firstLevelMenus"
        :indent="18"
        responsive
        @update:value="handleSelectMenu"
      />
    </div>
  </Teleport>
  <Teleport :to="`#${GLOBAL_SIDER_MENU_ID}`">
    <!--
      20260903-陈伟华-侧栏侧的 NMenu 仍在 global-sider 内（global-sider 已承载
      菜单背景与守卫类），因此这里无需重复套 div；通用设置会通过
      themeStore.systemMenuVars + 全局 CSS 自然落到 NMenu 上。
    -->
    <SimpleScrollbar>
      <NMenu
        v-model:expanded-keys="expandedKeys"
        mode="vertical"
        :value="selectedKey"
        :collapsed="appStore.siderCollapse"
        :collapsed-width="themeStore.sider.collapsedWidth"
        :collapsed-icon-size="22"
        :options="secondLevelMenus"
        :indent="18"
        @update:value="routerPushByKeyWithMetaQuery"
      />
    </SimpleScrollbar>
  </Teleport>
</template>

<style scoped></style>
