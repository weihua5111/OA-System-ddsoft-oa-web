<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import { useMessage } from 'naive-ui';
import { saveLoginData } from '@/utils/sso';
import { ssoLogin as apiSSOLogin } from '@/utils/ssoApi';
import { createSsoState } from '@/utils/auth/ssoState';

const emit = defineEmits<{
  (e: 'success'): void;
}>();

const message = useMessage();

// ==================== 状态 ====================
const ssoLoading = ref(false);
const localLoading = ref(false);
const errorMsg = ref('');
const formRef = ref();
const form = reactive({
  username: '',
  password: ''
});

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
};

// ==================== 图标组件 ====================
const User = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'currentColor' }, [
    h('path', {
      d: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4 1.79-4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'
    })
  ]);
const Lock = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'currentColor' }, [
    h('path', {
      d: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z'
    })
  ]);
const Key = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'currentColor' }, [
    h('path', {
      d: 'M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z'
    })
  ]);
const Info = () =>
  h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'currentColor' }, [
    h('path', { d: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z' })
  ]);

// ==================== SSO 登录 (优先) ====================
function handleSSOLogin() {
  ssoLoading.value = true;
  errorMsg.value = '';

  try {
    const redirectUrl = encodeURIComponent(window.location.href);
    // 20261114（审计 M7）：生产不再回落到明文 http://localhost:9000；
    // 未配置 SSO 地址时直接报错，由部署方显式提供 https 地址。
    const configured = import.meta.env.VITE_SSO_URL?.trim();
    const ssoUrl = configured || (import.meta.env.DEV ? 'http://localhost:9000' : '');
    if (!ssoUrl) {
      throw new Error('VITE_SSO_URL 未配置');
    }
    // 20261114（审计 B5）：SSO 跳转必须携带 state，回调侧 verifySsoState 强制校验
    const state = createSsoState();
    const appId = encodeURIComponent(import.meta.env.VITE_APP_ID || 'ruoyi-plus-soybean');

    window.location.href = `${ssoUrl.replace(/\/$/, '')}/login?redirect=${redirectUrl}&appId=${appId}&state=${encodeURIComponent(state)}`;
  } catch (error: any) {
    errorMsg.value = 'SSO 服务不可用，请使用本地登录';
    message.warning('SSO 跳转失败，已切换到本地登录');
  } finally {
    ssoLoading.value = false;
  }
}

// ==================== 本地登录 (兜底) ====================
async function handleLocalLogin() {
  if (!formRef.value) return;

  await formRef.value.validate(async valid => {
    if (!valid) return;

    localLoading.value = true;
    errorMsg.value = '';

    try {
      const result = await apiSSOLogin(form.username, form.password);

      if (result.success && result.token && result.user) {
        saveLoginData(result.token, result.user, 'local');

        message.success('登录成功');
        emit('success');
      } else {
        errorMsg.value = result.error || '登录失败';
      }
    } catch (error: any) {
      errorMsg.value = error.message || '登录失败，请检查网络';
    } finally {
      localLoading.value = false;
    }
  });
}

// ==================== SSO 回调处理 ====================
function handleSSOCallback(): boolean {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  const error = params.get('error');
  const userStr = params.get('user');

  if (error) {
    errorMsg.value = `SSO 登录失败: ${decodeURIComponent(error)}`;
    message.error('SSO 登录失败，请使用本地登录');
    return false;
  }

  if (token) {
    let user = null;
    if (userStr) {
      try {
        user = JSON.parse(decodeURIComponent(userStr));
      } catch {
        // 忽略
      }
    }

    if (user) {
      saveLoginData(token, user, 'sso');
      message.success('SSO 登录成功');
      emit('success');
    }

    window.history.replaceState({}, document.title, window.location.pathname);
    return true;
  }

  return false;
}

defineExpose({ handleSSOCallback });
</script>

<template>
  <NCard class="uni-login-card" :bordered="false">
    <!-- SSO 登录区域 (优先) -->
    <div class="sso-section">
      <NButton type="primary" size="large" block :loading="ssoLoading" @click="handleSSOLogin">
        <template #icon>
          <NIcon aria-hidden="true"><Key /></NIcon>
        </template>
        事业统一登录 (SSO)
      </NButton>
      <p class="sso-tip">
        <NIcon size="14" aria-hidden="true"><Info /></NIcon>
        使用事业账号一键登录
      </p>
    </div>

    <!-- 分隔线 -->
    <NDivider>
      <span class="divider-text">或使用本地账号登录</span>
    </NDivider>

    <!-- 本地登录表单 (兜底) -->
    <div class="local-section">
      <NForm ref="formRef" :model="form" :rules="rules" size="large">
        <NFormItem path="username">
          <NInput v-model:value="form.username" placeholder="请输入用户名" @keydown.enter="handleLocalLogin">
            <template #prefix>
              <NIcon aria-hidden="true"><User /></NIcon>
            </template>
          </NInput>
        </NFormItem>

        <NFormItem path="password">
          <NInput
            v-model:value="form.password"
            type="password"
            placeholder="请输入密码"
            show-password-on="mousedown"
            @keydown.enter="handleLocalLogin"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><Lock /></NIcon>
            </template>
          </NInput>
        </NFormItem>

        <NFormItem>
          <NButton type="primary" :loading="localLoading" block @click="handleLocalLogin">本地登录</NButton>
        </NFormItem>
      </NForm>
    </div>

    <!-- 错误提示 -->
    <NAlert v-if="errorMsg" type="error" class="error-alert" :show-icon="true">
      {{ errorMsg }}
    </NAlert>
  </NCard>
</template>

<style scoped>
.uni-login-card {
  width: 100%;
  max-width: 400px;
  border-radius: 12px;
}

.sso-section {
  text-align: center;
  margin-bottom: 16px;
}

.sso-tip {
  color: var(--text-3);
  font-size: 12px;
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
}

.divider-text {
  color: var(--text-4);
  font-size: 12px;
}

.local-section {
  margin-top: 10px;
}

.error-alert {
  margin-top: 16px;
}
</style>
