<script setup lang="ts">
import { computed, h, ref, shallowRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NLayout, NLayoutContent, NLayoutSider, NMenu, NScrollbar } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';
import { localizeDeep } from '@/views/wecom/utils/localize';
import Process from './modules/process-setting.vue';
import Style from './modules/style-setting.vue';
import System from './modules/system-setting.vue';
import Business from './modules/business-setting.vue';
import ImConfig from './modules/im-config.vue';
import DeviceLicense from './modules/device-license-setting.vue';
import AddressConfig from './modules/address-config-setting.vue';
import AppBusiness from './modules/app-business-setting.vue';
import ImSettings from './modules/im-settings-setting.vue';
import FaApp from './modules/fa-app-setting.vue';
import TabBarSetting from './modules/tab-bar-setting.vue';
import AppClassify from './modules/app-classify-setting.vue';
import MajorApp from './modules/major-app-setting.vue';
import QuicklyApp from './modules/quickly-app-setting.vue';
import MenuTab from './modules/menu-tab-setting.vue';
import AddBusiness from './modules/add-business-setting.vue';
import FlowSetting from './modules/flow-setting.vue';
import ServiceConfig from './modules/service-config-setting.vue';
import DepartmentSetting from './modules/department-setting.vue';
import HelperConfigSetting from './modules/helper-config-setting.vue';
import PrologueSetting from './modules/prologue-setting.vue';
import ChatReplySetting from './modules/chat-reply-setting.vue';
import ChatLogSetting from './modules/chat-log-setting.vue';

defineOptions({ name: 'PersonalSettingIndex' });

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const lang = computed<'zh' | 'en'>(() => (appStore.locale === 'en-US' ? 'en' : 'zh'));

const activeKey = ref(route.query.tab?.toString() || 'system');

const componentMap: Record<string, ReturnType<typeof shallowRef>> = {
  process: shallowRef(Process),
  style: shallowRef(Style),
  system: shallowRef(System),
  business: shallowRef(Business),
  imConfig: shallowRef(ImConfig),
  deviceLicense: shallowRef(DeviceLicense),
  addressConfig: shallowRef(AddressConfig),
  appBusiness: shallowRef(AppBusiness),
  imSettings: shallowRef(ImSettings),
  faApp: shallowRef(FaApp),
  tabBarSetting: shallowRef(TabBarSetting),
  appClassify: shallowRef(AppClassify),
  majorApp: shallowRef(MajorApp),
  quicklyApp: shallowRef(QuicklyApp),
  menuTab: shallowRef(MenuTab),
  addBusiness: shallowRef(AddBusiness),
  flowSetting: shallowRef(FlowSetting),
  serviceConfig: shallowRef(ServiceConfig),
  departmentSetting: shallowRef(DepartmentSetting),
  helperConfig: shallowRef(HelperConfigSetting),
  prologue: shallowRef(PrologueSetting),
  chatReply: shallowRef(ChatReplySetting),
  chatLog: shallowRef(ChatLogSetting)
};

const activeComponent = computed(() => componentMap[activeKey.value]?.value || null);

interface MenuOption {
  label: string;
  key: string;
  icon?: () => ReturnType<typeof h>;
  children?: MenuOption[];
}

