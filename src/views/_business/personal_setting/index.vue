<script setup lang="ts">
import { ref, shallowRef, computed, h } from 'vue';
import { NLayout, NLayoutSider, NMenu, NLayoutContent, NScrollbar } from 'naive-ui';

import { useRoute, useRouter } from 'vue-router';
import SvgIcon from '@/components/custom/svg-icon.vue';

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

const menuOptions: MenuOption[] = [
  {
    label: '系统设置',
    key: 'system',
    icon: () => h(SvgIcon, { icon: 'ant-design:appstore-outlined', class: 'size-16px' })
  },
  {
    label: '流程相关',
    key: 'process',
    icon: () => h(SvgIcon, { icon: 'ant-design:apartment-outlined', class: 'size-16px' })
  },
  {
    label: '个人流程设置',
    key: 'flowSetting',
    icon: () => h(SvgIcon, { icon: 'ant-design:setting-outlined', class: 'size-16px' })
  },
  {
    label: '样式相关',
    key: 'style',
    icon: () => h(SvgIcon, { icon: 'ant-design:bg-colors-outlined', class: 'size-16px' })
  },
  {
    label: '业务配置',
    key: 'business',
    icon: () => h(SvgIcon, { icon: 'ant-design:shop-outlined', class: 'size-16px' })
  },
  {
    label: '应用分类设置',
    key: 'appClassify',
    icon: () => h(SvgIcon, { icon: 'ant-design:folder-outlined', class: 'size-16px' })
  },
  {
    label: '主要应用设置',
    key: 'majorApp',
    icon: () => h(SvgIcon, { icon: 'ant-design:star-outlined', class: 'size-16px' })
  },
  {
    label: '快捷应用设置',
    key: 'quicklyApp',
    icon: () => h(SvgIcon, { icon: 'ant-design:thunderbolt-outlined', class: 'size-16px' })
  },
  {
    label: '菜单选项卡设置',
    key: 'menuTab',
    icon: () => h(SvgIcon, { icon: 'ant-design:menu-outlined', class: 'size-16px' })
  },
  {
    label: '业务新建入口设置',
    key: 'addBusiness',
    icon: () => h(SvgIcon, { icon: 'ant-design:plus-square-outlined', class: 'size-16px' })
  },
  {
    label: '设备使用许可',
    key: 'deviceLicense',
    icon: () => h(SvgIcon, { icon: 'ant-design:safety-certificate-outlined', class: 'size-16px' })
  },
  {
    label: '通讯录权限',
    key: 'addressConfig',
    icon: () => h(SvgIcon, { icon: 'ant-design:contacts-outlined', class: 'size-16px' })
  },
  {
    label: '应用管理',
    key: 'appBusiness',
    icon: () => h(SvgIcon, { icon: 'ant-design:appstore-add-outlined', class: 'size-16px' })
  },
  {
    label: 'IM配置',
    key: 'imSettings',
    icon: () => h(SvgIcon, { icon: 'ant-design:message-outlined', class: 'size-16px' })
  },
  {
    label: '业务配置服务',
    key: 'serviceConfig',
    icon: () => h(SvgIcon, { icon: 'ant-design:tool-outlined', class: 'size-16px' })
  },
  {
    label: 'FaApp设置',
    key: 'faApp',
    icon: () => h(SvgIcon, { icon: 'ant-design:thunderbolt-outlined', class: 'size-16px' })
  },
  {
    label: '部门配置',
    key: 'departmentSetting',
    icon: () => h(SvgIcon, { icon: 'ant-design:team-outlined', class: 'size-16px' })
  },
  {
    label: '小助手配置',
    key: 'helperConfig',
    icon: () => h(SvgIcon, { icon: 'ant-design:robot-outlined', class: 'size-16px' })
  },
  {
    label: '开场白设置',
    key: 'prologue',
    icon: () => h(SvgIcon, { icon: 'ant-design:comment-outlined', class: 'size-16px' })
  },
  {
    label: '聊天回复设置',
    key: 'chatReply',
    icon: () => h(SvgIcon, { icon: 'ant-design:message-outlined', class: 'size-16px' })
  },
  {
    label: '聊天记录设置',
    key: 'chatLog',
    icon: () => h(SvgIcon, { icon: 'ant-design:history-outlined', class: 'size-16px' })
  }
];

function handleMenuUpdate(key: string) {
  activeKey.value = key;
  router.replace({ query: { ...route.query, tab: key } });
}
</script>

<template>
  <NLayout has-sider class="h-full personal-setting-layout">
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
          <path d="M512 128c-35.3 0-64 28.7-64 64v128h128c35.3 0 64-28.7 64-64s-28.7-64-64-64h-64zM512 768c-35.3 0-64 28.7-64 64s28.7 64 64 64h64c35.3 0 64-28.7 64-64s-28.7-64-64-64h-64zM896 448c-35.3 0-64 28.7-64 64v128h128c35.3 0 64-28.7 64-64s-28.7-64-64-64h-64v-64zM192 448c-35.3 0-64 28.7-64 64s28.7 64 64 64h64v64c0 35.3 28.7 64 64 64s64-28.7 64-64v-64h64c35.3 0 64-28.7 64-64s-28.7-64-64-64h-192z" fill="currentColor"/>
        </svg>
        <span class="ml-8px text-16px font-medium">个人设置</span>
      </div>
      <NMenu
        v-model:value="activeKey"
        :options="menuOptions"
        :indent="20"
        @update:value="handleMenuUpdate"
      />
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
