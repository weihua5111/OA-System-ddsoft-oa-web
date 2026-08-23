<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NTabs,
  NTabPane,
  NInput,
  NButton,
  NSpace,
  NCheckbox,
  NInputGroup,
  useMessage
} from 'naive-ui';
import { fetchGetSystemConfig } from '@/service/api/app-admin';
import { $t } from '@/locales';
import { useAuth } from '@/hooks/business/auth';

defineOptions({
  name: 'AppSystemLogin'
});

const { isLogin, login } = useAuth();
const message = useMessage();

const loading = ref(false);
const config = reactive({
  accountFlag: '1',
  mobileFlag: '1',
  wxLogin: 1,
  sort: 0
});

const formData = reactive({
  username: '',
  password: '',
  mobile: '',
  captcha: ''
});

const loginBtn = ref(false);
const smsSendBtn = ref(false);
const time = ref(60);
const checkPassword = ref(false);

async function loadConfig() {
  try {
    const res = await fetchGetSystemConfig({});
    if (res.data) {
      Object.assign(config, res.data);
    }
  } catch {
    message.error($t('common.getDataError'));
  }
}

async function handleSubmit() {
  if (!formData.username || !formData.password) {
    message.warning($t('page.appAdmin.pleaseEnterAccountAndPassword'));
    return;
  }

  loginBtn.value = true;
  try {
    await login({
      userInfo: {
        username: formData.username,
        password: formData.password
      },
      key: 1
    });
    message.success($t('common.loginSuccess'));
  } catch (error) {
    message.error($t('common.loginFailed'));
  } finally {
    loginBtn.value = false;
  }
}

async function getCaptcha() {
  if (!formData.mobile) {
    message.warning($t('page.appAdmin.pleaseEnterPhone'));
    return;
  }

  smsSendBtn.value = true;
  const interval = setInterval(() => {
    if (time.value <= 0) {
      time.value = 60;
      smsSendBtn.value = false;
      clearInterval(interval);
    }
    time.value--;
  }, 1000);
}

onMounted(() => {
  loadConfig();
});
</script>

<template>
  <div class="login-container">
    <div class="login-box">
      <div class="login-header">
        <h2>{{ $t('page.appAdmin.systemLogin') }}</h2>
      </div>
      <NCard class="login-card">
        <NTabs type="line" animated>
          <NTabPane v-if="config.accountFlag === '1'" name="account" :tab="$t('page.appAdmin.accountLogin')">
            <NForm :model="formData" label-placement="left" label-width="80">
              <NFormItem :label="$t('page.appAdmin.account')">
                <NInput v-model:value="formData.username" :placeholder="$t('page.appAdmin.accountPlaceholder')" />
              </NFormItem>
              <NFormItem :label="$t('page.appAdmin.password')">
                <NInput
                  v-model:value="formData.password"
                  type="password"
                  :placeholder="$t('page.appAdmin.passwordPlaceholder')"
                  show-password-on="mousedown"
                />
              </NFormItem>
              <NFormItem>
                <NSpace justify="space-between" class="w-full">
                  <NCheckbox v-model:checked="checkPassword">{{ $t('page.appAdmin.rememberPassword') }}</NCheckbox>
                  <a href="#">{{ $t('page.appAdmin.forgotPassword') }}?</a>
                </NSpace>
              </NFormItem>
              <NFormItem>
                <NButton type="primary" :loading="loginBtn" block @click="handleSubmit">
                  {{ $t('common.login') }}
                </NButton>
              </NFormItem>
            </NForm>
          </NTabPane>

          <NTabPane v-if="config.mobileFlag === '1'" name="mobile" :tab="$t('page.appAdmin.phoneLogin')">
            <NForm :model="formData" label-placement="left" label-width="80">
              <NFormItem :label="$t('page.appAdmin.phone')">
                <NInput v-model:value="formData.mobile" :placeholder="$t('page.appAdmin.phonePlaceholder')" />
              </NFormItem>
              <NFormItem :label="$t('page.appAdmin.captcha')">
                <NInputGroup>
                  <NInput v-model:value="formData.captcha" :placeholder="$t('page.appAdmin.captchaPlaceholder')" />
                  <NButton :disabled="smsSendBtn" @click="getCaptcha">
                    {{ smsSendBtn ? `${time}s` : $t('page.appAdmin.getCaptcha') }}
                  </NButton>
                </NInputGroup>
              </NFormItem>
              <NFormItem>
                <NButton type="primary" :loading="loginBtn" block @click="handleSubmit">
                  {{ $t('common.login') }}
                </NButton>
              </NFormItem>
            </NForm>
          </NTabPane>
        </NTabs>
      </NCard>
    </div>
  </div>
</template>

<style scoped lang="scss">
.login-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.login-box {
  width: 400px;
}

.login-header {
  text-align: center;
  margin-bottom: 24px;
  h2 {
    color: #fff;
    font-size: 28px;
  }
}

.login-card {
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
}

.w-full {
  width: 100%;
}
</style>
