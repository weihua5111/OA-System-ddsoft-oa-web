<script setup lang="ts">
import { computed, ref } from 'vue';
import { useFullscreen } from '@vueuse/core';
import { GLOBAL_HEADER_MENU_ID } from '@/constants/app';
import { useAppStore } from '@/store/modules/app';
import { useAuthStore } from '@/store/modules/auth';
import { useThemeStore } from '@/store/modules/theme';
// 20261117-chenweihua：顶栏应用按钮（九点图标），配置来自菜单管理「更多设置=是」
import AppLauncher from '@/components/business/app-launcher/app-launcher.vue';
import { useAppLauncher } from '@/components/business/app-launcher/use-app-launcher';
import GlobalLogo from '../global-logo/index.vue';
import GlobalBreadcrumb from '../global-breadcrumb/index.vue';
import GlobalSearch from '../global-search/index.vue';
import ThemeButton from './components/theme-button.vue';
import UserAvatar from './components/user-avatar.vue';
import MessageButton from './components/message-button.vue';

defineProps<Props>();

defineOptions({
  name: 'GlobalHeader'
});

interface Props {
  /** Whether to show the logo */
  showLogo?: App.Global.HeaderProps['showLogo'];
  /** Whether to show the menu toggler */
  showMenuToggler?: App.Global.HeaderProps['showMenuToggler'];
  /** Whether to show the menu */
  showMenu?: App.Global.HeaderProps['showMenu'];
}

const appStore = useAppStore();
const authStore = useAuthStore();
const themeStore = useThemeStore();
const { isFullscreen, toggle } = useFullscreen();

// 20261117-chenweihua：应用按钮位置分发——左侧接管折叠按钮位，右侧放在用户头像右边
const { appConfig } = useAppLauncher();
const showLeftApp = computed(() => appConfig.value?.pos === 'left');
const showRightApp = computed(() => appConfig.value?.pos === 'right');

// 后端用户对象可能下发 tenantId，但前端 UserInfo 类型尚未声明该字段，按本地扩展字段精确收窄
const tenantId = ref<CommonType.IdType>(
  (authStore.userInfo?.user as { tenantId?: CommonType.IdType } | undefined)?.tenantId || '000000'
);

/**
 * 20260903-陈伟华-顶栏菜单容器样式：菜单背景与系统菜单通用变量合并下发。
 * 两者职责不同（背景是容器外观，变量是菜单内部度量与配色），键名不冲突，
 * 合并成一个对象只是为了少一次 :style 绑定。
 */
const menuStyle = computed(() => ({ ...themeStore.menuBackgroundStyle, ...themeStore.systemMenuVars }));

// 20261123-chenweihua：顶部菜单模式/顶部混合头部优先的守卫类，
// 顶栏菜单项水平间距收窄（规则见 global.css 的 sys-top-menu-compact），其余布局不挂类不受影响
const isTopMenuCompact = computed(() => ['horizontal', 'top-hybrid-header-first'].includes(themeStore.layout.mode));

// 20261203-chenweihua：顶部类布局（顶部菜单/顶部混合侧边优先/顶部混合头部优先）——
// 左侧应用按钮移到 logo 左边；左侧类布局（左侧菜单/左侧混合/左侧混合顶部优先）维持 logo 右侧原位
const isTopLayout = computed(() =>
  ['horizontal', 'top-hybrid-sidebar-first', 'top-hybrid-header-first'].includes(themeStore.layout.mode)
);
</script>

<template>
  <!-- 20261123-左内边距归零（px-16px → pr-16px）：仅本顶栏实例生效，不影响 DarkModeContainer 其它使用处 -->
  <DarkModeContainer class="h-full flex-y-center pr-16px shadow-header">
    <!--
 20261203-chenweihua：顶部类布局时应用按钮放 logo 左边（顶栏最左）；
         app-launcher-flush 使按钮右内边距为 0（svg 紧贴按钮右缘） 
-->
    <AppLauncher v-if="showLeftApp && isTopLayout" position="left" class="app-launcher-flush" />
    <GlobalLogo
      v-if="showLogo"
      class="h-full"
      :flush-left="isTopLayout"
      :style="{ width: themeStore.sider.width + 'px' }"
    />
    <!-- 20261117-chenweihua：配置了左侧应用按钮时接管折叠按钮位（折叠功能仍保留在侧栏把手） -->
    <!-- 20261203-chenweihua：左侧类布局时应用按钮维持 logo 右侧原位不动 -->
    <AppLauncher v-if="showLeftApp && !isTopLayout" position="left" />
    <MenuToggler
      v-if="showMenuToggler && !showLeftApp"
      :collapsed="appStore.siderCollapse"
      @click="appStore.toggleSiderCollapse"
    />
    <!--
      20260903-陈伟华-系统菜单容器（顶栏）
      菜单背景只下放到这一段 div 上，避免污染顶栏的 logo / 搜索 / 用户区等其他元素；
      同时在这里一次性下发 --sys-menu-* 变量与 sys-menu-has-* 守卫类，
      顶栏菜单（horizontal / top-hybrid-* / vertical-hybrid-header-first）Teleport 进来后
      靠 CSS 继承自动生效，与 global-sider 的处理方式保持一致。
    -->
    <div
      v-if="showMenu"
      :id="GLOBAL_HEADER_MENU_ID"
      class="h-full flex-y-center flex-1-hidden"
      :class="[themeStore.systemMenuClass, { 'sys-top-menu-compact': isTopMenuCompact }]"
      :style="menuStyle"
    ></div>
    <div v-else class="h-full flex-y-center flex-1-hidden">
      <GlobalBreadcrumb v-if="!appStore.isMobile" class="ml-12px" />
    </div>
    <div class="h-full flex-y-center justify-end">
      <TenantSelect v-if="!appStore.isMobile" v-model:value="tenantId" class="mr-12px w-150px" />
      <GlobalSearch v-if="themeStore.header.globalSearch.visible && !appStore.isMobile" />
      <MessageButton />
      <FullScreen v-if="!appStore.isMobile" :full="isFullscreen" @click="toggle" />
      <!-- 备注: 语言切换、主题模式、主题配置按钮已整合到用户头像下拉菜单中,顶部不再单独显示 -->
      <!--
      <LangSwitch
        v-if="themeStore.header.multilingual.visible"
        :lang="appStore.locale"
        :lang-options="appStore.localeOptions"
        @change-lang="appStore.changeLocale"
      />
      <ThemeSchemaSwitch
        :theme-schema="themeStore.themeScheme"
        :is-dark="themeStore.darkMode"
        @switch="themeStore.toggleThemeScheme"
      />
      <ThemeButton v-if="!appStore.isMobile" />
      -->
      <UserAvatar />
      <!-- 20261117-chenweihua：右侧应用按钮=用户头像右边 -->
      <AppLauncher v-if="showRightApp" position="right" />
    </div>
  </DarkModeContainer>
</template>

<style scoped>
/* 20261120-chenweihua：顶栏下边线太黑，按用户要求改浅灰发丝线。
   shadow-header 的 box-shadow 走主题令牌（localStorage 缓存值可能偏深），
   这里用 scoped 规则（.bg-container[data-v] 特异性高于 .shadow-header）仅覆盖顶栏，
   不影响侧栏 / 标签栏；中性灰 rgba 在深浅色模式下都呈浅灰。 */
.bg-container {
  box-shadow: 0 1px 0 0 rgba(128, 128, 128, 0.2);
}
</style>
