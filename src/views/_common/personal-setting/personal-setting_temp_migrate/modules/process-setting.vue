<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NGi, NGrid, NInput, NInputNumber, NSelect, NSpin } from 'naive-ui';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'ProcessSetting'
});

const loading = ref(false);
const saving = ref(false);

const formData = reactive({
  indexWith: 0,
  headWith: 0,
  flowWith: 0,
  formWith: 0,
  publicFileWith: 0,
  relatedDataWith: 0,
  opinionWith: 0,
  plugInWith: 1,
  plugInWithUrl: '',
  plugInWithPost: '',
  plugInWithFileUrl: '',
  perview: 1,
  perviewUrl: '',
  perviewPost: '',
  perviewFileUrl: '',
  appid: '',
  appkey: '',
  downloadHost: '',
  domain: '',
  modifier: '',
  fileServerFlag: false,
  fileServerIp: '',
  fileServerPort: '',
  fileServerRouteOne: '',
  fileServerRouteTwo: '',
  fileServerRouteThree: ''
});

const plugInOptions = [
  { label: 'onlyoffice', value: 1 },
  { label: '专用阅读器', value: 2 },
  { label: 'wps界面', value: 3 },
  { label: 'wps协作', value: 4 }
];

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    if (!error && data) {
      Object.assign(formData, data);
    }
  } finally {
    loading.value = false;
  }
}

async function handleSave(field: string) {
  saving.value = true;
  try {
    const params: Record<string, any> = { id: 1 };
    params[field] = (formData as any)[field];

    const { error } = await fetchUpdateSystemConfig(params);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveAll() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig(formData);
    if (!error) {
      window.$message?.success($t('common.saveSuccess'));
    }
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
        <span class="text-16px font-500">{{ $t('page.personalSetting.process.title') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.indexWith')">
            <NInputNumber v-model:value="formData.indexWith" :min="0" class="w-120px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('indexWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.headWith')">
            <NInputNumber v-model:value="formData.headWith" :min="0" class="w-120px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('headWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.flowWith')">
            <NInputNumber v-model:value="formData.flowWith" :min="0" class="w-120px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('flowWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.formWith')">
            <NInputNumber v-model:value="formData.formWith" :min="0" class="w-120px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('formWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.publicFileWith')">
            <NInputNumber v-model:value="formData.publicFileWith" :min="0" class="w-120px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('publicFileWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.relatedDataWith')">
            <NInputNumber v-model:value="formData.relatedDataWith" :min="0" class="w-120px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('relatedDataWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.opinionWith')">
            <NInputNumber v-model:value="formData.opinionWith" :min="0" class="w-120px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('opinionWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.process.plugIn') }}</span>
      </template>
      <NGrid :cols="1" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.plugInWith')">
            <NSelect v-model:value="formData.plugInWith" :options="plugInOptions" class="w-150px" />
            <NInput
              v-model:value="formData.plugInWithUrl"
              :placeholder="$t('page.personalSetting.process.configUrl')"
              class="ml-12px w-150px"
            />
            <span class="ml-8px">{{ $t('page.personalSetting.process.port') }}</span>
            <NInput v-model:value="formData.plugInWithPost" class="ml-8px w-100px" />
            <span class="ml-8px">{{ $t('page.personalSetting.process.fileSourceUrl') }}</span>
            <NInput v-model:value="formData.plugInWithFileUrl" class="ml-8px w-200px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('plugInWith')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.perview')">
            <NSelect v-model:value="formData.perview" :options="plugInOptions" class="w-150px" />
            <NInput
              v-model:value="formData.perviewUrl"
              :placeholder="$t('page.personalSetting.process.configUrl')"
              class="ml-12px w-150px"
            />
            <span class="ml-8px">{{ $t('page.personalSetting.process.port') }}</span>
            <NInput v-model:value="formData.perviewPost" class="ml-8px w-100px" />
            <span class="ml-8px">{{ $t('page.personalSetting.process.fileSourceUrl') }}</span>
            <NInput v-model:value="formData.perviewFileUrl" class="ml-8px w-200px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('perview')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.process.wpsConfig') }}</span>
      </template>
      <NGrid :cols="5" :x-gap="16" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.appid')">
            <NInput v-model:value="formData.appid" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.appkey')">
            <NInput v-model:value="formData.appkey" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.downloadHost')">
            <NInput v-model:value="formData.downloadHost" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.domain')">
            <NInput v-model:value="formData.domain" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.modifier')">
            <NInput v-model:value="formData.modifier" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('wps')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.process.fileServer') }}</span>
      </template>
      <NGrid :cols="6" :x-gap="16" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.enableFileServer')">
            <NSwitch v-model:value="formData.fileServerFlag" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.fileServerIp')">
            <NInput v-model:value="formData.fileServerIp" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.fileServerPort')">
            <NInput v-model:value="formData.fileServerPort" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.fileServerRouteOne')">
            <NInput v-model:value="formData.fileServerRouteOne" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.fileServerRouteTwo')">
            <NInput v-model:value="formData.fileServerRouteTwo" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.process.fileServerRouteThree')">
            <NInput v-model:value="formData.fileServerRouteThree" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('fileServer')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>
  </NSpin>
</template>
