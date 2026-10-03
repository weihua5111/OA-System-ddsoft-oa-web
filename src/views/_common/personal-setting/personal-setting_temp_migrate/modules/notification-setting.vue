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
  NInput,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs
} from 'naive-ui';
import { fetchGetSystemConfig, fetchUpdateSystemConfig } from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

defineOptions({
  name: 'NotificationSetting'
});

const loading = ref(false);
const saving = ref(false);

// PC桌面端通知
const pcNotifyData = reactive({
  enableDesktopNotify: true,
  enableSoundNotify: true,
  enableBadgeNotify: true,
  enableEmailNotify: false,
  emailNotifyUsers: '',
  emailNotifyInterval: 30,
  enableSmsNotify: false,
  smsNotifyPhones: '',
  notifyFilterKeywords: '',
  notifySilenceHours: '',
  enableDndMode: false
});

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    if (!error && data) {
      if (data.enableDesktopNotify !== undefined) pcNotifyData.enableDesktopNotify = data.enableDesktopNotify === '1';
      if (data.enableSoundNotify !== undefined) pcNotifyData.enableSoundNotify = data.enableSoundNotify === '1';
      if (data.enableBadgeNotify !== undefined) pcNotifyData.enableBadgeNotify = data.enableBadgeNotify === '1';
      if (data.enableEmailNotify !== undefined) pcNotifyData.enableEmailNotify = data.enableEmailNotify === '1';
      if (data.emailNotifyUsers) pcNotifyData.emailNotifyUsers = data.emailNotifyUsers;
      if (data.emailNotifyInterval) pcNotifyData.emailNotifyInterval = Number(data.emailNotifyInterval);
      if (data.enableSmsNotify !== undefined) pcNotifyData.enableSmsNotify = data.enableSmsNotify === '1';
      if (data.smsNotifyPhones) pcNotifyData.smsNotifyPhones = data.smsNotifyPhones;
      if (data.notifyFilterKeywords) pcNotifyData.notifyFilterKeywords = data.notifyFilterKeywords;
      if (data.notifySilenceHours) pcNotifyData.notifySilenceHours = data.notifySilenceHours;
      if (data.enableDndMode !== undefined) pcNotifyData.enableDndMode = data.enableDndMode === '1';
    }
  } finally {
    loading.value = false;
  }
}

async function handleSave() {
  saving.value = true;
  try {
    const { error } = await fetchUpdateSystemConfig({
      enableDesktopNotify: pcNotifyData.enableDesktopNotify ? '1' : '0',
      enableSoundNotify: pcNotifyData.enableSoundNotify ? '1' : '0',
      enableBadgeNotify: pcNotifyData.enableBadgeNotify ? '1' : '0',
      enableEmailNotify: pcNotifyData.enableEmailNotify ? '1' : '0',
      emailNotifyUsers: pcNotifyData.emailNotifyUsers,
      emailNotifyInterval: pcNotifyData.emailNotifyInterval,
      enableSmsNotify: pcNotifyData.enableSmsNotify ? '1' : '0',
      smsNotifyPhones: pcNotifyData.smsNotifyPhones,
      notifyFilterKeywords: pcNotifyData.notifyFilterKeywords,
      notifySilenceHours: pcNotifyData.notifySilenceHours,
      enableDndMode: pcNotifyData.enableDndMode ? '1' : '0'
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
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.notification.pcDesktopNotify') }}</span>
      </template>
      <NAlert type="info" class="mb-16px">
        {{ $t('page.personalSetting.notification.pcNotifyTip') }}
      </NAlert>

      <NForm :label-width="160" :y-gap="16">
        <NFormItem :label="$t('page.personalSetting.notification.enableDesktop')">
          <NSwitch v-model:value="pcNotifyData.enableDesktopNotify" />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.notification.enableSound')">
          <NSwitch v-model:value="pcNotifyData.enableSoundNotify" />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.notification.enableBadge')">
          <NSwitch v-model:value="pcNotifyData.enableBadgeNotify" />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.notification.enableEmail')">
          <NSwitch v-model:value="pcNotifyData.enableEmailNotify" />
        </NFormItem>
        <NFormItem v-if="pcNotifyData.enableEmailNotify" :label="$t('page.personalSetting.notification.emailUsers')">
          <NInput
            v-model:value="pcNotifyData.emailNotifyUsers"
            :placeholder="$t('page.personalSetting.notification.emailUsersPlaceholder')"
            class="w-400px"
          />
        </NFormItem>
        <NFormItem v-if="pcNotifyData.enableEmailNotify" :label="$t('page.personalSetting.notification.emailInterval')">
          <NInput v-model:value="pcNotifyData.emailNotifyInterval" type="number" class="w-100px" />
          <span class="ml-8px">{{ $t('page.personalSetting.notification.minutes') }}</span>
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.notification.enableSms')">
          <NSwitch v-model:value="pcNotifyData.enableSmsNotify" />
        </NFormItem>
        <NFormItem v-if="pcNotifyData.enableSmsNotify" :label="$t('page.personalSetting.notification.smsPhones')">
          <NInput
            v-model:value="pcNotifyData.smsNotifyPhones"
            :placeholder="$t('page.personalSetting.notification.smsPhonesPlaceholder')"
            class="w-400px"
          />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.notification.filterKeywords')">
          <NInput
            v-model:value="pcNotifyData.notifyFilterKeywords"
            :placeholder="$t('page.personalSetting.notification.filterKeywordsPlaceholder')"
            class="w-400px"
          />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.notification.silenceHours')">
          <NInput
            v-model:value="pcNotifyData.notifySilenceHours"
            :placeholder="$t('page.personalSetting.notification.silenceHoursPlaceholder')"
            class="w-300px"
          />
        </NFormItem>
        <NFormItem :label="$t('page.personalSetting.notification.enableDnd')">
          <NSwitch v-model:value="pcNotifyData.enableDndMode" />
        </NFormItem>
        <NFormItem>
          <NButton type="primary" :loading="saving" @click="handleSave">
            {{ $t('common.save') }}
          </NButton>
        </NFormItem>
      </NForm>
    </NCard>
  </NSpin>
</template>
