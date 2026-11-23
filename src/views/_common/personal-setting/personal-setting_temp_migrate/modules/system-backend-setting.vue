<script setup lang="ts">
/**
 * 后台管理配置组件
 * 功能需求：
 * 1. PC版本设置
 * 2. APP版本设置
 * 3. 聚合应用设置
 * 4. 新功能上线配置
 * 5. 帮助中心
 * 6. 系统容量
 * 7. 信息栏配置
 * 8. 联系我们
 * 9. 每个模块独立保存
 */
import { onMounted, ref, shallowReactive, shallowRef } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NDivider,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NInputNumber,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadCustomRequestOptions, UploadFileInfo } from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { $t } from '@/locales';

// 定义接口
interface AppItem {
  id?: string | number;
  name?: string;
}

interface ContactConfig {
  enabled: boolean;
  sort?: number;
  name: string;
  logoUrl?: string;
}

interface InfoBarConfig {
  enabled: boolean;
  sort?: number;
  name: string;
  categoryId?: string | number;
  categoryName?: string;
}

defineOptions({
  name: 'SystemBackendSetting'
});

const message = useMessage();

// ========== 状态 ==========
const loading = ref(false);
const saving = ref(false);

// ========== PC版本设置 ==========
const pcVersionConfig = shallowReactive({
  versionName: '',
  versionCode: '',
  downloadUrl: '',
  updateContent: '',
  forceUpdate: false
});

// ========== APP版本设置 ==========
const appVersionConfig = shallowReactive({
  iosVersion: '',
  iosDownloadUrl: '',
  androidVersion: '',
  androidDownloadUrl: '',
  updateContent: '',
  forceUpdate: false
});

// ========== 聚合应用设置 ==========
const integratedAppConfig = shallowReactive({
  headApp: null as AppItem | null,
  apps: [] as AppItem[]
});

// ========== 新功能上线 ==========
const newFeatureConfig = shallowReactive({
  enabled: false,
  sort: 0,
  name: '',
  apps: [] as AppItem[]
});

// ========== 限免应用 ==========
const limitedFreeConfig = shallowReactive({
  name: '',
  apps: [] as AppItem[]
});

// ========== 帮助中心 ==========
const helpCenterConfig = shallowReactive({
  enabled: true,
  sort: 1,
  name: '帮助中心',
  apps: [] as AppItem[]
});

// ========== 系统容量 ==========
const systemCapacityConfig = shallowReactive({
  enabled: true,
  sort: 2,
  name: '系统容量',
  capacities: [] as Array<{ id?: string | number; name?: string; size?: string }>
});

// ========== 信息栏配置 ==========
const infoBar1Config = shallowReactive<InfoBarConfig>({
  enabled: true,
  sort: 1,
  name: '信息栏',
  categoryId: undefined,
  categoryName: ''
});

// ========== 信息栏配置 ==========
const infoBar2Config = shallowReactive<InfoBarConfig>({
  enabled: false,
  sort: 2,
  name: '信息栏',
  categoryId: undefined,
  categoryName: ''
});

// ========== 联系我们 ==========
const contactConfig = shallowReactive<ContactConfig>({
  enabled: true,
  sort: 3,
  name: '联系我们',
  logoUrl: ''
});

// ========== 应用程序列表（模板）==========
const applicationList = shallowRef<AppItem[]>([
  { id: 1, name: '应用1' },
  { id: 2, name: '应用2' },
  { id: 3, name: '应用3' }
]);

// ========== 容量选项 ==========
const capacityOptions = [
  { label: '文件存储容量', value: 'storage' },
  { label: '用户数量', value: 'users' },
  { label: '流程数量', value: 'processes' }
];

