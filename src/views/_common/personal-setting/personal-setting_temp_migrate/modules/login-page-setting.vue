<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NColorPicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NImage,
  NImageGroup,
  NInput,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs
} from 'naive-ui';
import { uploadToHref } from '@/service/api/unified-upload';
import { fetchGetSystemConfig, fetchSaveAppLogo, fetchSaveBrowserTitle } from '@/service/api/system/personal-setting';
import { getServiceBaseURL } from '@/utils/service';
import { $t } from '@/locales';

defineOptions({
  name: 'LoginPageSetting'
});

const loading = ref(false);
const saving = ref(false);
const logoUploading = ref(false);

// 登录页样式
const loginStyleData = reactive({
  loginBackgroundColor: '#ffffff',
  loginBackgroundImage: '',
  loginLogo: '',
  loginLogoPreview: '',
  loginTitle: '',
  loginSubtitle: '',
  loginFooterText: '',
  enableRegister: true,
  enableForgotPassword: true,
  enableSocialLogin: false,
  loginPageSkin: 'default', // default | custom | gradient
  customSkinBgColor: '#1890ff',
  customSkinTextColor: '#ffffff'
});

// 登录页背景图
const loginBgData = reactive({
  backgroundImage: '',
  backgroundImagePreview: '',
  backgroundOpacity: 100,
  backgroundRepeat: 'no-repeat', // no-repeat | repeat | repeat-x | repeat-y
  backgroundSize: 'cover', // cover | contain | 100% 100%
  carouselList: [] as any[]
});

// 公司信息
const companyData = reactive({
  companyName: '',
  companyLogo: '',
  companyLogoPreview: '',
  companyWebsite: '',
  companyDesc: ''
});

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetSystemConfig();
    if (!error && data) {
      // 系统配置为后端动态 JSON，按本页消费的登录页字段在边界收窄
      const cfg = data as unknown as Record<string, any>;
      if (cfg.loginBackgroundColor) loginStyleData.loginBackgroundColor = cfg.loginBackgroundColor;
      if (cfg.loginBackgroundImage) {
        loginStyleData.loginBackgroundImage = cfg.loginBackgroundImage;
        loginBgData.backgroundImagePreview = `/api/file/download?filePath=${cfg.loginBackgroundImage}`;
      }
      if (cfg.loginLogo) {
        loginStyleData.loginLogo = cfg.loginLogo;
        loginStyleData.loginLogoPreview = `/api/file/download?filePath=${cfg.loginLogo}`;
      }
      if (cfg.loginTitle) loginStyleData.loginTitle = cfg.loginTitle;
      if (cfg.loginSubtitle) loginStyleData.loginSubtitle = cfg.loginSubtitle;
      if (cfg.loginFooterText) loginStyleData.loginFooterText = cfg.loginFooterText;
      if (cfg.enableRegister !== undefined) loginStyleData.enableRegister = cfg.enableRegister === '1';
      if (cfg.enableForgotPassword !== undefined)
        loginStyleData.enableForgotPassword = cfg.enableForgotPassword === '1';
      if (cfg.enableSocialLogin !== undefined) loginStyleData.enableSocialLogin = cfg.enableSocialLogin === '1';
      if (cfg.loginPageSkin) loginStyleData.loginPageSkin = cfg.loginPageSkin;
      if (cfg.customSkinBgColor) loginStyleData.customSkinBgColor = cfg.customSkinBgColor;
      if (cfg.customSkinTextColor) loginStyleData.customSkinTextColor = cfg.customSkinTextColor;
      if (cfg.companyName) companyData.companyName = cfg.companyName;
      if (cfg.companyLogo) {
        companyData.companyLogo = cfg.companyLogo;
        companyData.companyLogoPreview = `/api/file/download?filePath=${cfg.companyLogo}`;
      }
      if (cfg.companyWebsite) companyData.companyWebsite = cfg.companyWebsite;
      if (cfg.companyDesc) companyData.companyDesc = cfg.companyDesc;
      if (cfg.carouselList) loginBgData.carouselList = cfg.carouselList;
    }
  } finally {
    loading.value = false;
  }
}

