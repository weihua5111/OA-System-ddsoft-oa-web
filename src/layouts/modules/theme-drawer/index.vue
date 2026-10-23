<script setup lang="ts">
import { computed, ref } from 'vue';
import { useAppStore } from '@/store/modules/app';
import { $t } from '@/locales';
import AppearanceSettings from './modules/appearance/index.vue';
import LayoutSettings from './modules/layout/index.vue';
import GeneralSettings from './modules/general/index.vue';
import ConfigOperation from './modules/config-operation.vue';
import PresetSettings from './modules/preset/index.vue';

defineOptions({
  name: 'ThemeDrawer'
});

const appStore = useAppStore();
const activeTab = ref('appearance');

const drawerWidth = computed(() => {
  const width = 400;

  // On mobile devices, use 90% of viewport width with a maximum of 400px
  if (appStore.isMobile) {
    return `min(90vw, ${width}px)`;
  }

  return width;
});

function handleDrawerVisible(show: boolean) {
  appStore.themeDrawerVisible = show;
}

function handleCloseDrawer() {
  appStore.closeThemeDrawer();
}
</script>

<template>
  <NDrawer
    :show="appStore.themeDrawerVisible"
    display-directive="show"
    :width="drawerWidth"
    to="body"
    :z-index="100000"
    class="theme-drawer-overlay"
    @update:show="handleDrawerVisible"
    @mask-click="handleCloseDrawer"
    @close="handleCloseDrawer"
  >
    <NDrawerContent :title="$t('theme.themeDrawerTitle')" :native-scrollbar="false" closable>
      <NTabs v-model:value="activeTab" type="segment" size="medium" class="mb-16px">
        <NTab name="appearance" :tab="$t('theme.tabs.appearance')"></NTab>
        <NTab name="layout" :tab="$t('theme.tabs.layout')"></NTab>
        <NTab name="general" :tab="$t('theme.tabs.general')"></NTab>
        <NTab name="preset" :tab="$t('theme.tabs.preset')"></NTab>
      </NTabs>

      <div class="min-h-400px">
        <KeepAlive>
          <AppearanceSettings v-if="activeTab === 'appearance'" />
          <LayoutSettings v-else-if="activeTab === 'layout'" />
          <GeneralSettings v-else-if="activeTab === 'general'" />
          <PresetSettings v-else-if="activeTab === 'preset'" />
        </KeepAlive>
      </div>

      <template #footer>
        <ConfigOperation />
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
/* 20261023-chenweihua
   下面三条原本写成裸 :global(.n-drawer-container/.n-drawer-mask/.n-drawer)，
   会命中全站所有抽屉：业务抽屉被钉死在 2147483000，而 NModal 容器只有 2001，
   于是「抽屉里再开弹框」（任务详情抽屉内的新建子任务、参与人汇报、结项汇报）
   永远压在抽屉下面点不到。主题设置抽屉自身的置顶需求由 :z-index="100000" +
   v-zindexable 已能满足，这里用 :has(.theme-drawer-overlay) 把 !important
   限定到它自己的容器，其余抽屉交回 naive-ui 的 z-index 递增栈自然层叠。 */
:global(.n-drawer-container:has(.theme-drawer-overlay)) {
  position: fixed !important;
  inset: 0 !important;
  z-index: 2147483000 !important;
}

:global(.n-drawer-container:has(.theme-drawer-overlay) .n-drawer-mask) {
  z-index: 2147483000 !important;
}

:global(.n-drawer-container:has(.theme-drawer-overlay) .n-drawer) {
  z-index: 2147483001 !important;
}

:deep(.n-tab) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.n-tab-pane) {
  padding: 0;
}
</style>