// ========== 加载数据 ==========
async function loadData() {
  loading.value = true;
  try {
    // TODO: 替换为实际API
    // const res = await fetchSystemBackendConfig();
    // if (res.data) {
    //   Object.assign(pcVersionConfig, res.data.pcVersion || {});
    //   Object.assign(appVersionConfig, res.data.appVersion || {});
    //   Object.assign(integratedAppConfig, res.data.integratedApp || {});
    //   ...
    // }

    // 模拟数据
    Object.assign(pcVersionConfig, {
      versionName: 'v1.0.0',
      versionCode: '100',
      downloadUrl: '',
      updateContent: '更新内容...',
      forceUpdate: false
    });

    Object.assign(appVersionConfig, {
      iosVersion: '1.0.0',
      iosDownloadUrl: '',
      androidVersion: '1.0.0',
      androidDownloadUrl: '',
      updateContent: '更新内容...',
      forceUpdate: false
    });
  } finally {
    loading.value = false;
  }
}

// ========== 保存方法 ==========
async function handleSavePcVersion() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSavePcVersion(pcVersionConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveAppVersion() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveAppVersion(appVersionConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveIntegratedApp() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveIntegratedApp(integratedAppConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveNewFeature() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveNewFeature(newFeatureConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveLimitedFree() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveLimitedFree(limitedFreeConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveHelpCenter() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveHelpCenter(helpCenterConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveSystemCapacity() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveSystemCapacity(systemCapacityConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveInfoBar1() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveInfoBar1(infoBar1Config);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveInfoBar2() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveInfoBar2(infoBar2Config);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveContact() {
  if (saving.value) return;
  saving.value = true;
  try {
    // TODO: 替换为实际API
    // const { error } = await fetchSaveContact(contactConfig);
    message.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

// ========== Logo上传 ==========
async function handleLogoUploadFinish(options: UploadCustomRequestOptions) {
  const raw = (options.file as any)?.file as File | undefined;
  if (!raw) {
    options.onError();
    return;
  }
  try {
    const uploaded = await uploadToHref(raw, 'home');
    contactConfig.logoUrl = uploaded.fileHref;
    message.success($t('common.uploadSuccess'));
    options.onFinish();
  } catch (e) {
    console.error('[system-backend-setting.vue] handleLogoUploadFinish 上传失败', e);
    message.error($t('common.uploadFail'));
    options.onError();
  }
}

// ========== 应用选择相关 ==========
const selectedHeadAppValue = computed({
  get: () => integratedAppConfig.headApp?.id,
  set: val => {
    if (val) {
      integratedAppConfig.headApp = applicationList.value.find(a => a.id === val) || null;
    } else {
      integratedAppConfig.headApp = null;
    }
  }
});

const selectedAppsValue = computed({
  get: () => integratedAppConfig.apps.map(a => a.id),
  set: val => {
    integratedAppConfig.apps = (val as (string | number)[]).map(
      id => applicationList.value.find(a => a.id === id) || { id }
    );
  }
});

const selectedNewFeatureAppsValue = computed({
  get: () => newFeatureConfig.apps.map(a => a.id),
  set: val => {
    newFeatureConfig.apps = (val as (string | number)[]).map(
      id => applicationList.value.find(a => a.id === id) || { id }
    );
  }
});

const selectedLimitedFreeAppsValue = computed({
  get: () => limitedFreeConfig.apps.map(a => a.id),
  set: val => {
    limitedFreeConfig.apps = (val as (string | number)[]).map(
      id => applicationList.value.find(a => a.id === id) || { id }
    );
  }
});

const selectedHelpCenterAppsValue = computed({
  get: () => helpCenterConfig.apps.map(a => a.id),
  set: val => {
    helpCenterConfig.apps = (val as (string | number)[]).map(
      id => applicationList.value.find(a => a.id === id) || { id }
    );
  }
});

// ========== 组件挂载 ==========
onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.systemBackend.title') }}</span>
      </template>

      <NTabs type="line" animated>
        <!-- PC版本设置 -->
        <NTabPane name="pc" :tab="$t('page.personalSetting.systemBackend.pcVersion')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSavePcVersion">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.versionName')">
                  <NInput
                    v-model:value="pcVersionConfig.versionName"
                    :placeholder="$t('page.personalSetting.systemBackend.versionNamePlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.versionCode')">
                  <NInputNumber v-model:value="pcVersionConfig.versionCode" :min="0" />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.systemBackend.downloadUrl')">
                  <NInput
                    v-model:value="pcVersionConfig.downloadUrl"
                    :placeholder="$t('page.personalSetting.systemBackend.downloadUrlPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.systemBackend.updateContent')">
                  <NInput v-model:value="pcVersionConfig.updateContent" type="textarea" :rows="3" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.forceUpdate')">
                  <NSwitch v-model:value="pcVersionConfig.forceUpdate" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- APP版本设置 -->
        <NTabPane name="app" :tab="$t('page.personalSetting.systemBackend.appVersion')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveAppVersion">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.iosVersion')">
                  <NInput
                    v-model:value="appVersionConfig.iosVersion"
                    :placeholder="$t('page.personalSetting.systemBackend.versionPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.iosDownloadUrl')">
                  <NInput v-model:value="appVersionConfig.iosDownloadUrl" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.androidVersion')">
                  <NInput
                    v-model:value="appVersionConfig.androidVersion"
                    :placeholder="$t('page.personalSetting.systemBackend.versionPlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.androidDownloadUrl')">
                  <NInput v-model:value="appVersionConfig.androidDownloadUrl" />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.systemBackend.updateContent')">
                  <NInput v-model:value="appVersionConfig.updateContent" type="textarea" :rows="3" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.forceUpdate')">
                  <NSwitch v-model:value="appVersionConfig.forceUpdate" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 聚合应用设置 -->
        <NTabPane name="integrated" :tab="$t('page.personalSetting.systemBackend.integratedApp')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveIntegratedApp">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="1" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.headApp')">
                  <NSelect
                    v-model:value="selectedHeadAppValue"
                    :options="applicationList.map(a => ({ label: a.name || String(a.id), value: a.id }))"
                    :placeholder="$t('page.personalSetting.systemBackend.selectHeadApp')"
                    clearable
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.apps')">
                  <NSelect
                    v-model:value="selectedAppsValue"
                    multiple
                    :options="applicationList.map(a => ({ label: a.name || String(a.id), value: a.id }))"
                    :placeholder="$t('page.personalSetting.systemBackend.selectApps')"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 新功能上线 -->
        <NTabPane name="newFeature" :tab="$t('page.personalSetting.systemBackend.newFeature')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveNewFeature">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.enabled')">
                  <NSwitch v-model:value="newFeatureConfig.enabled" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.sort')">
                  <NInputNumber v-model:value="newFeatureConfig.sort" :min="0" />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.systemBackend.name')">
                  <NInput
                    v-model:value="newFeatureConfig.name"
                    :placeholder="$t('page.personalSetting.systemBackend.namePlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.systemBackend.apps')">
                  <NSelect
                    v-model:value="selectedNewFeatureAppsValue"
                    multiple
                    :options="applicationList.map(a => ({ label: a.name || String(a.id), value: a.id }))"
                    :placeholder="$t('page.personalSetting.systemBackend.selectApps')"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 限免应用 -->
        <NTabPane name="limitedFree" :tab="$t('page.personalSetting.systemBackend.limitedFree')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveLimitedFree">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="1" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.name')">
                  <NInput
                    v-model:value="limitedFreeConfig.name"
                    :placeholder="$t('page.personalSetting.systemBackend.namePlaceholder')"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.apps')">
                  <NSelect
                    v-model:value="selectedLimitedFreeAppsValue"
                    multiple
                    :options="applicationList.map(a => ({ label: a.name || String(a.id), value: a.id }))"
                    :placeholder="$t('page.personalSetting.systemBackend.selectApps')"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 帮助中心 -->
        <NTabPane name="helpCenter" :tab="$t('page.personalSetting.systemBackend.helpCenter')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveHelpCenter">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.enabled')">
                  <NSwitch v-model:value="helpCenterConfig.enabled" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.sort')">
                  <NInputNumber v-model:value="helpCenterConfig.sort" :min="0" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.name')">
                  <NInput v-model:value="helpCenterConfig.name" />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.systemBackend.apps')">
                  <NSelect
                    v-model:value="selectedHelpCenterAppsValue"
                    multiple
                    :options="applicationList.map(a => ({ label: a.name || String(a.id), value: a.id }))"
                    :placeholder="$t('page.personalSetting.systemBackend.selectApps')"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 系统容量 -->
        <NTabPane name="capacity" :tab="$t('page.personalSetting.systemBackend.systemCapacity')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveSystemCapacity">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.enabled')">
                  <NSwitch v-model:value="systemCapacityConfig.enabled" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.sort')">
                  <NInputNumber v-model:value="systemCapacityConfig.sort" :min="0" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.name')">
                  <NInput v-model:value="systemCapacityConfig.name" />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem :label="$t('page.personalSetting.systemBackend.capacities')">
                  <NSelect
                    v-model:value="systemCapacityConfig.capacities"
                    multiple
                    :options="capacityOptions"
                    :placeholder="$t('page.personalSetting.systemBackend.selectCapacities')"
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 信息栏配置 -->
        <NTabPane name="infoBar1" :tab="$t('page.personalSetting.systemBackend.infoBar1')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveInfoBar1">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.enabled')">
                  <NSwitch v-model:value="infoBar1Config.enabled" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.sort')">
                  <NInputNumber v-model:value="infoBar1Config.sort" :min="0" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.name')">
                  <NInput v-model:value="infoBar1Config.name" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.category')">
                  <NInput
                    v-model:value="infoBar1Config.categoryName"
                    :placeholder="$t('page.personalSetting.systemBackend.selectCategory')"
                    readonly
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 信息栏配置 -->
        <NTabPane name="infoBar2" :tab="$t('page.personalSetting.systemBackend.infoBar2')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveInfoBar2">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.enabled')">
                  <NSwitch v-model:value="infoBar2Config.enabled" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.sort')">
                  <NInputNumber v-model:value="infoBar2Config.sort" :min="0" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.name')">
                  <NInput v-model:value="infoBar2Config.name" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.category')">
                  <NInput
                    v-model:value="infoBar2Config.categoryName"
                    :placeholder="$t('page.personalSetting.systemBackend.selectCategory')"
                    readonly
                  />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>

        <!-- 联系我们 -->
        <NTabPane name="contact" :tab="$t('page.personalSetting.systemBackend.contact')">
          <NCard :bordered="false" size="small">
            <template #header-extra>
              <NButton type="primary" :loading="saving" @click="handleSaveContact">
                {{ $t('common.save') }}
              </NButton>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.enabled')">
                  <NSwitch v-model:value="contactConfig.enabled" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.sort')">
                  <NInputNumber v-model:value="contactConfig.sort" :min="0" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.name')">
                  <NInput v-model:value="contactConfig.name" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem :label="$t('page.personalSetting.systemBackend.logo')">
                  <NInput v-model:value="contactConfig.logoUrl" placeholder="Logo URL" readonly />
                  <div class="mt-8px">
                    <NUpload :custom-request="handleLogoUploadFinish" :show-file-list="false" accept="image/*">
                      <NButton size="small" type="primary">{{ $t('common.upload') }}</NButton>
                    </NUpload>
                  </div>
                  <NImageGroup v-if="contactConfig.logoUrl" class="mt-8px">
                    <NImage :src="contactConfig.logoUrl" width="80" height="80" object-fit="contain" />
                  </NImageGroup>
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>
        </NTabPane>
      </NTabs>
    </NCard>
  </NSpin>
</template>

<style scoped>
.border {
  border-color: var(--border-color);
}
</style>
