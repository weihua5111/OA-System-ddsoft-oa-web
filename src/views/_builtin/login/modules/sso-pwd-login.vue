<script setup lang="ts">
/**
 * 20260325-陈伟华：SSO 密码登录模块
 * 功能：提供 SSO 跳转入口，以及本地账号表单（SSO 失败时的 fallback）
 *
 * 【登录流程】：
 * 1. SSO 跳转模式：用户点击"企业统一登录"，跳转到 SSO Center，登录成功后再跳转回本应用。
 *    回调由父组件 login/index.vue 的 onMounted 处理（统一入口）。
 * 2. SSO API 模式：用户填写本地表单，先尝试调用 SSO API 登录，失败则回退到本地登录。
 *    成功时同时写入 app 本地存储和 SSO 统一存储
 *
 * 【统一登录机制】：
 * 登录成功后，必须同时写入两个存储：
 * - app 本地存储（token）：供本应用路由守卫和 API 请求使用
 * - SSO 统一存储（sso_token）：供其他应用共享登录状态
 */

import { computed, h, reactive, ref } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useAuthStore } from '@/store/modules/auth';
import { useLoginModule } from '@/hooks/common/login-module';
import { ssoLogin as apiSSOLogin } from '@/utils/ssoApi';
import { $t } from '@/locales';
import EulaAgreement from '@/components/EulaAgreement/index.vue';
import { useEulaAgreement } from '@/components/EulaAgreement/useEulaAgreement';

const message = useMessage();
const appStore = useAppStore();
const authStore = useAuthStore();
const { toResetPwd, toRegister } = useLoginModule();
const { agreed: eulaAgreed } = useEulaAgreement();

// 20260324-陈伟华：SSO 密码登录模块
// 功能：添加 SSO 登录入口，本地登录兜底
const formRef = ref<FormInst | null>(null);
const loginLoading = ref(false);
const ssoLoading = ref(false);
const errorMsg = ref('');

const form = reactive({
  username: '',
  password: '',
  rememberMe: false
});

const rules: FormRules = {
  username: { required: true, message: '请输入用户名', trigger: 'blur' },
  password: { required: true, message: '请输入密码', trigger: 'blur' }
};

// 是否启用记住密码
// basicTheme 未在 app store 的 TS 类型中声明（历史运行时挂载字段），按本地结构断言保持原访问链
const isRememberMeEnabled = computed(
  () => (appStore as unknown as { basicTheme: { isRememberMeEnabled: boolean } }).basicTheme.isRememberMeEnabled
);

// 图标组件
const User = () =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'currentColor'
    },
    [
      h('path', {
        d: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'
      })
    ]
  );
const Lock = () =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'currentColor'
    },
    [
      h('path', {
        d: 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z'
      })
    ]
  );
const Key = () =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'currentColor'
    },
    [
      h('path', {
        d: 'M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v4h4v-4h2v-4H12.65zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z'
      })
    ]
  );
const Info = () =>
  h(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: '0 0 24 24',
      fill: 'currentColor'
    },
    [
      h('path', {
        d: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z'
      })
    ]
  );

/**
 * 20260325-陈伟华：SSO 跳转登录
 * 说明：将用户重新定向到 SSO Center，登录成功后会携带 token 回调到本页面
 * 注意：SSO 回调由父组件 login/index.vue 的 onMounted 处理，无需在此组件重复处理
 */
function handleSSOLogin() {
  if (!eulaAgreed.value) {
    message.warning('请先阅读并同意《DDSoft 软件许可及服务协议》后再登录');
    return;
  }
  ssoLoading.value = true;
  errorMsg.value = '';

  try {
    const ssoUrl = import.meta.env.VITE_SSO_URL;
    // 20260325-陈伟华：【强提醒】SSO URL 必须从环境变量读取，禁止硬编码
    if (!ssoUrl) {
      message.error('SSO 服务未配置（VITE_SSO_URL 环境变量缺失）');
      ssoLoading.value = false;
      return;
    }

    // 20260430-修复：保存原始 redirect 参数到 sessionStorage，SSO 回调时恢复
    const currentUrl = new URL(window.location.href);
    const originalRedirect = currentUrl.searchParams.get('redirect');
    if (originalRedirect) {
      sessionStorage.setItem('__sso_original_redirect', originalRedirect);
    }

    const redirectUrl = encodeURIComponent(window.location.href.split('?')[0]);
    const appId = import.meta.env.VITE_APP_ID;

    window.location.href = `${ssoUrl}/login?redirect=${redirectUrl}&appId=${appId}`;
  } catch (error: any) {
    errorMsg.value = 'SSO 服务不可用';
    message.warning('SSO 跳转失败，请使用本地登录');
    ssoLoading.value = false;
  }
}

/**
 * 20260325-陈伟华：本地表单登录
 * 说明：SSO 和本地登录并行尝试，谁先成功用谁
 * 登录成功后同时写入 app 本地存储和 SSO 统一存储
 */
