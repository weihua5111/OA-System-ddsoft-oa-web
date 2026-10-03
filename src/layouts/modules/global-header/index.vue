<script setup lang="ts">
import { computed, ref } from 'vue';
import { useFullscreen } from '@vueuse/core';
import { GLOBAL_HEADER_MENU_ID } from '@/constants/app';
import { useAppStore } from '@/store/modules/app';
import { useAuthStore } from '@/store/modules/auth';
import { useThemeStore } from '@/store/modules/theme';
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

const tenantId = ref<CommonType.IdType>(authStore.userInfo?.user?.tenantId || '000000');

/**
 * 20260903-陈伟华-顶栏菜单容器样式：菜单背景与系统菜单通用变量合并下发。
 * 两者职责不同（背景是容器外观，变量是菜单内部度量与配色），键名不冲突，
 * 合并成一个对象只是为了少一次 :style 绑定。
 */
const menuStyle = computed(() => ({ ...themeStore.menuBackgroundStyle, ...themeStore.systemMenuVars }));
</script>

<template>
  <DarkModeContainer class="h-full flex-y-center px-16px shadow-header">
    <GlobalLogo v-if="showLogo" class="h-full" :style="{ width: themeStore.sider.width + 'px' }" />
    <MenuToggler v-if="showMenuToggler" :collapsed="appStore.siderCollapse" @click="appStore.toggleSiderCollapse" />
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
      :class="themeStore.systemMenuClass"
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
    </div>
  </DarkModeContainer>
</template>

<style scoped></style>
