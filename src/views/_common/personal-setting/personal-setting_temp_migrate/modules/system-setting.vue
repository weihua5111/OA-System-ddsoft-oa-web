<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue';
import {
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NInputNumber,
  NSwitch,
  NButton,
  NSpace,
  NCard,
  NGrid,
  NGi,
  NColorPicker,
  NAlert,
  NSpin
} from 'naive-ui';
import { $t } from '@/locales';
import { fetchGetSystemConfig, fetchUpdateSystemConfig, fetchGetAppLogo, fetchSaveAppLogo } from '@/service/api/system/personal-setting';

defineOptions({
  name: 'SystemSetting'
});

const loading = ref(false);
const saving = ref(false);
const appLogoLoading = ref(false);

interface SystemConfig {
  id?: string | number;
  systemWidth?: string;
  systemWidthValue?: number;
  indexBackground?: string;
  indexBackgroundValue?: string;
  contentWith?: number;
  contentWithBackground?: string;
  contentWithBackgroundValue?: string;
  isBold?: string;
  labelMode?: string;
  messagPushType?: string;
  messagPushKey?: string;
  messagPushSecret?: string;
  imWebsocketEnabled?: string;
  smsSwitch?: string;
  smsAccount?: string;
  smsPassword?: string;
  smsSignature?: string;
  smsPlatform?: string;
  systemTitle?: string;
  systemTitleIcon?: string;
  previewIp?: string;
  previewPost?: string;
  previewSource?: string;
  websocketUrl?: string;
  autoSave?: number;
}

const systemWidthOptions = [
  { label: '横向全屏', value: '横向全屏' },
  { label: '标准居中', value: '标准居中' }
];

const yesNoOptions = [
  { label: '是', value: '1' },
  { label: '否', value: '0' }
];

const messagePushTypeOptions = [
  { label: '中推', value: '0' },
  { label: '极光', value: '1' }
];

const smsPlatformOptions = [
  { label: '企业版', value: '0' },
  { label: '华为', value: '1' },
  { label: '阿里', value: '2' },
  { label: '腾讯', value: '3' }
];

const terminalOptions = [
  { label: 'PC', value: '0' },
  { label: '手机', value: '1' }
];

const strategyOptions = [
  { label: '每人一次', value: '0' },
  { label: '每人两次', value: '1' }
];

const skipOptions = [
  { label: '能', value: '0' },
  { label: '不能', value: '1' }
];

const formData = reactive<SystemConfig>({
  id: '',
  systemWidth: '横向全屏',
  systemWidthValue: 0,
  isBold: '0',
  labelMode: '0',
  messagPushType: '0',
  imWebsocketEnabled: '1',
  smsSwitch: '0',
  smsPlatform: '0',
  systemTitle: '',
  previewIp: '',
  previewPost: '',
  previewSource: '',
  websocketUrl: '',
  autoSave: 3
});

const appLogo = ref('');

async function loadData() {
  loading.value = true;
  try {
    const [configRes, logoRes] = await Promise.all([
      fetchGetSystemConfig(),
      fetchGetAppLogo()
    ]);

    if (configRes.data) {
      Object.assign(formData, configRes.data);
    }
    if (logoRes.data) {
      appLogo.value = logoRes.data;
    }
  } finally {
    loading.value = false;
  }
}

async function handleSave(field: keyof SystemConfig) {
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

async function handleSaveAppLogo() {
  saving.value = true;
  try {
    const { error } = await fetchSaveAppLogo({ loginIcon: appLogo.value });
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
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.globalStyle') }}</span>
      </template>
      <NGrid :cols="3" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.systemWidth')">
            <NSelect
              v-model:value="formData.systemWidth"
              :options="systemWidthOptions"
              class="w-120px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.fontWeight')">
            <NSelect
              v-model:value="formData.isBold"
              :options="yesNoOptions"
              class="w-120px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.labelMode')">
            <NSelect
              v-model:value="formData.labelMode"
              :options="yesNoOptions"
              class="w-120px"
            />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('labelMode')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.messagePush') }}</span>
      </template>
      <NGrid :cols="3" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.pushType')">
            <NSelect
              v-model:value="formData.messagPushType"
              :options="messagePushTypeOptions"
              class="w-120px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.pushKey')">
            <NInput v-model:value="formData.messagPushKey" class="w-200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.pushSecret')">
            <NInput v-model:value="formData.messagPushSecret" class="w-200px" />
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('messagPushSecret')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.imWebsocket') }}</span>
      </template>
      <NGrid :cols="1" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.enableImWebsocket')">
            <NSwitch
              v-model:value="formData.imWebsocketEnabled"
              checked-value="1"
              unchecked-value="0"
              @update:value="handleSave('imWebsocketEnabled')"
            />
            <NAlert
              v-if="formData.imWebsocketEnabled === '0'"
              type="warning"
              class="ml-16px"
              style="max-width: 400px"
            >
              {{ $t('page.personalSetting.system.imWebsocketDisabledTip') }}
            </NAlert>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.smsNotify') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.enableSms')">
            <NSwitch
              v-model:value="formData.smsSwitch"
              checked-value="1"
              unchecked-value="0"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.smsPlatform')">
            <NSelect
              v-model:value="formData.smsPlatform"
              :options="smsPlatformOptions"
              class="w-120px"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.smsAccount')">
            <NInput v-model:value="formData.smsAccount" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.smsPassword')">
            <NInput v-model:value="formData.smsPassword" type="password" show-password-on="click" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.smsSignature')">
            <NInput v-model:value="formData.smsSignature" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem>
            <NButton type="primary" :loading="saving" @click="handleSave('smsSignature')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.onlinePreview') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.previewIp')">
            <NInput v-model:value="formData.previewIp" class="w-200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.previewPort')">
            <NInput v-model:value="formData.previewPost" class="w-100px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.previewSource')">
            <NInput v-model:value="formData.previewSource" class="w-200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem>
            <NButton type="primary" size="small" @click="handleSave('previewIp')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.websocket') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.wsUrl')">
            <NInput v-model:value="formData.websocketUrl" class="w-200px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.autoSaveInterval')">
            <NInputNumber v-model:value="formData.autoSave" :min="0" class="w-100px" />
            <span class="ml-8px text-gray-500">{{ $t('page.personalSetting.system.seconds') }}</span>
            <NButton type="primary" size="small" class="ml-12px" @click="handleSave('autoSave')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.browserTitle') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.browserTitle')">
            <NInput v-model:value="formData.systemTitle" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem>
            <NButton type="primary" @click="handleSave('systemTitle')">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>

    <NCard :bordered="false" size="small">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.system.appLogo') }}</span>
      </template>
      <NGrid :cols="2" :x-gap="24" :y-gap="16">
        <NGi>
          <NFormItem :label="$t('page.personalSetting.system.loginLogo')">
            <NInput v-model:value="appLogo" class="w-300px" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem>
            <NButton type="primary" :loading="saving" @click="handleSaveAppLogo">
              {{ $t('common.save') }}
            </NButton>
          </NFormItem>
        </NGi>
      </NGrid>
    </NCard>
  </NSpin>
</template>
