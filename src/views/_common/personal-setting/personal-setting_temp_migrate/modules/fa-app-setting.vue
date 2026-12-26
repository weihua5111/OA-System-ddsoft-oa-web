<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
import { $t } from '@/locales';

defineOptions({
  name: 'FaAppSetting'
});

const loading = ref(false);
const saving = ref(false);

// fa-app设置 - TabBar/轮播/快捷方式配置
interface FaAppItem {
  id?: string | number;
  effectPage: any[];
  value?: string;
  carouselName?: string;
  sort?: number;
  icon?: string;
  iconPreview?: string;
  title?: string;
  url?: string;
  urlType?: string;
  appName?: string;
}

const carouselList = ref<FaAppItem[]>([]);
const quickAccessList = ref<FaAppItem[]>([]);
const tabBarList = ref<FaAppItem[]>([]);

const carouselColumns: DataTableColumns<FaAppItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.faApp.effectPages'), key: 'effectPage', align: 'center' },
  { title: $t('page.personalSetting.faApp.carousel'), key: 'carouselName', align: 'center' },
  { title: $t('page.personalSetting.faApp.sort'), key: 'sort', align: 'center', width: 100 },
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
            onPositiveClick: () => deleteItem(carouselList.value, row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

const quickAccessColumns: DataTableColumns<FaAppItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  {
    title: $t('page.personalSetting.faApp.icon'),
    key: 'icon',
    align: 'center',
    render: r => (r.iconPreview ? h(NImage, { src: r.iconPreview, width: 32, height: 32 }) : '-')
  },
  { title: $t('page.personalSetting.faApp.title'), key: 'title', align: 'center' },
  { title: $t('page.personalSetting.faApp.urlType'), key: 'urlType', align: 'center' },
  { title: $t('page.personalSetting.faApp.appName'), key: 'appName', align: 'center' },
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
            onPositiveClick: () => deleteItem(quickAccessList.value, row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

const tabBarColumns: DataTableColumns<FaAppItem> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  {
    title: $t('page.personalSetting.faApp.icon'),
    key: 'icon',
    align: 'center',
    render: r => (r.iconPreview ? h(NImage, { src: r.iconPreview, width: 24, height: 24 }) : '-')
  },
  { title: $t('page.personalSetting.faApp.title'), key: 'title', align: 'center' },
  { title: $t('page.personalSetting.faApp.url'), key: 'url', align: 'center', ellipsis: true },
  { title: $t('page.personalSetting.faApp.sort'), key: 'sort', align: 'center', width: 100 },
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
            onPositiveClick: () => deleteItem(tabBarList.value, row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

const pageOptions = [
  { label: '个人主页', value: 'personalHome' },
  { label: '应用列表', value: 'appList' },
  { label: '消息', value: 'message' },
  { label: '通讯录', value: 'address' },
  { label: '我的', value: 'mine' }
];

async function loadData() {
  loading.value = true;
  try {
    const [carouselRes, quickRes, tabBarRes] = await Promise.all([
      request<any>({ url: '/system/faApp/carousel/list', method: 'get' }),
      request<any>({ url: '/system/faApp/quick/list', method: 'get' }),
      request<any>({ url: '/system/faApp/tabBar/list', method: 'get' })
    ]);
    if (carouselRes.data)
      carouselList.value = carouselRes.data.map((c: any) => ({
        ...c,
        iconPreview: c.icon ? `/api/file/download?filePath=${c.icon}` : undefined
      }));
    if (quickRes.data)
      quickAccessList.value = quickRes.data.map((q: any) => ({
        ...q,
        iconPreview: q.icon ? `/api/file/download?filePath=${q.icon}` : undefined
      }));
    if (tabBarRes.data)
      tabBarList.value = tabBarRes.data.map((t: any) => ({
        ...t,
        iconPreview: t.icon ? `/api/file/download?filePath=${t.icon}` : undefined
      }));
  } catch {
  } finally {
    loading.value = false;
  }
}

function deleteItem(list: any[], row: any) {
  const idx = list.indexOf(row);
  if (idx > -1) list.splice(idx, 1);
  if (row.id) request({ url: `/system/faApp/delete/${row.id}`, method: 'delete' });
  window.$message?.success($t('common.deleteSuccess'));
}

function addCarousel() {
  carouselList.value.push({ effectPage: [], sort: carouselList.value.length + 1 });
}

function addQuickAccess() {
  quickAccessList.value.push({ effectPage: [], urlType: 'router' });
}

function addTabBar() {
  tabBarList.value.push({ effectPage: [], urlType: 'router', sort: tabBarList.value.length + 1 });
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NSpin :show="loading">
    <!-- 轮播设置 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <NSpace align="center">
          <span class="text-16px font-500">{{ $t('page.personalSetting.faApp.carouselSetting') }}</span>
          <NButton size="small" type="primary" @click="addCarousel">
            <span class="i-ant-design-plus-outlined" />
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>
      <NAlert type="info" class="mb-16px">
        {{ $t('page.personalSetting.faApp.carouselTip') }}
      </NAlert>
      <NDataTable :columns="carouselColumns" :data="carouselList" :bordered="false" size="small" />
    </NCard>

    <!-- 快捷方式 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <NSpace align="center">
          <span class="text-16px font-500">{{ $t('page.personalSetting.faApp.quickAccess') }}</span>
          <NButton size="small" type="primary" @click="addQuickAccess">
            <span class="i-ant-design-plus-outlined" />
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>
      <NDataTable :columns="quickAccessColumns" :data="quickAccessList" :bordered="false" size="small" />
    </NCard>

    <!-- TabBar设置 -->
    <NCard :bordered="false" size="small">
      <template #header>
        <NSpace align="center">
          <span class="text-16px font-500">{{ $t('page.personalSetting.faApp.tabBarSetting') }}</span>
          <NButton size="small" type="primary" @click="addTabBar">
            <span class="i-ant-design-plus-outlined" />
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>
      <NDataTable :columns="tabBarColumns" :data="tabBarList" :bordered="false" size="small" />
    </NCard>
  </NSpin>
</template>