async function handleLogin() {
  if (!eulaAgreed.value) {
    message.warning('请先阅读并同意《DDSoft 软件许可及服务协议》后再登录');
    return;
  }
  if (!formRef.value) return;

  await formRef.value.validate(async valid => {
    if (!valid) return;

    loginLoading.value = true;
    ssoLoading.value = true;
    errorMsg.value = '';

    try {
      // 1. SSO 和本地登录并行尝试
      const [ssoResult, localResult] = await Promise.allSettled([
        // SSO API 登录（5秒超时）
        Promise.race([
          apiSSOLogin(form.username, form.password),
          new Promise<{ success: false; error: string }>((_, reject) =>
            setTimeout(() => reject(new Error('SSO登录超时')), 5000)
          )
        ]),
        // 本地登录（10秒超时）
        Promise.race([
          // 20261013-chenweihua：必须传对象，不能传位置参数。
          // 原写法 `authStore.login(form.username, form.password, form.rememberMe)`
          // 与 store 里 `login(loginForm, redirect = true)` 的签名完全不匹配：
          // loginForm 收到的是字符串 username，redirect 收到的是密码，
          //   第三个参数被丢弃。结果 `{ ...loginForm }` 展开的是字符串下标
          //   （{0:'a',1:'d',...}），username/password 根本没进请求体，
          //   后端拿不到凭据 —— 该模块的本地登录这条路从来就没通过。
          authStore
            .login({
              username: form.username,
              password: form.password,
              // 与 pwd-login 保持同一默认值；store 内也会再兜一层
              tenantId: '000000'
            })
            .then(() => ({ success: true })),
          new Promise<{ success: false; error: string }>((_, reject) =>
            setTimeout(() => reject(new Error('本地登录超时')), 10000)
          )
        ])
      ]);

      // 2. SSO 成功优先
      if (
        ssoResult.status === 'fulfilled' &&
        ssoResult.value.success &&
        (ssoResult.value as any).token &&
        (ssoResult.value as any).user
      ) {
        const result = ssoResult.value as {
          success: true;
          token: string;
          user: any;
        };
        // 保留历史字段名 expires_in（LoginToken 类型声明为 expire_in），仅编译期断言
        const loginToken = {
          access_token: result.token,
          refresh_token: '',
          expires_in: 7200
        } as Api.Auth.LoginToken;
        await authStore.loginByTokenWithUserInfo(loginToken, result.user, 'srjeeping');
        message.success('登录成功（SSO）');
        return;
      }

      // 3. SSO 失败或超时，使用本地登录结果
      if (localResult.status === 'fulfilled' && localResult.value.success) {
        message.success('登录成功（本地）');
        return;
      }

      // 4. 两者都失败，显示错误
      const ssoError =
        ssoResult.status === 'rejected' ? 'SSO登录失败' : (ssoResult.value as any).error || 'SSO登录失败';
      const localError = localResult.status === 'rejected' ? '本地登录失败' : '本地登录失败';

      errorMsg.value = `${ssoError}；${localError}`;
    } catch (error: any) {
      errorMsg.value = error.message || '登录失败';
    } finally {
      loginLoading.value = false;
      ssoLoading.value = false;
    }
  });
}
</script>

<template>
  <NForm ref="formRef" :model="form" :rules="rules" size="large" @keydown.enter="handleLogin">
    <!-- SSO 登录入口（优先） -->
    <div class="sso-section">
      <NButton type="primary" size="large" block :disabled="!eulaAgreed" :loading="ssoLoading" @click="handleSSOLogin">
        <template #icon>
          <NIcon aria-hidden="true">
            <Key />
          </NIcon>
        </template>
        企业统一登录 (SSO)
      </NButton>
      <p class="sso-tip">
        <NIcon size="14" aria-hidden="true"><Info /></NIcon>
        使用企业账号一键登录
      </p>
    </div>

    <!-- 分隔线 -->
    <NDivider>
      <span class="divider-text">或使用本地账号</span>
    </NDivider>

    <!-- 本地登录表单 -->
    <NFormItem path="username">
      <NInput
        v-model:value="form.username"
        placeholder="请输入用户名"
        autocomplete="username"
        @keydown.enter="handleLogin"
      >
        <template #prefix>
          <NIcon aria-hidden="true">
            <User />
          </NIcon>
        </template>
      </NInput>
    </NFormItem>

    <NFormItem path="password">
      <NInput
        v-model:value="form.password"
        type="password"
        placeholder="请输入密码"
        autocomplete="current-password"
        show-password-on="mousedown"
        @keydown.enter="handleLogin"
      >
        <template #prefix>
          <NIcon aria-hidden="true">
            <Lock />
          </NIcon>
        </template>
      </NInput>
    </NFormItem>

    <NFormItem v-if="isRememberMeEnabled">
      <NCheckbox v-model:checked="form.rememberMe">
        {{ $t('page.login.common.rememberMe') }}
      </NCheckbox>
    </NFormItem>

    <!-- 错误提示 -->
    <NAlert v-if="errorMsg" type="error" class="mb-16px" :show-icon="true">
      {{ errorMsg }}
    </NAlert>

    <!-- 20260824-新增：EULA 同意勾选，未勾选不能登录 -->
    <EulaAgreement />

    <NFormItem>
      <NButton type="primary" size="large" block :disabled="!eulaAgreed" :loading="loginLoading" @click="handleLogin">
        {{ $t('page.login.common.loginBtn') }}
      </NButton>
    </NFormItem>

    <div class="flex-y-center justify-between">
      <NButton quaternary size="small" @click="toRegister">{{ $t('page.login.common.register') }}</NButton>
      <NButton quaternary size="small" @click="toResetPwd">{{ $t('page.login.common.forgetPassword') }}</NButton>
    </div>
  </NForm>
</template>

<style scoped>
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
</style>
