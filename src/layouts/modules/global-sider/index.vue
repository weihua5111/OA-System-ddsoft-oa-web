<script setup lang="ts">
import { computed } from 'vue';
import { GLOBAL_SIDER_MENU_ID } from '@/constants/app';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import GlobalLogo from '../global-logo/index.vue';

defineOptions({
  name: 'GlobalSider'
});

const appStore = useAppStore();
const themeStore = useThemeStore();

const isTopHybridSidebarFirst = computed(() => themeStore.layout.mode === 'top-hybrid-sidebar-first');
const isTopHybridHeaderFirst = computed(() => themeStore.layout.mode === 'top-hybrid-header-first');
const darkMenu = computed(
  () =>
    !themeStore.darkMode && !isTopHybridSidebarFirst.value && !isTopHybridHeaderFirst.value && themeStore.sider.inverted
);
const showLogo = computed(() => themeStore.layout.mode === 'vertical');
const menuWrapperClass = computed(() => (showLogo.value ? 'flex-1-hidden' : 'h-full'));
</script>

<template>
  <DarkModeContainer
    class="size-full flex-col-stretch shadow-sider"
    :inverted="darkMenu"
    :style="themeStore.menuBackgroundStyle"
  >
    <GlobalLogo
      v-if="showLogo"
      :show-title="!appStore.siderCollapse"
      :style="{ height: themeStore.header.height + 'px', fontSize: themeStore.fontSize.sider + 'px' }"
      class="global-sider-logo"
    />
    <!--
      20260903-陈伟华-系统菜单容器（侧栏）
      通用菜单设置在这里一次性下发：--sys-menu-* 变量 + sys-menu-has-* 守卫类。
      六种布局的侧栏菜单都 Teleport 进这个容器，变量与守卫类随 CSS 继承自动生效，
      不需要每个菜单组件各自挂一遍，也就不会出现某个布局漏挂导致设置不生效。
      菜单背景挂在外层 DarkModeContainer 上（含 Logo 区），与此处职责分开。
    -->
    <div
      :id="GLOBAL_SIDER_MENU_ID"
      :class="[menuWrapperClass, themeStore.systemMenuClass]"
      :style="themeStore.systemMenuVars"
    ></div>
  </DarkModeContainer>
</template>

<style scoped>
/* 侧边栏 Logo 底部加一条浅分割线，使其与下方菜单区视觉分隔（与顶部 Header 阴影分割风格一致）
   20260829-macOS：1px → 0.5px 发丝线，透明度 0.22 → 0.16，与其他 hairline 统一 */
.global-sider-logo {
  border-bottom: 0.5px solid rgba(128, 128, 128, 0.16);
}
</style>
