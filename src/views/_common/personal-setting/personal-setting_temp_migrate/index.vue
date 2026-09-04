<script setup lang="ts">
import { computed, ref } from 'vue';
import { NCard, NIcon, NMenu, NScrollbar, NSpin } from 'naive-ui';
import type { MenuOption } from 'naive-ui';


import { useRoute, useRouter } from 'vue-router';
import { $t } from '@/locales';
import { h } from 'vue';

defineOptions({
  name: 'PersonalSetting'
});

const route = useRoute();
const router = useRouter();

const activeKey = computed({
  get: () => (route.query.tab as string) || 'system',
  set: val => {
    router.push({ query: { tab: val } });
  }
});

const loading = ref(false);

const menuOptions: MenuOption[] = [
  {
    label: () => $t('page.personalSetting.menu.system'),
    key: 'system',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-setting-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.basics'),
    key: 'basics',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-tool-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.url'),
    key: 'url',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-link-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.process'),
    key: 'process',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-apartment-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.taskSetting'),
    key: 'taskSetting',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-check-square-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.clockSetting'),
    key: 'clockSetting',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-clock-circle-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.demoMode'),
    key: 'demoMode',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-experiment-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.business'),
    key: 'business',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-shop-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.styles'),
    key: 'styles',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-bg-colors-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.appClassify'),
    key: 'appClassify',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-appstore-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.majorApp'),
    key: 'majorApp',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-star-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.quicklyApp'),
    key: 'quicklyApp',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-thunderbolt-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.menuTab'),
    key: 'menuTab',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-menu-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.addBusiness'),
    key: 'addBusiness',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-plus-square-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.carousel'),
    key: 'carousel',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-picture-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.systemBackend'),
    key: 'systemBackend',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-control-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.marketConfig'),
    key: 'marketConfig',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-shopping-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.project'),
    key: 'project',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-project-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.notification'),
    key: 'notification',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-notification-outlined' }) })
  },
  {
    label: () => $t('page.personalSetting.menu.flowSetting'),
    key: 'flowSetting',
    icon: () => h(NIcon, null, { default: () => h('i', { class: 'i-ant-design-node-index-outlined' }) })
  }
];

import SystemSetting from './modules/system-setting.vue';
import BasicsSetting from './modules/basics-setting.vue';
import UrlSetting from './modules/url-setting.vue';
import ProcessSetting from './modules/process-setting.vue';
import TaskSetting from './modules/task-setting.vue';
import ClockSetting from './modules/clock-setting.vue';
import DemoModeSetting from './modules/demo-mode-setting.vue';
import StyleSetting from './modules/style-setting.vue';
import MajorAppSetting from './modules/major-app-setting.vue';
import QuicklyAppSetting from './modules/quickly-app-setting.vue';
import MenuTabSetting from './modules/menu-tab-setting.vue';
import AddBusinessSetting from './modules/add-business-setting.vue';
import CarouselSetting from './modules/carousel-setting.vue';
import SystemBackendSetting from './modules/system-backend-setting.vue';
import MarketConfigSetting from './modules/market-config-setting.vue';
import ProjectSetting from './modules/project-setting.vue';
import FlowSetting from './modules/flow-setting.vue';

const componentMap: Record<string, any> = {
  system: SystemSetting,
  basics: BasicsSetting,
  url: UrlSetting,
  process: ProcessSetting,
  taskSetting: TaskSetting,
  clockSetting: ClockSetting,
  demoMode: DemoModeSetting,
  styles: StyleSetting,
  appClassify: StyleSetting,
  majorApp: MajorAppSetting,
  quicklyApp: QuicklyAppSetting,
  menuTab: MenuTabSetting,
  addBusiness: AddBusinessSetting,
  carousel: CarouselSetting,
  systemBackend: SystemBackendSetting,
  marketConfig: MarketConfigSetting,
  project: ProjectSetting,
  flowSetting: FlowSetting
};

const currentComponent = computed(() => componentMap[activeKey.value] || SystemSetting);
</script>

<template>
  <div class="h-full p-24px">
    <NCard :bordered="false" class="h-full">
      <template #header>
        <div class="flex items-center gap-8px">
          <span class="text-18px font-600">{{ $t('page.personalSetting.title') }}</span>
        </div>
      </template>
      <div class="flex h-full">
        <!-- 左侧菜单 -->
        <div class="w-240px flex-shrink-0 border-r border-br px-8px">
          <NScrollbar class="h-full pr-8px">
            <NMenu
              v-model:value="activeKey"
              :options="menuOptions"
              :indent="24"
              root-indent="0"
            />
          </NScrollbar>
        </div>

        <!-- 右侧内部内容 -->
        <div class="flex-1 overflow-hidden pl-24px">
          <NScrollbar class="h-full">
            <NSpin :show="loading">
              <component :is="currentComponent" />
            </NSpin>
          </NScrollbar>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.border-br {
  border-color: var(--border-color);
}
</style>
