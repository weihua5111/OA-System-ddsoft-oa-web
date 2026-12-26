<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs
} from 'naive-ui';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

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
      // 系统配置为后端动态 JSON，按本页消费字段在边界收窄
      const cfg = data as unknown as Record<string, any>;
      if (cfg.modeList) modeData.modeList = cfg.modeList;
      if (cfg.infoBar !== undefined) layoutData.infoBar = cfg.infoBar === '1';
      if (cfg.infoBarHeight) layoutData.infoBarHeight = String(cfg.infoBarHeight);
      if (cfg.infoBarBgColor) layoutData.infoBarBgColor = cfg.infoBarBgColor;
      if (cfg.logo !== undefined) layoutData.logo = cfg.logo;
      if (cfg.logoHeight) layoutData.logoHeight = String(cfg.logoHeight);
      if (cfg.avatar !== undefined) layoutData.avatar = cfg.avatar === '1';
      if (cfg.search !== undefined) layoutData.search = cfg.search === '1';
      if (cfg.maxBtn !== undefined) layoutData.maxBtn = cfg.maxBtn === '1';
      if (cfg.refreshBtn !== undefined) layoutData.refreshBtn = cfg.refreshBtn === '1';
      if (cfg.addBtn !== undefined) layoutData.addBtn = cfg.addBtn === '1';
      if (cfg.sidebarBgColor) sidebarData.bgColor = cfg.sidebarBgColor;
      if (cfg.sidebarGradientStart) sidebarData.gradientStart = cfg.sidebarGradientStart;
      if (cfg.sidebarGradientEnd) sidebarData.gradientEnd = cfg.sidebarGradientEnd;
      if (cfg.textColor) sidebarData.textColor = cfg.textColor;
      if (cfg.activeTextColor) sidebarData.activeTextColor = cfg.activeTextColor;
      if (cfg.collapsedWidth) sidebarData.collapsedWidth = String(cfg.collapsedWidth);
      if (cfg.expandedWidth) sidebarData.expandedWidth = String(cfg.expandedWidth);
      if (cfg.enableToolbar !== undefined) toolbarData.enableToolbar = cfg.enableToolbar === '1';
      if (cfg.toolbarPosition) toolbarData.toolbarPosition = cfg.toolbarPosition;
      if (cfg.showTabs !== undefined) toolbarData.showTabs = cfg.showTabs === '1';
      if (cfg.tabStyle) toolbarData.tabStyle = cfg.tabStyle;
      if (cfg.homeIcon !== undefined) toolbarData.homeIcon = cfg.homeIcon === '1';
      if (cfg.maximizedIcon !== undefined) toolbarData.maximizedIcon = cfg.maximizedIcon === '1';
      if (cfg.refreshIcon !== undefined) toolbarData.refreshIcon = cfg.refreshIcon === '1';
      if (cfg.fullscreenIcon !== undefined) toolbarData.fullscreenIcon = cfg.fullscreenIcon === '1';
      if (cfg.lockScreenIcon !== undefined) toolbarData.lockScreenIcon = cfg.lockScreenIcon === '1';
      if (cfg.logoutIcon !== undefined) toolbarData.logoutIcon = cfg.logoutIcon === '1';
      if (cfg.ipWhitelist) ipWhitelistData.whitelist = cfg.ipWhitelist;
      if (cfg.ipBlacklist) ipWhitelistData.blacklist = cfg.ipBlacklist;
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
          <div v-for="(item, index) in modeData.modeList" :key="index" class="border-radius-8px mb-16px border p-16px">
            <NGrid :cols="4" :x-gap="16" :y-gap="12">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.pcConfig.mode') + (index + 1)">
                  <NSelect v-model:value="item.mode" :options="modeOptions" class="w-150px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.pcConfig.menuType')">
                  <NSelect v-model:value="item.desktopMenuType" :options="menuTypeOptions" class="w-100px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.pcConfig.structure')">
                  <NSelect v-model:value="item.desktopMenuTypeStr" :options="structureOptions" class="w-100px" />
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
                  <NButton v-if="modeData.modeList.length > 1" size="small" type="error" @click="removeMode(index)">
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
                <NInputNumber
                  :value="layoutData.infoBarHeight === '' ? null : Number(layoutData.infoBarHeight)"
                  @update:value="v => (layoutData.infoBarHeight = v === null ? '' : String(v))"
                  :min="30"
                  :max="100"
                  class="w-100px"
                />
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
                <NInputNumber
                  :value="layoutData.logoHeight === '' ? null : Number(layoutData.logoHeight)"
                  @update:value="v => (layoutData.logoHeight = v === null ? '' : String(v))"
                  :min="20"
                  :max="80"
                  class="w-100px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.topMenuWidth')">
                <NInputNumber
                  :value="layoutData.topMenuWidth === '' ? null : Number(layoutData.topMenuWidth)"
                  @update:value="v => (layoutData.topMenuWidth = v === null ? '' : String(v))"
                  :min="100"
                  :max="400"
                  class="w-100px"
                />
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
                <NColorPicker
                  v-model:value="sidebarData.bgColor"
                  :swatches="['#001529', '#001628', '#000c17', '#ffffff']"
                />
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
                <NColorPicker
                  v-model:value="sidebarData.activeTextColor"
                  :swatches="['#1890ff', '#52c41a', '#faad14', '#f5222d']"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.collapsedWidth')">
                <NInputNumber
                  :value="sidebarData.collapsedWidth === '' ? null : Number(sidebarData.collapsedWidth)"
                  @update:value="v => (sidebarData.collapsedWidth = v === null ? '' : String(v))"
                  :min="48"
                  :max="120"
                  class="w-100px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.pcConfig.expandedWidth')">
                <NInputNumber
                  :value="sidebarData.expandedWidth === '' ? null : Number(sidebarData.expandedWidth)"
                  @update:value="v => (sidebarData.expandedWidth = v === null ? '' : String(v))"
                  :min="150"
                  :max="400"
                  class="w-100px"
                />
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
