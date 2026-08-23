<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NForm,
  NFormItem,
  NInput,
  NSwitch,
  NButton,
  NSpace,
  NSpin,
  NTabs,
  NTabPane,
  NInputNumber,
  NColorPicker,
  NAlert
} from 'naive-ui';
import { $t } from '@/locales';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';

defineOptions({
  name: 'PcConfigSetting'
});

const loading = ref(false);
const saving = ref(false);

// 模式设置
const modeData = reactive({
  modeList: [
    {
      id: null,
      mode: '0',
      roleUser: [] as any[],
      applicationName: '',
      appId: '',
      reptName: '',
      reptList: [] as any[],
      userName: '',
      userList: [] as any[],
      desktopMenuType: '0',
      desktopMenuTypeStr: '0',
      home: [{ url: '', reptName: '', reptList: [], userName: '', userList: [], roleUser: [] }]
    }
  ]
});

// 布局设置
const layoutData = reactive({
  infoBar: true,
  infoBarHeight: '50',
  infoBarBgColor: '#ffffff',
  logo: '',
  logoHeight: '40',
  avatar: true,
  search: true,
  maxBtn: true,
  refreshBtn: true,
  addBtn: true,
  topMenuWidth: '200'
});

// 侧边栏样式
const sidebarData = reactive({
  bgColor: '#001529',
  gradientStart: '#001529',
  gradientEnd: '#001529',
  textColor: '#ffffff',
  activeTextColor: '#1890ff',
  collapsedWidth: '80',
  expandedWidth: '220'
});

// 工具栏设置
const toolbarData = reactive({
  enableToolbar: true,
  toolbarPosition: 'top', // top | side
  showTabs: true,
  tabStyle: 'card', // card | dot | line
  homeIcon: true,
  maximizedIcon: true,
  refreshIcon: true,
  fullscreenIcon: true,
  lockScreenIcon: true,
  logoutIcon: true
});

// IP白名单
const ipWhitelistData = reactive({
  whitelist: '',
  blacklist: ''
});

const modeOptions = [
  { label: '默认模式', value: '0' },
  { label: '应用模式', value: '1' },
  { label: '菜单模式', value: '2' },
  { label: '主页模式', value: '3' }
];

const menuTypeOptions = [
  { label: '纯文字', value: '0' },
  { label: '图标', value: '1' },
  { label: '图片结构', value: '2' }
];

const structureOptions = [
  { label: '图标', value: '0' },
  { label: '文字', value: '1' },
  { label: '图标+文字', value: '2' }
];

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    if (!error && data) {
      if (data.modeList) modeData.modeList = data.modeList;
      if (data.infoBar !== undefined) layoutData.infoBar = data.infoBar === '1';
      if (data.infoBarHeight) layoutData.infoBarHeight = data.infoBarHeight;
      if (data.infoBarBgColor) layoutData.infoBarBgColor = data.infoBarBgColor;
      if (data.logo !== undefined) layoutData.logo = data.logo;
      if (data.logoHeight) layoutData.logoHeight = data.logoHeight;
      if (data.avatar !== undefined) layoutData.avatar = data.avatar === '1';
      if (data.search !== undefined) layoutData.search = data.search === '1';
      if (data.maxBtn !== undefined) layoutData.maxBtn = data.maxBtn === '1';
      if (data.refreshBtn !== undefined) layoutData.refreshBtn = data.refreshBtn === '1';
      if (data.addBtn !== undefined) layoutData.addBtn = data.addBtn === '1';
      if (data.sidebarBgColor) sidebarData.bgColor = data.sidebarBgColor;
      if (data.sidebarGradientStart) sidebarData.gradientStart = data.sidebarGradientStart;
      if (data.sidebarGradientEnd) sidebarData.gradientEnd = data.sidebarGradientEnd;
      if (data.textColor) sidebarData.textColor = data.textColor;
      if (data.activeTextColor) sidebarData.activeTextColor = data.activeTextColor;
      if (data.collapsedWidth) sidebarData.collapsedWidth = data.collapsedWidth;
      if (data.expandedWidth) sidebarData.expandedWidth = data.expandedWidth;
      if (data.enableToolbar !== undefined) toolbarData.enableToolbar = data.enableToolbar === '1';
      if (data.toolbarPosition) toolbarData.toolbarPosition = data.toolbarPosition;
      if (data.showTabs !== undefined) toolbarData.showTabs = data.showTabs === '1';
      if (data.tabStyle) toolbarData.tabStyle = data.tabStyle;
      if (data.homeIcon !== undefined) toolbarData.homeIcon = data.homeIcon === '1';
      if (data.maximizedIcon !== undefined) toolbarData.maximizedIcon = data.maximizedIcon === '1';
      if (data.refreshIcon !== undefined) toolbarData.refreshIcon = data.refreshIcon === '1';
      if (data.fullscreenIcon !== undefined) toolbarData.fullscreenIcon = data.fullscreenIcon === '1';
      if (data.lockScreenIcon !== undefined) toolbarData.lockScreenIcon = data.lockScreenIcon === '1';
      if (data.logoutIcon !== undefined) toolbarData.logoutIcon = data.logoutIcon === '1';
      if (data.ipWhitelist) ipWhitelistData.whitelist = data.ipWhitelist;
      if (data.ipBlacklist) ipWhitelistData.blacklist = data.ipBlacklist;
    }
  } finally {
    loading.value = false;
  }
}

