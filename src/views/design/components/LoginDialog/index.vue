<script lang="ts" setup>
import { computed, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { ElMessage, type FormRules } from 'element-plus';
import { Lock, Message } from '@element-plus/icons-vue';
import { oauthLogin, oauthTokenGithub, oauthWechat } from '@/views/design/api/oauth';
import type { OauthVerifyData, UserResult } from '@/views/design/api/oauth/types';
import { useUserStore } from '@/views/design/store';
import { useAuthStore } from '@/views/design/store/modules/auth';
import { isMobile } from '@/views/design/utils/common';
import { getDesignLoginUserPayload, isDesignLoginApiSuccess } from '@/views/design/utils/loginCompat'; // 20260326-陈伟华-与 App.vue 公用 RuoYi/旧tr 登录成功判定与劫持提参
import { localStorage } from '@/views/design/utils/storage';

const props = defineProps({
  visible: {
    type: Boolean,
    required: true
  },
  targetRoute: {
    type: String,
    default: ''
  }
});
const emit = defineEmits<{
  (event: 'close', payload: boolean): void;
  // 20260321-Claude-自动登录成功时通知父组件  (event: 'login-success'): void
}>();
const dialogVisible = ref(false);
const dialogWidth = computed(() => (isMobile() ? '75%' : '35%'));
// 20260310-陈伟华-检测是否是开发环境
const isDevelopment = computed(() => import.meta.env.DEV || import.meta.env.MODE === 'development');
const qrcode = ref('');
const checkType = ref(1);
const loginType = ref(2);
const loginInfo = ref('用户');
// 20260310-陈伟华-添加记住登录状态
const rememberLogin = ref(false);
// 20260310-陈伟华-移除验证码相关变量
// const loginCaptchaImage = ref('')
// const loginCaptchaLoading = ref(false)
const { loginStatus, username } = storeToRefs(useUserStore());
const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();
const ruleForm = reactive<OauthVerifyData>({
  username: '',
  password: ''
});

const rules = reactive<FormRules<OauthVerifyData>>({
  username: [
    {
      required: true,
      message: '请输入用户名',
      trigger: 'blur'
    }
  ],
  password: [
    {
      required: true,
      message: '请输入密码',
      trigger: 'blur'
    }
  ]
});

watch(
  () => props.visible,
  val => {
    dialogVisible.value = val;
    // 20260310-陈伟华-弹框打开时，尝试加载记住的登录信息
    if (val) {
      loadRememberedLogin();
    }
  }
);

/**
 * 20260326-陈伟华-窗口关闭后回调（遮罩/X/登录成功 v-model 关闭都会触发）
 * 作用：同叔父组件 loginDialogVisible；清除二维码；替换before-close+done，消除已登录仍关不掉的bug。重构父组件loginDialogVisible状态的双向绑定响应
 */
const onDialogClose = () => {
  emit('close', false);
  qrcode.value = '';
};

// 20260310-陈伟华-记住登录相关函数
const REMEMBER_LOGIN_KEY = 'yft_remember_login';

/**
 * 加载记住的登录信息
 */
const loadRememberedLogin = () => {
  try {
    const remembered = localStorage.get(REMEMBER_LOGIN_KEY);
    if (remembered && remembered.username) {
      ruleForm.username = remembered.username;
      rememberLogin.value = true;
      console.log('[LoginDialog] 加载记住的用户名', remembered.username);
    } else {
      // 20260310-陈伟华-开发环境下设置默认账号密码（与旧tr项目保持一致）
      loadDefaultLoginInfo();
    }
  } catch (e) {
    console.warn('[LoginDialog] 加载记住的登录信息失败', e);
    // 20260310-陈伟华-加载失败时也尝试设置默认账号密码
    loadDefaultLoginInfo();
  }
};

/**
 * 20260310-陈伟华-加载默认登录信息（开发环境）
 * 与旧tr项目保持一致的默认账号密码
 */
const loadDefaultLoginInfo = () => {
  // 检测是否是开发环境
  const isDev = import.meta.env.DEV || import.meta.env.MODE === 'development';

  if (isDev) {
    // 20260310-陈伟华-设置为与RuoYi-Vue-Plus-5.X后台相同的默认帐号密码
    ruleForm.username = 'admin';
    ruleForm.password = 'admin123';
    console.log('[LoginDialog] 开发环境，设置默认账号密码');
  }
};

/**
 * 保存登录信息到本地存储
 */
const saveLoginInfo = () => {
  if (rememberLogin.value && ruleForm.username) {
    const loginInfo = {
      username: ruleForm.username,
      savedAt: Date.now()
    };
    localStorage.set(REMEMBER_LOGIN_KEY, loginInfo);
    console.log('[LoginDialog] 保存用户名:', ruleForm.username);
  }
};

/**
 * 清除记住的登录信息
 */
const clearRememberedLogin = () => {
  localStorage.remove(REMEMBER_LOGIN_KEY);
  console.log('[LoginDialog] 清除记住的登录信息');
};

/**
 * 尝试自动登录
 */
const tryAutoLogin = async () => {
  try {
    // 20260914-chenweihua-记住登录只存用户名，不再用本地密码自动登录
    return await tryDefaultAutoLogin();
  } catch (e) {
    console.error('[LoginDialog] 自动登录异常:', e);
    return false;
  }
};

/**
 * 20260310-陈伟华-尝试使用默认账号密码自动登录（开发环境）
 * 20260315-陈伟华-修复：与 handleLogin 一致，使用 result.code 为 result.data，后端成功码为 "0" 而非 200
 */
const tryDefaultAutoLogin = async () => {
  try {
    // 20260315-陈伟华-检测是否是开发环境
    const isDev = import.meta.env.DEV || import.meta.env.MODE === 'development';

    if (!isDev) {
      return false;
    }

    console.log('[LoginDialog] 尝试使用默认账号密码自动登录');

    // 20260326-陈伟华-改用 RuoYi-Vue-Plus-5.X 的默认帐号密码
    const loginData = {
      username: 'admin',
      password: 'admin123',
      ua: '07A4262F562EC8915F862F91AF268FE6',
      qianduanbaohao: 'OA_WEB_1.0',
      origin: window.location.origin
    };

    const result = await oauthLogin(loginData);
    // 20260315-陈伟华-与 handleLogin 一致：后台成功返回 result.code 为 "0" 或 0，用户数据在 result.data
    // 20260326-陈伟华-兼容 RuoYi-Vue-Plus 返回 code=200
    if (isDesignLoginApiSuccess(result)) {
      loginStatus.value = true;
      const userResult = getDesignLoginUserPayload(result) ?? (result as { data?: Record<string, unknown> }).data;
      if (!userResult) {
        console.error('[LoginDialog] 默认自动登录成功判定为真但缺少用户信息', result);
        return false;
      }
      const token = userResult.tokenValue || userResult.access_token;
      const userName = userResult.loginName || userResult.name || (userResult.user && userResult.user.username);
      // 同时写入两个 key
      window.localStorage.setItem('access_token', token as string);
      window.localStorage.setItem('token', JSON.stringify(token as string));
      username.value = userName as string;

      // 20260321-Claude-SSO超时不影响已成功的自动登录，同步状态
      authStore.isLoggedIn = true;
      authStore.ssoVerified = true;
      authStore.setLoginMethod('旧tr');
      authStore.userInfo = { userId: userName, username: userName, token };
      localStorage.set('sso_user_info', JSON.stringify(authStore.userInfo));
      localStorage.set('sso_last_verify', Date.now().toString());

      console.log('[LoginDialog] 默认账号自动登录成功:', userName);
      emit('login-success');
      return true;
    }
    // 20260315-陈伟华-记录失败原因便于查询
    console.warn('[LoginDialog] 默认账号自动登录失败，code:', result.code, 'message:', result.message || result.msg);
    return false;
  } catch (e) {
    console.error('[LoginDialog] 默认账号自动登录异常:', e);
    return false;
  }
};

const changeCheckType = (val: number) => {
  checkType.value = val;
};

const getOauthWechat = async () => {
  const result = await oauthWechat();
  // 20260310-陈伟华-修复：后端返回的成功状态码是字符串"0"，不是数字 00
  if (result.data.code === '0' || result.data.code === 0) {
    qrcode.value = result.data.data.img;
  }
};

// 20260310-陈伟华-移除验证码相关函数
// const getOauthCaptcha = async () => { ... }
// const getEmailCaptcha = async () => { ... }
// const handleVerify = () => { ... }
// const handleRegister = async () => { ... }

const handleLogin = async () => {
  // 20260310-陈伟华-登录逻辑，支持记住登录，与旧tr项目保持一致
  try {
    // 20260310-陈伟华-添加旧tr项目中的额外参数
    const loginData = {
      ...ruleForm,
      ua: '07A4262F562EC8915F862F91AF268FE6', // 旧tr项目中的固定参数
      qianduanbaohao: 'OA_WEB_1.0', // 前端标识
      origin: window.location.origin // 来源地址
    };

    const result = await oauthLogin(loginData);
    console.log('[LoginDialog] 完整登录响应:', result); // 20260310-陈伟华-查看完整响应
    console.log('[LoginDialog] 响应数据:', result.data); // 20260310-陈伟华-查看响应数据
    console.log('[LoginDialog] 响应状态码:', result.code, '类型:', typeof result.code); // 20260310-陈伟华-修复：应该是result.code而不是result.data.code

    // 20260310-陈伟华-修复：后端返回的成功状态码是字符串"0"，应访问result.code而不是result.data.code
    // 20260326-陈伟华-兼容 RuoYi-Vue-Plus，designLoginController返回 code=200，否则误判失败导致弹窗不关
    if (isDesignLoginApiSuccess(result)) {
      // 登录成功
      loginStatus.value = true;
      const userResult = getDesignLoginUserPayload(result) ?? (result as { data?: Record<string, unknown> }).data;
      if (!userResult) {
        ElMessage.error('登录返回数据异常，请重试');
        return;
      }

      // 20260310-陈伟华-适配后台实际返回的数据结构
      // 后台返回: { tokenKey: "userAccessToken", tokenValue: "xxx", loginName: "admin", name: "管理员" }
      const token = userResult.tokenValue || userResult.access_token;
      const userName = userResult.loginName || userResult.name || (userResult.user && userResult.user.username);

      // 同时写入两个 key
      window.localStorage.setItem('access_token', token);
      window.localStorage.setItem('token', JSON.stringify(token));
      username.value = userName;

      console.log('[LoginDialog] 登录成功，保存token:', token, '用户名:', userName);

      // 20260310-陈伟华-同步设置userStore的用户信息
      const userStore = useUserStore();
      userStore.username = userName;
      userStore.loginStatus = true;
      userStore.token = token;
      console.log('[LoginDialog] 已同步用户信息到userStore');

      // 20260321-Claude-SSO超时不影响已成功的登录，同步状态
      authStore.isLoggedIn = true;
      authStore.ssoVerified = true;
      authStore.setLoginMethod('旧tr');
      authStore.userInfo = { userId: userName, username: userName, token };
      localStorage.set('sso_user_info', JSON.stringify(authStore.userInfo));
      localStorage.set('sso_last_verify', Date.now().toString());

      // 20260321-Claude-登录成功时通知父组件（App.vue 同步关闭 loginDialogVisible，双保险）
      emit('login-success');

      // 20260310-陈伟华-保存用户名到localStorage，供页面刷新时恢复
      window.localStorage.setItem('saved_username', String(userName));

      // 20260310-陈伟华-如果勾选了记住登录，保存登录信息
      if (rememberLogin.value) {
        saveLoginInfo();
      } else {
        // 如果没有勾选记住登录，清除之前保存的信息
        clearRememberedLogin();
      }

      // 20260326-陈伟华-关闭窗口：由 @close -> onDialogClose 的 emit('close')；此处仅关 v-model
      dialogVisible.value = false;
      ElMessage.success('登录成功');

      // 20260310-陈伟华-登录成功后跳转到目标页面或默认主页
      // 20260327-陈伟华-预览页新窗口，props.targetRoute 可能因首页时差为空；以地址栏为准，禁止跳到 home/editor
      const pathNoTrail = (route.path || '').replace(/\/$/, '');
      const barNoTrail = window.location.pathname.replace(/\/$/, '');
      const previewBar =
        pathNoTrail === '/design/preview' ||
        pathNoTrail.startsWith('/design/preview/') ||
        barNoTrail === '/design/preview' ||
        barNoTrail.startsWith('/design/preview/');
      let redirectTo = props.targetRoute || '/design/home';
      if (previewBar) {
        redirectTo = window.location.pathname + window.location.search;
      }
      // 20260310-陈伟华-如果目标路由是 /design/ 或 /design，跳转到 /design/editor
      if (redirectTo === '/design/' || redirectTo === '/design') {
        redirectTo = '/design/editor';
      }
      console.log('[LoginDialog] 登录成功，跳转到:', redirectTo);
      if (router.currentRoute.value.fullPath !== redirectTo) {
        router.push(redirectTo);
      }
    } else {
      // 登录失败，如果是账号密码错误，清除记住的信息
      console.log('[LoginDialog] 登录失败，状态码:', result.code, '消息:', result.message || result.msg); // 20260310-陈伟华-修复：应该是result.code和result.message
      const errorMsg = (result as { message?: string }).message || (result as { msg?: string }).msg;
      // 20260326-陈伟华-若后端仍返回通用"操作成功"但无 token，提示登录失败而非把成功文稿当错误标题
      if (errorMsg && /成功|操作成功/.test(errorMsg) && !getDesignLoginUserPayload(result)) {
        ElMessage.error('登录失败，请检查账号密码或网络代理');
        return;
      }
      if (result.code === 401 || errorMsg?.includes('密码') || errorMsg?.includes('账号')) {
        clearRememberedLogin();
        ElMessage.error('账号或密码错误');
      } else {
        ElMessage.error(errorMsg || '登录失败');
      }
    }
  } catch (e) {
    console.error('[LoginDialog] 登录异常:', e);
    ElMessage.error('登录异常，请稍后重试');
  }
};

const loginGithub = async () => {
  const res = await oauthTokenGithub();
  // 20260310-陈伟华-修复：后端返回的成功状态码是字符串"0"，不是数字 00
  if (res.data && (res.data.code === '0' || res.data.code === 0)) {
    const oauthWindow = window.open(res.data.data, '_blank', 'width=600,height=400,menubar=no,toolbar=no,location=no');
    // 命名函数以便解绑：匿名监听器无法移除，每授权一次就多注册一个，后续消息会被重复处理
    const handleOAuthMessage = (event: any) => {
      // 只认同源消息，避免第三方窗口 postMessage 伪造登录结果
      if (event.origin !== window.location.origin) return;
      window.removeEventListener('message', handleOAuthMessage);
      loginStatus.value = true;
      const userResult = event.data as UserResult;
      // 同时写入两个 key
      window.localStorage.setItem('access_token', userResult.access_token);
      window.localStorage.setItem('token', JSON.stringify(userResult.access_token));
      username.value = userResult.user.username;
      oauthWindow?.close();
      emit('close', false);
    };
    window.addEventListener('message', handleOAuthMessage);
  }
};

const loginQQ = () => {
  loginType.value = 1;
  loginInfo.value = '微信';
};

const loginEmail = () => {
  loginType.value = 2;
  loginInfo.value = '用户';
};

const openTestPage = () => {
  window.open('/design/test-backend.html', '_blank');
};

// 20260310-陈伟华-暴露自动登录函数给父组件使用
defineExpose({
  tryAutoLogin
});

// onMounted(() => {
//   getOauthCaptcha()
// })
</script>

<template>
  <!-- 20260326-陈伟华-使用 @close 替换 before-close：避免hide(done) 未调用导致无法关闭；关闭时统一通知父组件 -->
  <ElDialog v-model="dialogVisible" title="" :width="dialogWidth" class="login-dialog" @close="onDialogClose">
    <ElRow>
      <ElRow class="justify-center text-[20px] text-[#222529] font-semibold leading-snug">{{ loginInfo }}登录</ElRow>
      <ElRow class="mt-[10px] justify-center text-[12px]">仅用于身份加密，yft-design不会获取您的任何隐私信息~</ElRow>
      <!-- 20260310-陈伟华-开发环境显示默认账号密码提示 -->
      <ElRow v-if="isDevelopment" class="mt-[5px] justify-center text-[11px] text-gray-500">
        开发环境默认账号 admin / admin123
      </ElRow>
      <ElRow v-if="loginType === 1">
        <div
          class="border-[rgba(0, 0, 0, .08)] relative mx-auto mt-[20px] justify-center overflow-hidden border rounded-[8px] border-solid p-[10px]"
        >
          <div class="h-[150px] w-[150px]">
            <ElImage v-loading="!qrcode" :src="qrcode" class="h-full w-full" lazy></ElImage>
          </div>
        </div>
      </ElRow>
      <ElRow v-if="loginType === 2" class="content-center">
        <ElRow class="mx-auto mt-[20px] h-[170px] content-center">
          <ElForm ref="loginFormRef" :model="ruleForm" :rules="rules" class="w-[235px]">
            <ElFormItem prop="username">
              <ElInput
                v-model="ruleForm.username"
                type="text"
                autocomplete="off"
                :prefix-icon="Message"
                placeholder="用户名"
              />
            </ElFormItem>
            <ElFormItem prop="password">
              <ElInput
                v-model="ruleForm.password"
                type="password"
                autocomplete="off"
                :prefix-icon="Lock"
                show-password
              />
            </ElFormItem>
            <!-- 20260310-陈伟华-添加记住登录选项 -->
            <ElFormItem>
              <ElCheckbox v-model="rememberLogin">记住登录</ElCheckbox>
            </ElFormItem>
          </ElForm>
        </ElRow>
        <ElRow class="content-center">
          <ElButton class="w-[230px]" type="primary" @click="handleLogin">登录</ElButton>
        </ElRow>
        <!-- 20260310-陈伟华-开发环境显示测试页面按钮 -->
        <ElRow v-if="isDevelopment" class="mt-2 content-center">
          <ElButton class="w-[110px]" size="small" @click="openTestPage">测试页面</ElButton>
        </ElRow>
      </ElRow>
      <ElRow class="mt-[28px] justify-center">
        <div class="h-[45px] w-[170px]">
          <ElRow class="h-full">
            <ElCol :span="8" class="flex justify-center">
              <ElButton class="h-full" @click="loginGithub"><IconGithub class="text-[20px]" /></ElButton>
            </ElCol>
            <ElCol :span="8" class="flex justify-center">
              <ElButton class="h-full" @click="loginQQ"><IconTencentQq class="text-[20px]" /></ElButton>
            </ElCol>
            <ElCol :span="8" class="flex justify-center">
              <ElButton class="h-full" @click="loginEmail"><IconMail class="text-[20px]" /></ElButton>
            </ElCol>
          </ElRow>
        </div>
      </ElRow>
    </ElRow>
    <template #footer>
      <ElRow class="justify-center text-[12px] text-[#9da3ac]">
        登录即代表您同意。
        <strong><a href="" class="hover:text-blue-700">用户服务协议</a></strong>
        。
      </ElRow>
    </template>
  </ElDialog>
</template>

<style lang="scss" scoped>
.h-full {
  height: 100%;
}
.content-center {
  justify-content: center;
}
.captcha-image {
  cursor: pointer;
  outline: 1px solid $borderColor;
}
</style>

<style>
.login-dialog .el-dialog__header {
  text-align: left;
}
.login-dialog .el-upload__tip {
  text-align: left;
}
.login-dialog .el-upload-list__item-name {
  padding: 0;
}
.login-dialog .el-upload-list__item-info {
  width: 100%;
  margin-left: 0;
}
.captcha .el-form-item__content {
  justify-content: space-between;
}
</style>