const _menuOptions: MenuOption[] = [
  {
    label: { zh: '系统设置', en: 'System Settings' },
    key: 'system',
    icon: () => h(SvgIcon, { icon: 'ant-design:appstore-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '流程相关', en: 'Workflow' },
    key: 'process',
    icon: () => h(SvgIcon, { icon: 'ant-design:apartment-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '个人流程设置', en: 'Personal Workflow' },
    key: 'flowSetting',
    icon: () => h(SvgIcon, { icon: 'ant-design:setting-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '样式相关', en: 'Style' },
    key: 'style',
    icon: () => h(SvgIcon, { icon: 'ant-design:bg-colors-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '业务配置', en: 'Business Config' },
    key: 'business',
    icon: () => h(SvgIcon, { icon: 'ant-design:shop-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '应用分类设置', en: 'App Category' },
    key: 'appClassify',
    icon: () => h(SvgIcon, { icon: 'ant-design:folder-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '主要应用设置', en: 'Major App' },
    key: 'majorApp',
    icon: () => h(SvgIcon, { icon: 'ant-design:star-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '快捷应用设置', en: 'Quick App' },
    key: 'quicklyApp',
    icon: () => h(SvgIcon, { icon: 'ant-design:thunderbolt-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '菜单选项卡设置', en: 'Menu Tab' },
    key: 'menuTab',
    icon: () => h(SvgIcon, { icon: 'ant-design:menu-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '业务新建入口设置', en: 'New Business Entry' },
    key: 'addBusiness',
    icon: () => h(SvgIcon, { icon: 'ant-design:plus-square-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '设备使用许可', en: 'Device License' },
    key: 'deviceLicense',
    icon: () => h(SvgIcon, { icon: 'ant-design:safety-certificate-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '通讯录权限', en: 'Address Book Permission' },
    key: 'addressConfig',
    icon: () => h(SvgIcon, { icon: 'ant-design:contacts-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '应用管理', en: 'App Management' },
    key: 'appBusiness',
    icon: () => h(SvgIcon, { icon: 'ant-design:appstore-add-outlined', class: 'size-16px' })
  },
  {
    label: { zh: 'IM配置', en: 'IM Config' },
    key: 'imSettings',
    icon: () => h(SvgIcon, { icon: 'ant-design:message-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '业务配置服务', en: 'Business Config Service' },
    key: 'serviceConfig',
    icon: () => h(SvgIcon, { icon: 'ant-design:tool-outlined', class: 'size-16px' })
  },
  {
    label: { zh: 'FaApp设置', en: 'FaApp Settings' },
    key: 'faApp',
    icon: () => h(SvgIcon, { icon: 'ant-design:thunderbolt-outlined', class: 'size-16px' })
  },
  {
    label: { zh: 'TabBar设置(app-fa)', en: 'TabBar Settings (app-fa)' },
    key: 'tabBarSetting',
    icon: () => h(SvgIcon, { icon: 'ant-design:mobile-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '部门配置', en: 'Department Config' },
    key: 'departmentSetting',
    icon: () => h(SvgIcon, { icon: 'ant-design:team-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '小助手配置', en: 'Assistant Config' },
    key: 'helperConfig',
    icon: () => h(SvgIcon, { icon: 'ant-design:robot-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '开场白设置', en: 'Prologue' },
    key: 'prologue',
    icon: () => h(SvgIcon, { icon: 'ant-design:comment-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '聊天回复设置', en: 'Chat Reply' },
    key: 'chatReply',
    icon: () => h(SvgIcon, { icon: 'ant-design:message-outlined', class: 'size-16px' })
  },
  {
    label: { zh: '聊天记录设置', en: 'Chat History' },
    key: 'chatLog',
    icon: () => h(SvgIcon, { icon: 'ant-design:history-outlined', class: 'size-16px' })
  }
];

const menuOptions = computed<MenuOption[]>(() => localizeDeep(_menuOptions, lang.value));

function handleMenuUpdate(key: string) {
  activeKey.value = key;
  router.replace({ query: { ...route.query, tab: key } });
}
</script>

<template>
  <NLayout has-sider class="personal-setting-layout h-full">
    <!-- 侧边栏菜单 -->
    <NLayoutSider
      bordered
      :width="240"
      :native-scrollbar="false"
      class="personal-setting-sider"
      content-style="padding: 12px 0;"
    >
      <div class="sider-title">
        <svg class="size-20px text-primary" viewBox="0 0 1024 1024">
          <path
            d="M512 128c-35.3 0-64 28.7-64 64v128h128c35.3 0 64-28.7 64-64s-28.7-64-64-64h-64zM512 768c-35.3 0-64 28.7-64 64s28.7 64 64 64h64c35.3 0 64-28.7 64-64s-28.7-64-64-64h-64zM896 448c-35.3 0-64 28.7-64 64v128h128c35.3 0 64-28.7 64-64s-28.7-64-64-64h-64v-64zM192 448c-35.3 0-64 28.7-64 64s28.7 64 64 64h64v64c0 35.3 28.7 64 64 64s64-28.7 64-64v-64h64c35.3 0 64-28.7 64-64s-28.7-64-64-64h-192z"
            fill="currentColor"
          />
        </svg>
        <span class="ml-8px text-16px font-medium">{{ $t('page.personalSetting.title') }}</span>
      </div>
      <NMenu v-model:value="activeKey" :options="menuOptions" :indent="20" @update:value="handleMenuUpdate" />
    </NLayoutSider>

    <!-- 主内容区 -->
    <NLayoutContent class="personal-setting-content" content-style="padding: 16px;">
      <NScrollbar>
        <component :is="activeComponent" :key="activeKey" />
      </NScrollbar>
    </NLayoutContent>
  </NLayout>
</template>

<style scoped>
.personal-setting-layout {
  height: 100%;
  background: var(--n-color);
}

.personal-setting-sider {
  background: var(--n-color);
  border-color: var(--n-border-color);
}

.sider-title {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--n-border-color);
  color: var(--n-primary-color);
}

.text-primary {
  color: var(--n-primary-color);
}

.personal-setting-content {
  background: var(--n-color);
  height: 100%;
}
</style>
