<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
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

/**
 * 20261117-chenweihua：侧栏右边框线上的收起/展开把手。
 * 只有 vertical 布局（顶栏 + 侧栏菜单）需要这个入口；移动端侧栏是抽屉形态，不加，避免遮住业务内容。
 */
const showCollapseHandle = computed(() => themeStore.layout.mode === 'vertical' && !appStore.isMobile);

/**
 * 把手显隐规则（20261117-chenweihua）：
 * - 收起态：常显，保证随时能点开；
 * - 展开态：常态隐藏，鼠标进入菜单区域才出现，离开菜单区域（或把手）后延时 3 秒淡出。
 */
const handleRevealed = ref(false);
let handleHideTimer: number | null = null;

/** 展开态下是否该把手出现：收起时常显，展开时跟随鼠标进入菜单区域 */
const isHandleShown = computed(() => showCollapseHandle.value && (appStore.siderCollapse || handleRevealed.value));

function clearHandleHideTimer() {
  if (handleHideTimer !== null) {
    window.clearTimeout(handleHideTimer);
    handleHideTimer = null;
  }
}

/** 鼠标进入菜单区域 / 把手上：立即显示，并取消未执行的隐藏定时器 */
function revealCollapseHandle() {
  clearHandleHideTimer();
  handleRevealed.value = true;
}

/** 鼠标离开菜单区域 / 把手：3 秒后收起（给用户留出移向把手的反应时间） */
function scheduleCollapseHandleHide() {
  clearHandleHideTimer();
  handleHideTimer = window.setTimeout(() => {
    handleHideTimer = null;
    handleRevealed.value = false;
  }, 3000);
}

onUnmounted(clearHandleHideTimer);
</script>

<template>
  <DarkModeContainer
    class="relative size-full flex-col-stretch shadow-sider"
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
      @mouseenter="revealCollapseHandle"
      @mouseleave="scheduleCollapseHandleHide"
    ></div>

    <!--
      20261117-chenweihua：跨在侧栏右边框线上的收起/展开把手。
      行为与顶栏的菜单折叠按钮完全一致（appStore.siderCollapse + toggleSiderCollapse）。
      展开态常态隐藏，鼠标经过菜单区域才出现，离开 3 秒后淡出；收起态常显，保证随时能点开。
    -->
    <div
      v-if="showCollapseHandle"
      class="sider-collapse-handle"
      :class="{ 'sider-collapse-handle--visible': isHandleShown }"
      @mouseenter="revealCollapseHandle"
      @mouseleave="scheduleCollapseHandleHide"
    >
      <MenuToggler
        :class="{ 'text-white:88 !hover:text-white': darkMenu }"
        arrow-icon
        :collapsed="appStore.siderCollapse"
        :z-index="99"
        @click="appStore.toggleSiderCollapse"
      />
    </div>
  </DarkModeContainer>
</template>

<style scoped>
/* 侧边栏 Logo 底部加一条浅分割线，使其与下方菜单区视觉分隔（与顶部 Header 阴影分割风格一致）
   20260829-macOS：1px → 0.5px 发丝线，透明度 0.22 → 0.16，与其他 hairline 统一 */
.global-sider-logo {
  border-bottom: 0.5px solid rgba(128, 128, 128, 0.16);
}

/*
  20261117-chenweihua：侧栏右边框线上的收起/展开把手
  - 水平居中压在边框线上（right:0 + translateX(50%)），一半在侧栏内、一半悬在内容区上；
  - 背景继承侧栏底色（background: inherit），纯色/渐变/图片主题都能贴合；
  - 默认隐藏且不接收鼠标事件；由 .sider-collapse-handle--visible 控制出现（收起态常显，
    展开态仅鼠标在菜单区域时出现），出现后半透明、悬停/键盘聚焦完全不透明。
*/
.sider-collapse-handle {
  position: absolute;
  top: 50%;
  right: 0;
  z-index: 1;
  display: flex;
  width: 16px;
  height: 44px;
  transform: translate(50%, -50%);
  background: inherit;
  border: 0.5px solid rgba(128, 128, 128, 0.22);
  border-left: none;
  border-radius: 0 8px 8px 0;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s ease;
}

.sider-collapse-handle--visible {
  opacity: 0.5;
  pointer-events: auto;
}

.sider-collapse-handle--visible:hover,
.sider-collapse-handle--visible:focus-within {
  opacity: 1;
}

/* 内部按钮撑满把手：去掉默认按钮内边距与固定高度，只留图标 */
.sider-collapse-handle :deep(.n-button) {
  width: 100%;
  height: 100%;
  padding: 0;
}
</style>
