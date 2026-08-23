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
  NAlert,
  NImage,
  NImageGroup,
  NPopconfirm
} from 'naive-ui';
import { $t } from '@/locales';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';

defineOptions({
  name: 'MobileAppSetting'
});

const loading = ref(false);
const saving = ref(false);

interface TabBarItem {
  id?: string | number;
  isCheck: boolean;
  name: string;
  title: string;
  type: string;
  url: string;
  icon: string;
  iconPreview?: string;
  selectIcon: string;
  selectIconPreview?: string;
}

const tabBarData = reactive({
  list: [
    {
      isCheck: true,
      name: '',
      title: '',
      type: 'router',
      url: '',
      icon: '',
      selectIcon: ''
    }
  ] as TabBarItem[]
});

const typeOptions = [
  { label: '璺敱', value: 'router' },
  { label: 'URL', value: 'url' }
];

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    if (!error && data) {
      if (data.tabBarList && data.tabBarList.length > 0) {
        tabBarData.list = data.tabBarList.map((item: any) => ({
          ...item,
          iconPreview: item.icon ? `/api/file/download?filePath=${item.icon}` : '',
          selectIconPreview: item.selectIcon ? `/api/file/download?filePath=${item.selectIcon}` : ''
        }));
      }
    }
  } finally {
    loading.value = false;
  }
}

function addTabBar() {
  tabBarData.list.push({
    isCheck: true,
    name: '',
    title: '',
    type: 'router',
    url: '',
    icon: '',
    selectIcon: ''
  });
}

function removeTabBar(index: number) {
  tabBarData.list.splice(index, 1);
}

async function handleSave() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({ tabBarList: tabBarData.list });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleUploadIcon(file: File, index: number, field: 'icon' | 'selectIcon') {
  const formData = new FormData();
  formData.append('file', file);
  try {
    const res = await fetch('/api/file/upload', {
      method: 'POST',
      body: formData
    });
    const result = await res.json();
    if (result.code === 0 || result.code === 200) {
      tabBarData.list[index][field] = result.data?.path || result.data?.url || result.data;
      if (field === 'icon') {
        tabBarData.list[index].iconPreview = `/api/file/download?filePath=${tabBarData.list[index].icon}`;
      } else {
        tabBarData.list[index].selectIconPreview = `/api/file/download?filePath=${tabBarData.list[index].selectIcon}`;
      }
      window.$message?.success($t('common.uploadSuccess'));
    }
  } catch {
    window.$message?.error($t('common.uploadFailed'));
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
        <span class="text-16px font-500">{{ $t('page.personalSetting.mobile.tabBarSetting') }}</span>
      </template>
      <NAlert type="info" class="mb-16px">
        {{ $t('page.personalSetting.mobile.tabBarTip') }}
      </NAlert>

      <div
        v-for="(item, index) in tabBarData.list"
        :key="index"
        class="mb-16px p-16px border border-radius-8px"
      >
        <NGrid :cols="6" :x-gap="12" :y-gap="12" class="items-center">
          <NGi class="flex items-center gap-8px">
            <NSwitch v-model:value="item.isCheck" />
            <NInput
              v-model:value="item.name"
              :placeholder="$t('page.personalSetting.mobile.tabName')"
              class="w-100px"
            />
          </NGi>
          <NGi>
            <NInput
              v-model:value="item.title"
              :placeholder="$t('page.personalSetting.mobile.webTitle')"
              class="w-120px"
            />
          </NGi>
          <NGi>
            <NSelect
              v-model:value="item.type"
              :options="typeOptions"
              class="w-100px"
            />
          </NGi>
          <NGi class="col-span-2">
            <NInput
              v-model:value="item.url"
              :placeholder="item.type === 'router' ? $t('page.personalSetting.mobile.routerPlaceholder') : $t('page.personalSetting.mobile.urlPlaceholder')"
              class="w-240px"
            />
          </NGi>
          <NGi class="flex items-center gap-8px">
            <NButton size="small" @click="addTabBar">
              <span class="i-ant-design-plus-outlined" />
            </NButton>
            <NPopconfirm v-if="tabBarData.list.length > 1" @positive-click="removeTabBar(index)">
              <template #trigger>
                <NButton size="small" type="error">
                  <span class="i-ant-design-minus-outlined" />
                </NButton>
              </template>
              {{ $t('common.confirmDelete') }}
            </NPopconfirm>
          </NGi>
        </NGrid>
        <NGrid :cols="4" :x-gap="12" :y-gap="12" class="mt-12px">
          <NGi>
            <div class="flex items-center gap-8px">
              <NInput
                v-model:value="item.icon"
                :placeholder="$t('page.personalSetting.mobile.iconFile')"
                class="w-120px"
              />
              <NImage
                v-if="item.iconPreview"
                :src="item.iconPreview"
                width="24"
                height="24"
                class="border border-radius-4px"
              />
            </div>
          </NGi>
          <NGi>
            <div class="flex items-center gap-8px">
              <NInput
                v-model:value="item.selectIcon"
                :placeholder="$t('page.personalSetting.mobile.selectedIconFile')"
                class="w-120px"
              />
              <NImage
                v-if="item.selectIconPreview"
                :src="item.selectIconPreview"
                width="24"
                height="24"
                class="border border-radius-4px"
              />
            </div>
          </NGi>
        </NGrid>
      </div>

      <NButton type="primary" @click="handleSave" :loading="saving">
        {{ $t('common.save') }}
      </NButton>
    </NCard>
  </NSpin>
</template>
