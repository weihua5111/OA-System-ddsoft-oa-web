<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { FULLSCREEN_NO_PADDING_PREFIXES } from '@/constants/fullscreen-padding';
import GlobalContent from '../modules/global-content/index.vue';
import ThemeDrawer from '../modules/theme-drawer/index.vue';

defineOptions({
  name: 'BlankLayout'
});

const route = useRoute();

/**
 * 20260816-统一给“新窗口独立打开”的业务页面加内容边距：
 * 默认 BlankLayout 下子页面均加 16px 内边距（与 BaseLayout 内容区一致），
 * 但排除全屏应用外壳——这些页面设计为 100vw/100vh 全屏铺满，加边距会破坏布局，
 * 名单统一维护在 constants/fullscreen-padding.ts（见 FULLSCREEN_NO_PADDING_PREFIXES）。
 */
const showPadding = computed(
  () =>
    !FULLSCREEN_NO_PADDING_PREFIXES.some(prefix => {
      // 20260902-/wecom 主页是全屏外壳不加边距，/wecom/xxx 业务子页按常规页面加边距
      if (prefix === '/wecom') return route.path === '/wecom';
      return route.path.startsWith(prefix);
    })
);

/**
 * 20260328-陈伟华-soybean 集成，design/* 需要挂载设计器登录补丁（App.vue 不会作为父级渲染）
 * 20260427-陈伟华-修复：设计器登录完全依赖 OA 主应用，不再显示设计器自己的登录弹框。
 * 原因：设计器和 OA 是同一个项目，登录状态共享，不需要两个登录框。
 */
const showDesignLoginBridge = computed(() => false); // 禁用设计器登录弹框
</script>

<template>
  <!-- 占据窗口高度并导航到红区，避免子页面再出现 document 滚动条与内部滚动区"一璧滚动" -->
  <div class="h-full min-h-0 flex flex-col overflow-hidden">
    <!-- 禁用设计器登录弹框，登录状态完全由 OA 主应用提供 -->
    <GlobalContent :show-padding="showPadding" class="min-h-0 flex-1 overflow-hidden" />
    <!--
 20260816-主题配置抽屉：空白布局（/wecom 等新窗口独立页）也能打开主题配置，
         与全局头部用户头像下拉菜单里的「主题配置」效果一致 
-->
    <ThemeDrawer />
  </div>
</template>

<style scoped></style>
