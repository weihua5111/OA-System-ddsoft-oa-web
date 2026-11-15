<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { getRgb } from '@sa/color';
import { DARK_CLASS } from '@/constants/app';
// 20261112-chenweihua：直引叶子模块，避免 dev 下从全量 barrel 转译 17 条 re-export 链
import { fetchSocialLoginCallback } from '@/service/api/auth';
import { useAuthStore } from '@/store/modules/auth';
import { useRouterPush } from '@/hooks/common/router';
import { localStg } from '@/utils/storage';
import { toggleHtmlClass } from '@/utils/common';
import { parseSocialCallbackState, resolveSocialCallbackHost } from '@/utils/auth/socialCallback';

const route = useRoute();
const authStore = useAuthStore();
const { routerPushByKey } = useRouterPush();

/**
 * 接收Route传来的参数
 *
 * @param {Object} route.query.
 */
const code = route.query.code as string;
const state = route.query.state as string;
const source = route.query.source as string;

// 20261114（审计 B4 / L1）：state 是客户端可控输入，不再直接 JSON.parse(atob(...))。
// 畸形 state 返回 null 并走失败分支；domain 只有命中部署方显式配置的
// VITE_SSO_ALLOWED_REDIRECT_ORIGINS 白名单才允许跨 host 回跳，默认一律不跨域。
const parsedState = parseSocialCallbackState(route.query.state);
const tenantId = parsedState?.tenantId ?? '000000';
const requestedHost = parsedState?.requestedHost ?? '';
const currentHost = window.location.host;
const callbackHost = parsedState ? resolveSocialCallbackHost(requestedHost, currentHost) : null;
/** 请求了跨域 host 却不在白名单里：拒绝本次回调，避免把 code 留在可疑流程中 */
const callbackHostDenied = Boolean(
  parsedState && requestedHost && requestedHost.toLowerCase() !== currentHost.toLowerCase() && !callbackHost
);
const msg = ref('正在登录，请稍后......');

const processResponse = async () => {
  window.$message?.success('登录成功');
  msg.value = '登录成功，%s 秒后即将跳转至首页';
  setTimeout(() => {
    msg.value = '登录成功，%s 秒后即将跳转至首页';
  }, 1000);
  setTimeout(() => {
    routerPushByKey(import.meta.env.VITE_ROUTE_HOME || 'home');
  }, 1000);
};

const handleError = () => {
  msg.value = '登录失败，%s 秒后即将跳转至登录页';
  setTimeout(() => {
    msg.value = '登录失败，%s 秒后即将跳转至登录页';
  }, 1000);
  setTimeout(() => {
    routerPushByKey('login');
  }, 1000);
};

const callbackByCode = async (data: Api.Auth.SocialLoginForm) => {
  const { error } = await fetchSocialLoginCallback({
    ...data,
    clientId: import.meta.env.VITE_APP_CLIENT_ID,
    grantType: 'social'
  });
  if (error) {
    handleError();
    return;
  }
  await processResponse();
};

const loginByCode = async (data: Api.Auth.SocialLoginForm) => {
  try {
    await authStore.logout();
    await authStore.login(data);
    await processResponse();
  } catch {
    handleError();
  }
};

const init = async () => {
  // state 畸形 / 域名不在白名单：直接失败，不做任何跳转、不消费 code
  if (!parsedState || callbackHostDenied) {
    console.warn('[social-callback] state 非法或回跳域名不在白名单，已拒绝本次回调');
    handleError();
    return;
  }

  // 跨域名回跳：host 取自白名单（而非 state 原文），仅在显式配置时启用
  if (callbackHost) {
    const urlFull = new URL(window.location.href);
    urlFull.host = callbackHost;
    window.location.href = urlFull.toString();
    return;
  }

  const data: Api.Auth.SocialLoginForm = {
    socialCode: code,
    socialState: state,
    tenantId,
    source,
    grantType: 'social'
  };

  if (!authStore.isLogin) {
    await loginByCode(data);
  } else {
    await callbackByCode(data);
  }
};

onMounted(async () => {
  await init();
});

const themeColor = localStg.get('themeColor') || '#2080f0';
const darkMode = localStg.get('darkMode') || false;
const { r, g, b } = getRgb(themeColor);

if (darkMode) {
  toggleHtmlClass(DARK_CLASS).add();
}

const primaryColor = `--primary-color: ${r} ${g} ${b}`;
</script>

<template>
  <div class="fixed-center flex-col bg-layout" :style="primaryColor">
    <div class="my-52px h-120px w-120px">
      <!-- From Uiverse.io by SchawnnahJ -->
      <div class="loader"></div>
    </div>
    <h2 class="text-30px text-primary-400 font-500">{{ msg }}</h2>
  </div>
</template>

<style lang="scss" scoped>
@use '@/styles/scss/loading.scss';
</style>
