<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
import { $t } from '@/locales';

defineOptions({
  name: 'AppBusinessSetting'
});

const loading = ref(false);
const saving = ref(false);

// ======== 应用分类 ========
interface AppClassifyItem {
  id?: string | number;
  name: string;
  num?: string;
  webIcon?: string;
  appNoun?: string;
}
const classifyList = ref<AppClassifyItem[]>([]);
const classifyColumns: DataTableColumns<AppClassifyItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.appBusiness.classifyName'), key: 'name', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.classifyIcon'), key: 'webIcon', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.classifyNoun'), key: 'appNoun', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteClassify(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 专业应用 ========
interface MajorAppItem {
  id?: string | number;
  appName: string;
  appNoun?: string;
  webIcon?: string;
  num?: string;
}
const majorAppList = ref<MajorAppItem[]>([]);
const majorAppColumns: DataTableColumns<MajorAppItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.appBusiness.appName'), key: 'appName', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.appIcon'), key: 'webIcon', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.appNoun'), key: 'appNoun', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteMajorApp(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 快捷应用 ========
interface QuicklyAppItem {
  id?: string | number;
  appName: string;
  appNoun?: string;
  webIcon?: string;
  num?: string;
}
const quicklyAppList = ref<QuicklyAppItem[]>([]);
const quicklyAppColumns: DataTableColumns<QuicklyAppItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.appBusiness.appName'), key: 'appName', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.appIcon'), key: 'webIcon', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.appNoun'), key: 'appNoun', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteQuicklyApp(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 菜单选项卡 ========
interface MenuTabItem {
  id?: string | number;
  name: string;
  icon?: string;
  url?: string;
  num?: string;
  target?: string;
}
const menuTabList = ref<MenuTabItem[]>([]);
const menuTabColumns: DataTableColumns<MenuTabItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.appBusiness.tabName'), key: 'name', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.tabIcon'), key: 'icon', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.tabUrl'), key: 'url', align: 'center', ellipsis: true },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteMenuTab(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 业务新建 ========
interface AddBusinessItem {
  id?: string | number;
  name: string;
  flowId?: string;
  icon?: string;
  num?: string;
}
const addBusinessList = ref<AddBusinessItem[]>([]);
const addBusinessColumns: DataTableColumns<AddBusinessItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.appBusiness.businessName'), key: 'name', align: 'center' },
  { title: $t('page.personalSetting.appBusiness.flowId'), key: 'flowId', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteAddBusiness(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 综合信息 ========
const carouselData = reactive({
  topCarousel: [] as any[],
  bottomCarousel: [] as any[],
  applicationList: '',
  dynamicData: ''
});
const carouselColumns: DataTableColumns<any> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.appBusiness.carouselImg'), key: 'imgUrl', align: 'center' },
  {
    title: $t('common.operate'),
    key: 'actions',
    align: 'center',
    width: 120,
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteCarousel(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// ======== 业务配置 ========
const serviceConfigData = reactive({
  enableService: true,
  servicePhone: '',
  serviceEmail: '',
  serviceWechat: '',
  serviceWorkTime: '',
  serviceDesc: ''
});

// ======== 系统后台 ========
const systemBackendData = reactive({
  backendUrl: '',
  backendName: '',
  enableBackend: true
});

// ======== 市场管理 ========
const marketConfigData = reactive({
  marketUrl: '',
  marketName: '',
  enableMarket: true
});

async function loadAllData() {
  loading.value = true;
  try {
    const [classifyRes, majorRes, quicklyRes, tabRes, businessRes, carouselRes] = await Promise.all([
      request<any>({ url: '/system/appClassify/list', method: 'get' }),
      request<any>({ url: '/system/majorApp/list', method: 'get' }),
      request<any>({ url: '/system/quicklyApp/list', method: 'get' }),
      request<any>({ url: '/system/menuTab/list', method: 'get' }),
      request<any>({ url: '/system/addBusiness/list', method: 'get' }),
      request<any>({ url: '/system/carousel/list', method: 'get' })
    ]);
    if (classifyRes.data) classifyList.value = classifyRes.data;
    if (majorRes.data) majorAppList.value = majorRes.data;
    if (quicklyRes.data) quicklyAppList.value = quicklyRes.data;
    if (tabRes.data) menuTabList.value = tabRes.data;
    if (businessRes.data) addBusinessList.value = businessRes.data;
    if (carouselRes.data) carouselData.topCarousel = carouselRes.data;
  } catch {
  } finally {
    loading.value = false;
  }
}

async function deleteClassify(row: AppClassifyItem) {
  if (!row.id) {
    const idx = classifyList.value.indexOf(row);
    if (idx > -1) classifyList.value.splice(idx, 1);
    return;
  }
  await request({ url: `/system/appClassify/delete/${row.id}`, method: 'delete' });
  classifyList.value = classifyList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deleteMajorApp(row: MajorAppItem) {
  if (!row.id) {
    const idx = majorAppList.value.indexOf(row);
    if (idx > -1) majorAppList.value.splice(idx, 1);
    return;
  }
  await request({ url: `/system/majorApp/delete/${row.id}`, method: 'delete' });
  majorAppList.value = majorAppList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deleteQuicklyApp(row: QuicklyAppItem) {
  if (!row.id) {
    const idx = quicklyAppList.value.indexOf(row);
    if (idx > -1) quicklyAppList.value.splice(idx, 1);
    return;
  }
  await request({ url: `/system/quicklyApp/delete/${row.id}`, method: 'delete' });
  quicklyAppList.value = quicklyAppList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deleteMenuTab(row: MenuTabItem) {
  if (!row.id) {
    const idx = menuTabList.value.indexOf(row);
    if (idx > -1) menuTabList.value.splice(idx, 1);
    return;
  }
  await request({ url: `/system/menuTab/delete/${row.id}`, method: 'delete' });
  menuTabList.value = menuTabList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deleteAddBusiness(row: AddBusinessItem) {
  if (!row.id) {
    const idx = addBusinessList.value.indexOf(row);
    if (idx > -1) addBusinessList.value.splice(idx, 1);
    return;
  }
  await request({ url: `/system/addBusiness/delete/${row.id}`, method: 'delete' });
  addBusinessList.value = addBusinessList.value.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function deleteCarousel(row: any) {
  if (!row.id) return;
  await request({ url: `/system/carousel/delete/${row.id}`, method: 'delete' });
  carouselData.topCarousel = carouselData.topCarousel.filter(item => item.id !== row.id);
  window.$message?.success($t('common.deleteSuccess'));
}

async function saveServiceConfig() {
  saving.value = true;
  try {
    await request({ url: '/system/serviceConfig/save', method: 'post', data: serviceConfigData });
    window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function saveSystemBackend() {
  saving.value = true;
  try {
    await request({ url: '/system/systemBackend/save', method: 'post', data: systemBackendData });
    window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function saveMarketConfig() {
  saving.value = true;
  try {
    await request({ url: '/system/marketConfig/save', method: 'post', data: marketConfigData });
    window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadAllData();
});
</script>

<template>
  <NSpin :show="loading">
    <NTabs type="line" animated>
      <!-- 应用分类 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.classify')" name="classify">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.classify') }}</span>
              <NButton size="small" type="primary" @click="classifyList.push({ name: '' })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="classifyColumns" :data="classifyList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 专业应用 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.majorApp')" name="major">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.majorApp') }}</span>
              <NButton size="small" type="primary" @click="majorAppList.push({ appName: '' })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="majorAppColumns" :data="majorAppList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 快捷应用 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.quicklyApp')" name="quickly">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.quicklyApp') }}</span>
              <NButton size="small" type="primary" @click="quicklyAppList.push({ appName: '' })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="quicklyAppColumns" :data="quicklyAppList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 菜单选项卡 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.menuTab')" name="tab">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.menuTab') }}</span>
              <NButton size="small" type="primary" @click="menuTabList.push({ name: '' })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="menuTabColumns" :data="menuTabList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 业务新建 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.addBusiness')" name="add">
        <NCard :bordered="false" size="small">
          <template #header>
            <NSpace align="center">
              <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.addBusiness') }}</span>
              <NButton size="small" type="primary" @click="addBusinessList.push({ name: '' })">
                <span class="i-ant-design-plus-outlined" />
                {{ $t('common.add') }}
              </NButton>
            </NSpace>
          </template>
          <NDataTable :columns="addBusinessColumns" :data="addBusinessList" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 综合信息 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.carousel')" name="carousel">
        <NCard :bordered="false" size="small">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.carousel') }}</span>
          </template>
          <NAlert type="info" class="mb-16px">
            {{ $t('page.personalSetting.appBusiness.carouselTip') }}
          </NAlert>
          <NDataTable :columns="carouselColumns" :data="carouselData.topCarousel" :bordered="false" size="small" />
        </NCard>
      </NTabPane>

      <!-- 业务配置 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.serviceConfig')" name="service">
        <NCard :bordered="false" size="small">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.serviceConfig') }}</span>
          </template>
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.appBusiness.enableService')">
              <NSwitch v-model:value="serviceConfigData.enableService" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.servicePhone')">
              <NInput v-model:value="serviceConfigData.servicePhone" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.serviceEmail')">
              <NInput v-model:value="serviceConfigData.serviceEmail" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.serviceWechat')">
              <NInput v-model:value="serviceConfigData.serviceWechat" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.serviceWorkTime')">
              <NInput v-model:value="serviceConfigData.serviceWorkTime" placeholder="9:00-18:00" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.serviceDesc')">
              <NInput v-model:value="serviceConfigData.serviceDesc" type="textarea" :rows="3" class="w-400px" />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="saveServiceConfig">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <!-- 系统后台 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.systemBackend')" name="backend">
        <NCard :bordered="false" size="small">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.systemBackend') }}</span>
          </template>
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.appBusiness.enableBackend')">
              <NSwitch v-model:value="systemBackendData.enableBackend" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.backendName')">
              <NInput v-model:value="systemBackendData.backendName" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.backendUrl')">
              <NInput v-model:value="systemBackendData.backendUrl" class="w-400px" />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="saveSystemBackend">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <!-- 市场管理 -->
      <NTabPane :tab="$t('page.personalSetting.appBusiness.marketConfig')" name="market">
        <NCard :bordered="false" size="small">
          <template #header>
            <span class="text-16px font-500">{{ $t('page.personalSetting.appBusiness.marketConfig') }}</span>
          </template>
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.appBusiness.enableMarket')">
              <NSwitch v-model:value="marketConfigData.enableMarket" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.marketName')">
              <NInput v-model:value="marketConfigData.marketName" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.appBusiness.marketUrl')">
              <NInput v-model:value="marketConfigData.marketUrl" class="w-400px" />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="saveMarketConfig">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>
    </NTabs>
  </NSpin>
</template>
