<script setup lang="ts">
/**
 * 20260325-陈伟华：原生密码登录组件
 * 功能：用户名密码登录，支持记住账号、租户选择、验证码
 *
 * 【统一登录机制】：
 * 登录成功后令牌只写入内存单一真源，不再落 localStorage：
 * - access token：内存保存，路由守卫与 API 请求都从这里取
 * - 刷新令牌：后端写入 HttpOnly cookie，刷新页面时静默换发
 * - sso_user / sso_backend / login_type：非凭据信息，供 SSO Center 和其他项目识别登录方式
 */

import { computed, onUnmounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import type { SelectOption } from 'naive-ui';
import { useLoading } from '@sa/hooks';
// 20261112-chenweihua：直引叶子模块，避免 dev 下从全量 barrel 转译 17 条 re-export 链
import { fetchCaptchaCode, fetchTenantList } from '@/service/api/auth';
import { fetchSocialAuthBinding } from '@/service/api/system';
import { useAuthStore } from '@/store/modules/auth';
import { getToken } from '@/store/modules/auth/shared';
import { useRouterPush } from '@/hooks/common/router';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { localStg } from '@/utils/storage';
import { resolveSafeUrl } from '@/utils/safeUrl';
import { saveLoginData } from '@/utils/sso';
import { $t } from '@/locales';
import EulaAgreement from '@/components/EulaAgreement/index.vue';
import { useEulaAgreement } from '@/components/EulaAgreement/useEulaAgreement';

const props = withDefaults(defineProps<Props>(), {
  interactive: true
});

const route = useRoute();

// 「记住我」只保存账号，不再把密码写入 localStorage。
// 原先的 AES 加密密钥随前端产物一起发布，加密对本地读取与 XSS 都不构成真实防护。

/**
 * 20261008-陈伟华
 * 本组件真正消费的配置字段。
 *
 * 不用整个 LoginTemplateConfig 当入参类型：综合设计工具的「登录页面」组件刻意不带
 * 背景图 / 装饰插画 / 主题色 / templateId（那些归画布背景层与全局主题），
 * 传进来必然缺字段。按「实际读到的字段」声明，两种调用方都天然兼容，
 * 也让这份契约一眼能看出表单到底受哪些配置控制。
 */
interface PwdLoginConfig {
  welcomeText?: string;
  systemName?: string;
  usernamePlaceholder?: string;
  passwordPlaceholder?: string;
  rememberMeText?: string;
  forgetPasswordText?: string;
  forgetPasswordLink?: string;
  loginButtonText?: string;
  registerText?: string;
  thirdPartyTitle?: string;
  wechatEnabled?: boolean;
  wechatIcon?: string;
  qqEnabled?: boolean;
  qqIcon?: string;
  weiboEnabled?: boolean;
  weiboIcon?: string;
  // 20261019-chenweihua：第三方按钮文字原为写死（微信/QQ/微博），改为跟随登录页配置
  wechatText?: string;
  qqText?: string;
  weiboText?: string;
}

interface Props {
  loginConfig?: PwdLoginConfig | null;
  hideTitle?: boolean; // 隐藏标题，由外层模板自己控制标题显示
  /**
   * 20261008-陈伟华：是否可交互。
   * 综合设计工具的画布编辑态把这个表单当设计对象渲染，既不该让输入框抢走节点拖拽，
   * 也不该为每个画布实例去后端要验证码与租户列表 —— 那些请求在编辑态纯属浪费。
   * 不传时保持 true，真实登录页行为一字不变。
   */
  interactive?: boolean;
}

defineOptions({
  name: 'PwdLogin'
});

const authStore = useAuthStore();
const { toggleLoginModule } = useRouterPush();
const { formRef, validate } = useNaiveForm();
const { agreed: eulaAgreed } = useEulaAgreement();
const { loading: codeLoading, startLoading: startCodeLoading, endLoading: endCodeLoading } = useLoading();
const { loading: tenantLoading, startLoading: startTenantLoading, endLoading: endTenantLoading } = useLoading();
const {
  loading: localLoginLoading,
  startLoading: startLocalLoginLoading,
  endLoading: endLocalLoginLoading
} = useLoading();

const codeUrl = ref<string>();
const captchaEnabled = ref<boolean>(false);
const registerEnabled = ref<boolean>(false);
const remberMe = ref<boolean>(false);
const captchaExpireIn = ref<number>(0); // 20260511-陈伟华-验证码倒计时（秒）
let captchaTimer: ReturnType<typeof setInterval> | null = null; // 20260511-陈伟华-倒计时定时器

const tenantEnabled = ref<boolean>(false);

const tenantOption = ref<SelectOption[]>([]);

/**
 * 20261127-chenweihua：演示站默认预填管理员账号；口令仅在本地开发构建保留。
 * 生产构建经 import.meta.env.DEV 静态替换并被压缩器死代码消除，避免固定口令随公开产物分发、
 * 触发 clean-dist --strict 门禁；线上演示如需一键登录，改由部署环境注入。
 */
const model: Api.Auth.PwdLoginForm = reactive({
  tenantId: '000000',
  username: 'admin',
  password: import.meta.env.DEV ? 'admin123' : ''
});

type RuleKey = Extract<keyof Api.Auth.PwdLoginForm, 'username' | 'password' | 'code' | 'tenantId'>;

const rules = computed<Record<RuleKey, App.Global.FormRule[]>>(() => {
  // inside computed to make locale reactive, if not apply i18n, you can define it without computed
  const { formRules, createRequiredRule } = useFormRules();

  const loginRules: Record<RuleKey, App.Global.FormRule[]> = {
    username: [...formRules.userName, { required: true }],
    password: [createRequiredRule($t('form.pwd.required'))],
    // 20261012-chenweihua：验证码是否必填跟随后端开关（captchaEnabled 来自 /auth/code）。
    // 后端关闭验证码时若仍恒定必填，用户会被要求输入一个永远不会被校验的码，登录无法通过。
    code: captchaEnabled.value ? [createRequiredRule($t('form.code.required'))] : [],
    tenantId: tenantEnabled.value ? formRules.tenantId : []
  };

  return loginRules;
});

// 20260812-是否显示第三方登录
const hasThirdPartyLogin = computed(() => {
  return props.loginConfig?.wechatEnabled || props.loginConfig?.qqEnabled || props.loginConfig?.weiboEnabled;
});

async function handleFetchTenantList() {
  // 编辑态（画布设计对象）不拉租户列表：拿不到数据也不会渲染租户下拉，白打一次接口
  if (!props.interactive) return;
  startTenantLoading();
  const { data, error } = await fetchTenantList();
  if (error) return;
  tenantEnabled.value = data.tenantEnabled;
  if (data.tenantEnabled) {
    tenantOption.value = data.voList.map(tenant => {
      return {
        label: tenant.companyName,
        value: tenant.tenantId
      };
    });
  }
  endTenantLoading();
}

handleFetchTenantList();

async function handleSubmit() {
  if (!eulaAgreed.value) {
    window.$message?.warning('请先阅读并同意《DDSoft 软件许可及服务协议》后再登录');
    return;
  }
  await validate();
  // 只记住账号，不落盘密码
  if (remberMe.value) {
    const { tenantId, username } = model;
    localStg.set('loginRember', JSON.stringify({ tenantId, username }));
  } else {
    // 否则删除
    localStg.remove('loginRember');
  }
  startLocalLoginLoading();
  try {
    // 20260325-陈伟华：【统一登录】原生登录成功后，同步 token 到 SSO 统一存储
    // 注意：authStore.login() 内部已写入 token 和 refreshToken，此处只补充写入 sso_token
    // 20260609-修复：恢复 redirect 参数，以便登录后跳转到目标页面
    const redirect = route.query?.redirect as string;
    if (redirect) {
      sessionStorage.setItem('__login_redirect', redirect);
    }
    await authStore.login(model);
    // 20260325-陈伟华：【统一登录】登录成功后，同步到 SSO 统一存储
    // authStore.login() 完成后，token 和 userInfo 已在 store 中，直接读取并同步
    const token = getToken();
    const userInfo = authStore.userInfo.user;
    if (token && userInfo) {
      // 20260325-陈伟华：【统一登录】登录成功后，同步到 SSO 统一存储
      // ruoyi-plus-soybean 的 user 字段中 userName/nickName，需映射到 SSO 统一格式
      saveLoginData(
        token,
        {
          userId: String(userInfo.userId || ''),
          username: userInfo.userName || '',
          name: userInfo.nickName || userInfo.userName || '',
          avatar: userInfo.avatar || '',
          roles: authStore.userInfo.roles,
          perms: authStore.userInfo.permissions
        },
        'local'
      );
    }
  } catch (error: any) {
    // 20260511-陈伟华-验证码相关错误（498/499）自动刷新验证码
    const errorCode = error?.response?.data?.code;
    if (errorCode === 498 || errorCode === 499) {
      // 验证码错误或过期，显示友好提示并刷新
      window.$message?.warning(error?.response?.data?.msg || '验证码已失效，请重新输入');
      handleFetchCaptchaCode();
    } else {
      // 其他错误也刷新验证码
      handleFetchCaptchaCode();
    }
  } finally {
    endLocalLoginLoading();
  }
}

async function handleFetchCaptchaCode() {
  // 编辑态（画布设计对象）不取验证码：每个画布实例都拉一次会把后端验证码接口打满
  if (!props.interactive) return;
  // 20260909-陈伟华-验证码刷新时立即释放登录按钮的 loading 状态
  endLocalLoginLoading();
  // 20260511-陈伟华-停止之前的倒计时
  if (captchaTimer) {
    clearInterval(captchaTimer);
    captchaTimer = null;
  }
  startCodeLoading();
  const { data, error } = await fetchCaptchaCode();
  if (!error) {
    // 20261012-chenweihua：改为以后端返回的 captchaEnabled 为准。
    // 原写法是无条件 captchaEnabled.value = true，导致后端 captcha.enable=false
    // （/auth/code 返回 {captchaEnabled:false} 且不下发图片）时，前端仍显示验证码输入框，
    // 用户被要求输入一个永远不会校验的码 —— 配置开关形同虚设。
    // 现在：后端关 → 不显示输入框；后端开 → 正常显示。
    captchaEnabled.value = Boolean(data?.captchaEnabled);
    if (captchaEnabled.value && data.uuid && data.img) {
      model.uuid = data.uuid;
      codeUrl.value = `data:image/gif;base64,${data.img}`;
      // 20260909-陈伟华-刷新验证码时清空验证码输入框和表单验证状态
      model.code = '';
      if (formRef.value) {
        formRef.value.restoreValidation();
      }
      // 20260515-陈伟华-启动倒计时，过期后自动刷新
      captchaExpireIn.value = data.expireIn || 300;
      captchaTimer = setInterval(() => {
        if (captchaExpireIn.value > 0) {
          captchaExpireIn.value--;
        } else {
          // 20260515-陈伟华-倒计时结束，自动刷新验证码
          if (captchaTimer) {
            clearInterval(captchaTimer);
            captchaTimer = null;
          }
          window.$message?.info('验证码已过期，已自动刷新');
          handleFetchCaptchaCode();
        }
      }, 1000);
    }
  }
  endCodeLoading();
}

handleFetchCaptchaCode();

function handleLoginRember() {
  const loginRember = localStg.get('loginRember');
  if (!loginRember) return;
  try {
    remberMe.value = true;
    // 旧数据可能仍带 password 字段，这里只回填账号，密码由用户重新输入
    const { tenantId, username } = JSON.parse(loginRember);
    Object.assign(model, { tenantId, username });
  } catch {
    // 解析失败说明是旧的加密格式，清掉后按未记住处理
    localStg.remove('loginRember');
    remberMe.value = false;
  }
}

handleLoginRember();

// async function handleRegister() {
//   const { data, error } = await fetchGetConfigDetail('sys.account.registerUser');
//   if (error) return;
//   registerEnabled.value = data.configValue === 'true';
// }

// handleRegister();

async function handleSocialLogin(type: Api.System.SocialSource | 'wechat') {
  // 登录页微信按钮历史上发送裸 'wechat'（SocialSource 联合只列了 wechat_open/wechat_mp），
  // 运行时按原值透传，仅在调用 API 的类型边界收窄。
  const { data, error } = await fetchSocialAuthBinding(type as Api.System.SocialSource, model.tenantId);
  if (error) return;
  // 20261114（审计 M4）：后端返回的跳转地址是配置数据，直接赋值 location.href
  // 等价于把开放重定向交给配置者；先过协议白名单。
  const target = resolveSafeUrl(data);
  if (!target) {
    window.$message?.error('第三方登录地址不合法，请联系管理员');
    return;
  }
  window.location.href = target;
}

// 20260511-陈伟华-组件卸载时清理定时器
onUnmounted(() => {
  if (captchaTimer) {
    clearInterval(captchaTimer);
    captchaTimer = null;
  }
});

const formatFloor = (value: number) => {
  return Math.floor(value);
};
</script>

<template>
  <div>
    <div v-if="!props.hideTitle" class="mb-5px text-32px text-black font-600 dark:text-white">
      {{ props.loginConfig?.welcomeText || $t('page.login.pwdLogin.welcomeBack') }}
    </div>
    <div v-if="!props.hideTitle" class="pb-18px text-16px text-#858585">
      {{ props.loginConfig?.systemName || $t('page.login.pwdLogin.inputYourInfo') }}
    </div>
    <NForm
      ref="formRef"
      :model="model"
      :rules="rules"
      size="large"
      :show-label="false"
      @keyup.enter="() => !authStore.loginLoading && handleSubmit()"
    >
      <!-- 20260903-陈伟华-补 autocomplete 提升表单可访问性，租户选择器用 organization -->
      <NFormItem v-if="tenantEnabled" path="tenantId">
        <NSelect
          v-model:value="model.tenantId"
          :placeholder="$t('page.login.common.tenantPlaceholder')"
          :options="tenantOption"
          :loading="tenantLoading"
          autocomplete="organization"
        />
      </NFormItem>
      <NFormItem path="username">
        <NInput
          v-model:value="model.username"
          :placeholder="props.loginConfig?.usernamePlaceholder || $t('page.login.common.userNamePlaceholder')"
          autocomplete="username"
        />
      </NFormItem>
      <NFormItem path="password">
        <NInput
          v-model:value="model.password"
          type="password"
          show-password-on="click"
          :placeholder="props.loginConfig?.passwordPlaceholder || $t('page.login.common.passwordPlaceholder')"
          autocomplete="current-password"
        />
      </NFormItem>
      <!-- 20261012-chenweihua：随 captchaEnabled 显隐，与 rules.code 的必填开关保持一致 -->
      <NFormItem v-if="captchaEnabled" path="code">
        <div class="w-full flex-y-center gap-16px">
          <NInput
            v-model:value="model.code"
            :placeholder="$t('page.login.common.codePlaceholder')"
            autocomplete="off"
          />
          <NSpin :show="codeLoading" :size="28" class="h-42px">
            <NButton :focusable="false" class="login-code h-42px" @click="handleFetchCaptchaCode">
              <img v-if="codeUrl" :src="codeUrl" alt="" />
              <NEmpty v-if="!codeUrl" :show-icon="false" :description="$t('page.login.common.noCaptcha')" />
            </NButton>
          </NSpin>
        </div>
        <!-- 20260511-陈伟华-验证码倒计时显示在图片右侧 -->
        <div v-if="captchaExpireIn > 0" class="captcha-timer">
          <span class="captcha-timer__icon">⏱</span>
          <span class="captcha-timer__text">
            {{ formatFloor(captchaExpireIn / 60) }}:{{ String(captchaExpireIn % 60).padStart(2, '0') }}
          </span>
        </div>
      </NFormItem>
      <NSpace vertical :size="12" class="mb-8px">
        <div class="mx-6px mb-8px flex-y-center justify-between">
          <NCheckbox v-model:checked="remberMe" size="large">
            {{ props.loginConfig?.rememberMeText || $t('page.login.pwdLogin.rememberMe') }}
          </NCheckbox>
          <NA
            type="primary"
            class="text-18px"
            :href="props.loginConfig?.forgetPasswordLink || undefined"
            @click="!props.loginConfig?.forgetPasswordLink && toggleLoginModule('reset-pwd')"
          >
            {{ props.loginConfig?.forgetPasswordText || $t('page.login.pwdLogin.forgetPassword') }}
          </NA>
        </div>
        <!-- 20260824-新增：EULA 同意勾选，未勾选不能登录 -->
        <EulaAgreement />
        <NButton
          type="primary"
          size="large"
          block
          :disabled="!eulaAgreed"
          :loading="localLoginLoading"
          @click="handleSubmit"
        >
          {{ props.loginConfig?.loginButtonText || $t('common.login') }}
        </NButton>
        <NButton v-if="registerEnabled" size="large" block @click="toggleLoginModule('register')">
          {{ props.loginConfig?.registerText || $t('page.login.common.register') }}
        </NButton>
      </NSpace>
    </NForm>

    <NDivider v-if="hasThirdPartyLogin">
      <div class="color-#858585">
        {{ props.loginConfig?.thirdPartyTitle || $t('page.login.pwdLogin.otherAccountLogin') }}
      </div>
    </NDivider>

    <div v-if="hasThirdPartyLogin" class="w-full flex-y-center gap-16px">
      <NButton v-if="props.loginConfig?.wechatEnabled" class="flex-1" @click="handleSocialLogin('wechat')">
        <template #icon>
          <NIcon v-if="props.loginConfig?.wechatIcon" aria-hidden="true">
            <img :src="props.loginConfig.wechatIcon" alt="WeChat" style="width: 20px; height: 20px" />
          </NIcon>
          <NIcon v-else aria-hidden="true"><i class="i-mdi-wechat" /></NIcon>
        </template>
        <span class="ml-6px">{{ props.loginConfig?.wechatText || $t('page.login.pwdLogin.wechatLogin') }}</span>
      </NButton>
      <NButton v-if="props.loginConfig?.qqEnabled" class="flex-1" @click="handleSocialLogin('qq')">
        <template #icon>
          <NIcon v-if="props.loginConfig?.qqIcon" aria-hidden="true">
            <img :src="props.loginConfig.qqIcon" alt="QQ" style="width: 20px; height: 20px" />
          </NIcon>
          <NIcon v-else aria-hidden="true"><i class="i-mdi-qqchat" /></NIcon>
        </template>
        <span class="ml-6px">{{ props.loginConfig?.qqText || $t('page.login.pwdLogin.qqLogin') }}</span>
      </NButton>
      <NButton v-if="props.loginConfig?.weiboEnabled" class="flex-1" @click="handleSocialLogin('weibo')">
        <template #icon>
          <NIcon v-if="props.loginConfig?.weiboIcon" aria-hidden="true">
            <img :src="props.loginConfig.weiboIcon" alt="Weibo" style="width: 20px; height: 20px" />
          </NIcon>
          <NIcon v-else aria-hidden="true"><i class="i-mdi-sina-weibo" /></NIcon>
        </template>
        <span class="ml-6px">{{ props.loginConfig?.weiboText || $t('page.login.pwdLogin.weiboLogin') }}</span>
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.login-code {
  &.n-button {
    --n-padding: 0 12px !important;
    background-color: #c0c0c0;
  }

  img {
    height: 42px;
  }
}

.captcha-timer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 42px;
  padding: 0 10px;
  background: rgba(255, 255, 255, 0.85);
  border-radius: 6px;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-2);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  margin-left: 6px;
  min-width: 80px;

  &__icon {
    font-size: 13px;
    opacity: 0.7;
  }

  &__text {
    font-variant-numeric: tabular-nums;
  }
}

:deep(.dark) .captcha-timer {
  background: rgba(255, 255, 255, 0.12);
  color: #b0b0b0;

  &__icon {
    opacity: 0.8;
  }
}

:deep(.n-base-selection),
:deep(.n-input) {
  --n-height: 42px !important;
  --n-font-size: 16px !important;
  --n-border-radius: 8px !important;
}

:deep(.n-base-selection-label) {
  padding: 0 6px !important;
}

:deep(.n-checkbox) {
  --n-size: 18px !important;
  --n-font-size: 16px !important;
}

:deep(.n-button) {
  --n-height: 42px !important;
  --n-font-size: 18px !important;
  --n-border-radius: 8px !important;
}

:deep(.n-divider) {
  --n-font-size: 16px !important;
  --n-font-weight: 400 !important;
}
</style>
