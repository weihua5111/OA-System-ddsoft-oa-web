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
import type UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({
  name: 'AppConfigSetting'
});

const loading = ref(false);
const saving = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector>>();

// app-config: app页面设置
interface AppPageConfig {
  id?: string | number;
  titleName: string;
  leftCopywriting: string;
  leftUrl: string;
  userinfoSwitch: string;
  userNames: string;
  userList: any[];
  urlSwitch: string;
  homeSwitch: string;
  bottomSwitch: string;
  carouselSwitch: string;
  searchSwitch: string;
  scanSwitch: string;
  serviceSwitch: string;
  serviceSwitchName: string;
  carouselList: any[];
  homeList: any[];
  bottomList: any[];
}

const appPageList = ref<AppPageConfig[]>([]);
const appPageColumns: DataTableColumns<AppPageConfig> = [
  { title: 'ID', key: 'id', align: 'center', width: 80 },
  { title: $t('page.personalSetting.appPage.pageTitle'), key: 'titleName', align: 'center' },
  {
    title: $t('page.personalSetting.appPage.userInfo'),
    key: 'userinfoSwitch',
    align: 'center',
    render: r => (r.userinfoSwitch === '1' ? '✓' : '✗')
  },
  {
    title: $t('page.personalSetting.appPage.carousel'),
    key: 'carouselSwitch',
    align: 'center',
    render: r => (r.carouselSwitch === '1' ? '✓' : '✗')
  },
  {
    title: $t('page.personalSetting.appPage.search'),
    key: 'searchSwitch',
    align: 'center',
    render: r => (r.searchSwitch === '1' ? '✓' : '✗')
  },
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
            onPositiveClick: () => deleteAppPage(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => $t('common.delete') }),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

async function loadData() {
  loading.value = true;
  try {
    const res = await request<any>({ url: '/system/appPage/list', method: 'get' });
    if (res.data) appPageList.value = res.data;
  } catch {
  } finally {
    loading.value = false;
  }
}

function addAppPage() {
  appPageList.value.push({
    titleName: '',
    leftCopywriting: '',
    leftUrl: '',
    userinfoSwitch: '1',
    userNames: '',
    userList: [],
    urlSwitch: '1',
    homeSwitch: '1',
    bottomSwitch: '1',
    carouselSwitch: '1',
    searchSwitch: '1',
    scanSwitch: '1',
    serviceSwitch: '1',
    serviceSwitchName: '',
    carouselList: [],
    homeList: [],
    bottomList: []
  });
}

async function deleteAppPage(row: AppPageConfig) {
  if (row.id) {
    await request({ url: `/system/appPage/delete/${row.id}`, method: 'delete' });
  }
  const idx = appPageList.value.indexOf(row);
  if (idx > -1) appPageList.value.splice(idx, 1);
  window.$message?.success($t('common.deleteSuccess'));
}

async function saveAppPage(row: AppPageConfig) {
  saving.value = true;
  try {
    await request({ url: '/system/appPage/save', method: 'post', data: row });
    window.$message?.success($t('common.saveSuccess'));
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
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <NSpace align="center">
          <span class="text-16px font-500">{{ $t('page.personalSetting.appPage.title') }}</span>
          <NButton size="small" type="primary" @click="addAppPage">
            <span class="i-ant-design-plus-outlined" />
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>
      <NAlert type="info" class="mb-16px">
        {{ $t('page.personalSetting.appPage.tip') }}
      </NAlert>
      <NDataTable
        :columns="appPageColumns"
        :data="appPageList"
        :bordered="false"
        size="small"
        :row-key="(row: AppPageConfig) => row.id || Math.random()"
      />
    </NCard>
  </NSpin>
</template>