function addMode() {
  modeData.modeList.push({
    id: null,
    mode: '0',
    roleUser: [],
    applicationName: '',
    appId: '',
    reptName: '',
    reptList: [],
    userName: '',
    userList: [],
    desktopMenuType: '0',
    desktopMenuTypeStr: '0',
    home: [{ url: '', reptName: '', reptList: [], userName: '', userList: [], roleUser: [] }]
  });
}

function removeMode(index: number) {
  modeData.modeList.splice(index, 1);
}

async function handleSaveMode() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({ modeList: modeData.modeList });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveLayout() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      infoBar: layoutData.infoBar ? '1' : '0',
      infoBarHeight: layoutData.infoBarHeight,
      infoBarBgColor: layoutData.infoBarBgColor,
      logo: layoutData.logo,
      logoHeight: layoutData.logoHeight,
      avatar: layoutData.avatar ? '1' : '0',
      search: layoutData.search ? '1' : '0',
      maxBtn: layoutData.maxBtn ? '1' : '0',
      refreshBtn: layoutData.refreshBtn ? '1' : '0',
      addBtn: layoutData.addBtn ? '1' : '0',
      topMenuWidth: layoutData.topMenuWidth
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveSidebar() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      sidebarBgColor: sidebarData.bgColor,
      sidebarGradientStart: sidebarData.gradientStart,
      sidebarGradientEnd: sidebarData.gradientEnd,
      textColor: sidebarData.textColor,
      activeTextColor: sidebarData.activeTextColor,
      collapsedWidth: sidebarData.collapsedWidth,
      expandedWidth: sidebarData.expandedWidth
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveToolbar() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      enableToolbar: toolbarData.enableToolbar ? '1' : '0',
      toolbarPosition: toolbarData.toolbarPosition,
      showTabs: toolbarData.showTabs ? '1' : '0',
      tabStyle: toolbarData.tabStyle,
      homeIcon: toolbarData.homeIcon ? '1' : '0',
      maximizedIcon: toolbarData.maximizedIcon ? '1' : '0',
      refreshIcon: toolbarData.refreshIcon ? '1' : '0',
      fullscreenIcon: toolbarData.fullscreenIcon ? '1' : '0',
      lockScreenIcon: toolbarData.lockScreenIcon ? '1' : '0',
      logoutIcon: toolbarData.logoutIcon ? '1' : '0'
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveIp() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      ipWhitelist: ipWhitelistData.whitelist,
      ipBlacklist: ipWhitelistData.blacklist
    });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NTabs type="line" animated>
      <NTabPane :tab="$t('page.personalSetting.pcConfig.modeSetting')" name="mode">
        <NCard :bordered="false" size="small">
          <NAlert type="info" class="mb-16px">
            {{ $t('page.personalSetting.pcConfig.modeTip') }}
          </NAlert>
          <div
            v-for="(item, index) in modeData.modeList"
            :key="index"
            class="mb-16px p-16px border border-radius-8px"
          >
            <NGrid :cols="4" :x-gap="16" :y-gap="12">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.pcConfig.mode') + (index + 1)">
                  <NSelect
                    v-model:value="item.mode"
                    :options="modeOptions"
                    class="w-150px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.pcConfig.menuType')">
                  <NSelect
                    v-model:value="item.desktopMenuType"
                    :options="menuTypeOptions"
                    class="w-100px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.pcConfig.structure')">
                  <NSelect
                    v-model:value="item.desktopMenuTypeStr"
                    :options="structureOptions"
                    class="w-100px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NSpace>
                  <NButton size="small" type="primary" @click="handleSaveMode">
                    {{ $t('common.save') }}
                  </NButton>
                  <NButton size="small" @click="addMode">
                    <span class="i-ant-design-plus-outlined" />
                  </NButton>
                  <NButton
                    v-if="modeData.modeList.length > 1"
                    size="small"
                    type="error"
                    @click="removeMode(index)"
                  >
                    <span class="i-ant-design-minus-outlined" />
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </div>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.pcConfig.layoutSetting')" name="layout">
        <NCard :bordered="false" size="small">
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.infoBar')">
                <NSwitch v-model:value="layoutData.infoBar" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.infoBarHeight')">
                <NInputNumber v-model:value="layoutData.infoBarHeight" :min="30" :max="100" class="w-100px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.infoBarBg')">
                <NColorPicker v-model:value="layoutData.infoBarBgColor" :swatches="['#ffffff', '#f5f5f5', '#001529']" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.avatar')">
                <NSwitch v-model:value="layoutData.avatar" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.search')">
                <NSwitch v-model:value="layoutData.search" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.maxBtn')">
                <NSwitch v-model:value="layoutData.maxBtn" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.refreshBtn')">
                <NSwitch v-model:value="layoutData.refreshBtn" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.addBtn')">
                <NSwitch v-model:value="layoutData.addBtn" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.logoHeight')">
                <NInputNumber v-model:value="layoutData.logoHeight" :min="20" :max="80" class="w-100px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.topMenuWidth')">
                <NInputNumber v-model:value="layoutData.topMenuWidth" :min="100" :max="400" class="w-100px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NButton type="primary" @click="handleSaveLayout">
                {{ $t('common.save') }}
              </NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.pcConfig.sidebarStyle')" name="sidebar">
        <NCard :bordered="false" size="small">
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.sidebarBg')">
                <NColorPicker v-model:value="sidebarData.bgColor" :swatches="['#001529', '#001628', '#000c17', '#ffffff']" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.gradientStart')">
                <NColorPicker v-model:value="sidebarData.gradientStart" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.gradientEnd')">
                <NColorPicker v-model:value="sidebarData.gradientEnd" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.textColor')">
                <NColorPicker v-model:value="sidebarData.textColor" :swatches="['#ffffff', '#000000', '#bfbfbf']" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.activeColor')">
                <NColorPicker v-model:value="sidebarData.activeTextColor" :swatches="['#1890ff', '#52c41a', '#faad14', '#f5222d']" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.collapsedWidth')">
                <NInputNumber v-model:value="sidebarData.collapsedWidth" :min="48" :max="120" class="w-100px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.expandedWidth')">
                <NInputNumber v-model:value="sidebarData.expandedWidth" :min="150" :max="400" class="w-100px" />
              </NFormItem>
            </NGi>
            <NGi>
              <NButton type="primary" @click="handleSaveSidebar">
                {{ $t('common.save') }}
              </NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.pcConfig.toolbarSetting')" name="toolbar">
        <NCard :bordered="false" size="small">
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.enableToolbar')">
                <NSwitch v-model:value="toolbarData.enableToolbar" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.showTabs')">
                <NSwitch v-model:value="toolbarData.showTabs" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.homeIcon')">
                <NSwitch v-model:value="toolbarData.homeIcon" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.maximizedIcon')">
                <NSwitch v-model:value="toolbarData.maximizedIcon" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.refreshIcon')">
                <NSwitch v-model:value="toolbarData.refreshIcon" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.fullscreenIcon')">
                <NSwitch v-model:value="toolbarData.fullscreenIcon" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.lockScreenIcon')">
                <NSwitch v-model:value="toolbarData.lockScreenIcon" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.logoutIcon')">
                <NSwitch v-model:value="toolbarData.logoutIcon" />
              </NFormItem>
            </NGi>
            <NGi>
              <NButton type="primary" @click="handleSaveToolbar">
                {{ $t('common.save') }}
              </NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.pcConfig.ipWhitelist')" name="ip">
        <NCard :bordered="false" size="small">
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.pcConfig.whitelist')">
              <NInput
                v-model:value="ipWhitelistData.whitelist"
                type="textarea"
                :rows="3"
                class="w-500px"
                :placeholder="$t('page.personalSetting.pcConfig.whitelistPlaceholder')"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.pcConfig.blacklist')">
              <NInput
                v-model:value="ipWhitelistData.blacklist"
                type="textarea"
                :rows="3"
                class="w-500px"
                :placeholder="$t('page.personalSetting.pcConfig.blacklistPlaceholder')"
              />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" @click="handleSaveIp">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>
    </NTabs>
  </NSpin>
</template>