async function handleSaveLoginStyle() {
  saving.value = true;
  try {
    const { error } = await fetchSaveBrowserTitle({
      systemTitle: loginStyleData.loginTitle,
      systemTitleIcon: loginStyleData.loginLogo
    } as any);
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

async function handleSaveAppLogo() {
  saving.value = true;
  try {
    const { error } = await fetchSaveAppLogo({ loginIcon: loginStyleData.loginLogo });
    if (!error) window.$message?.success($t('common.saveSuccess'));
  } finally {
    saving.value = false;
  }
}

// 20261123-chenweihua：Logo 上传统一走 /admin/file_upload/direct；
// 旧实现 fetch('/api/file/upload') + result.data.path，该路径后端不存在。
async function handleUploadLogo(file: File, target: 'loginLogo' | 'companyLogo') {
  logoUploading.value = true;
  try {
    const uploaded = await uploadToHref(file, 'home');
    const href = uploaded.fileHref;
    // 预览直接用静态映射地址，不再拼 /api/file/download
    const previewSrc = `${getServiceBaseURL(import.meta.env as unknown as Env.ImportMeta).baseURL}${href}`;
    if (target === 'loginLogo') {
      loginStyleData.loginLogo = href;
      loginStyleData.loginLogoPreview = previewSrc;
    } else {
      companyData.companyLogo = href;
      companyData.companyLogoPreview = previewSrc;
    }
    window.$message?.success($t('common.uploadSuccess'));
  } catch (e) {
    console.error('[login-page-setting] Logo 上传失败', e);
    window.$message?.error($t('common.uploadFailed'));
  } finally {
    logoUploading.value = false;
  }
}

async function handleSaveCompany() {
  saving.value = true;
  try {
    const { error } = await fetchGetSystemConfig();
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
    <NTabs type="line" animated>
      <NTabPane :tab="$t('page.personalSetting.login.style')" name="style">
        <NCard :bordered="false" size="small">
          <NGrid :cols="3" :x-gap="24" :y-gap="16">
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.backgroundColor')">
                <NColorPicker
                  v-model:value="loginStyleData.loginBackgroundColor"
                  :swatches="['#ffffff', '#f0f2f5', '#001529', '#1890ff']"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.skin')">
                <NSelect
                  v-model:value="loginStyleData.loginPageSkin"
                  :options="[
                    { label: $t('page.personalSetting.login.skinDefault'), value: 'default' },
                    { label: $t('page.personalSetting.login.skinCustom'), value: 'custom' },
                    { label: $t('page.personalSetting.login.skinGradient'), value: 'gradient' }
                  ]"
                  class="w-150px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.bgColor')">
                <NColorPicker v-model:value="loginStyleData.customSkinBgColor" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.textColor')">
                <NColorPicker v-model:value="loginStyleData.customSkinTextColor" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.enableRegister')">
                <NSwitch v-model:value="loginStyleData.enableRegister" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.enableForgot')">
                <NSwitch v-model:value="loginStyleData.enableForgotPassword" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.enableSocial')">
                <NSwitch v-model:value="loginStyleData.enableSocialLogin" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.title')">
                <NInput
                  v-model:value="loginStyleData.loginTitle"
                  :placeholder="$t('page.personalSetting.login.titlePlaceholder')"
                  class="w-200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.subtitle')">
                <NInput
                  v-model:value="loginStyleData.loginSubtitle"
                  :placeholder="$t('page.personalSetting.login.subtitlePlaceholder')"
                  class="w-200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.footerText')">
                <NInput
                  v-model:value="loginStyleData.loginFooterText"
                  :placeholder="$t('page.personalSetting.login.footerPlaceholder')"
                  class="w-200px"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem :label="$t('page.personalSetting.login.logo')">
                <NInput
                  v-model:value="loginStyleData.loginLogo"
                  :placeholder="$t('page.personalSetting.login.logoPlaceholder')"
                  class="w-200px"
                />
                <NImage
                  v-if="loginStyleData.loginLogoPreview"
                  :src="loginStyleData.loginLogoPreview"
                  width="40"
                  height="40"
                  class="border-radius-4px ml-8px border"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NButton type="primary" :loading="saving" @click="handleSaveLoginStyle">
                {{ $t('common.save') }}
              </NButton>
            </NGi>
          </NGrid>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.login.background')" name="background">
        <NCard :bordered="false" size="small">
          <NForm :label-width="140" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.login.bgImage')">
              <NInput
                v-model:value="loginBgData.backgroundImage"
                :placeholder="$t('page.personalSetting.login.bgImagePlaceholder')"
                class="w-400px"
              />
              <NImage
                v-if="loginBgData.backgroundImagePreview"
                :src="loginBgData.backgroundImagePreview"
                width="60"
                height="40"
                class="border-radius-4px ml-8px border"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.login.bgRepeat')">
              <NSelect
                v-model:value="loginBgData.backgroundRepeat"
                :options="[
                  { label: $t('page.personalSetting.login.noRepeat'), value: 'no-repeat' },
                  { label: $t('page.personalSetting.login.repeatAll'), value: 'repeat' },
                  { label: $t('page.personalSetting.login.repeatX'), value: 'repeat-x' },
                  { label: $t('page.personalSetting.login.repeatY'), value: 'repeat-y' }
                ]"
                class="w-150px"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.login.bgSize')">
              <NSelect
                v-model:value="loginBgData.backgroundSize"
                :options="[
                  { label: 'Cover', value: 'cover' },
                  { label: 'Contain', value: 'contain' },
                  { label: '100% 100%', value: '100% 100%' }
                ]"
                class="w-150px"
              />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="handleSaveLoginStyle">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <NTabPane :tab="$t('page.personalSetting.login.companyInfo')" name="company">
        <NCard :bordered="false" size="small">
          <NForm :label-width="120" :y-gap="16">
            <NFormItem :label="$t('page.personalSetting.login.companyName')">
              <NInput v-model:value="companyData.companyName" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.login.companyLogo')">
              <NInput v-model:value="companyData.companyLogo" class="w-300px" />
              <NImage
                v-if="companyData.companyLogoPreview"
                :src="companyData.companyLogoPreview"
                width="40"
                height="40"
                class="border-radius-4px ml-8px border"
              />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.login.companyWebsite')">
              <NInput v-model:value="companyData.companyWebsite" class="w-300px" />
            </NFormItem>
            <NFormItem :label="$t('page.personalSetting.login.companyDesc')">
              <NInput v-model:value="companyData.companyDesc" type="textarea" :rows="3" class="w-400px" />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" :loading="saving" @click="handleSaveCompany">
                {{ $t('common.save') }}
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>
    </NTabs>
  </NSpin>
</template>
