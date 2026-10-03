<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NGi, NGrid, NInput, NSpin } from 'naive-ui';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'UrlSetting'
});

const loading = ref(false);
const saving = ref(false);

const formData = reactive({
  plugInWithUrl: '',
  plugInWithPost: '',
  perviewUrl: '',
  perviewPost: ''
});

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

async function handleSave() {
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
    <NCard :bordered="false" size="small">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.url.title') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.url.plugInUrl')">
            <NInput v-model:value="formData.plugInWithUrl" class="w-300px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.url.plugInPort')">
            <NInput v-model:value="formData.plugInWithPost" class="w-120px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.url.perviewUrl')">
            <NInput v-model:value="formData.perviewUrl" class="w-300px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.url.perviewPort')">
            <NInput v-model:value="formData.perviewPost" class="w-120px" />
          </NFormItem>
        </NGi>
      </NGrid>
      <div class="mt-16px">
        <NButton type="primary" :loading="saving" @click="handleSave">
          {{ $t('common.save') }}
        </NButton>
      </div>
    </NCard>
  </NSpin>
</template>
