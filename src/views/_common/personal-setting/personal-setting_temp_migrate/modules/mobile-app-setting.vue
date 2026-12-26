<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NPopconfirm,
  NSpace,
  NSpin,
  NSwitch
} from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
import { getServiceBaseURL } from '@/utils/service';
import { $t } from '@/locales';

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
      // 系统配置为后端动态 JSON，按本页实际消费的 tabBarList 形状在边界收窄
      const config = data as unknown as { tabBarList?: any[] };
      if (config.tabBarList && config.tabBarList.length > 0) {
        tabBarData.list = config.tabBarList.map((item: any) => ({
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

// 20261123-chenweihua：图标上传统一走 /admin/file_upload/direct；
// 旧实现 fetch('/api/file/upload') + 从 result.data.path 取值，该路径后端不存在。
async function handleUploadIcon(file: File, index: number, field: 'icon' | 'selectIcon') {
  try {
    const uploaded = await uploadToHref(file, 'home');
    const href = uploaded.fileHref;
    tabBarData.list[index][field] = href;
    // 预览直接用静态映射地址，不再拼 /api/file/download（该下载接口不接收 fileHref 口径）
    const previewSrc = `${getServiceBaseURL(import.meta.env as unknown as Env.ImportMeta).baseURL}${href}`;
    if (field === 'icon') {
      tabBarData.list[index].iconPreview = previewSrc;
    } else {
      tabBarData.list[index].selectIconPreview = previewSrc;
    }
    window.$message?.success($t('common.uploadSuccess'));
  } catch (e) {
    console.error('[mobile-app-setting] 图标上传失败', e);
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

      <div v-for="(item, index) in tabBarData.list" :key="index" class="border-radius-8px mb-16px border p-16px">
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
            <NSelect v-model:value="item.type" :options="typeOptions" class="w-100px" />
          </NGi>
          <NGi class="col-span-2">
            <NInput
              v-model:value="item.url"
              :placeholder="
                item.type === 'router'
                  ? $t('page.personalSetting.mobile.routerPlaceholder')
                  : $t('page.personalSetting.mobile.urlPlaceholder')
              "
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
                class="border-radius-4px border"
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
                class="border-radius-4px border"
              />
            </div>
          </NGi>
        </NGrid>
      </div>

      <NButton type="primary" :loading="saving" @click="handleSave">
        {{ $t('common.save') }}
      </NButton>
    </NCard>
  </NSpin>
</template>
