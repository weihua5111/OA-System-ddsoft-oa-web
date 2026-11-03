/**
 * 预览轻量构建专用的 auth store 替身（vite.config.preview.mts 用 alias 替换
 * '@/store/modules/auth'）。主应用构建不会命中本文件。
 *
 * 【为什么替换】
 * 真 auth store 静态引 @/service/api（全站 barrel）、route/tab/notice store、
 * hooks/common/router → '@/router'（整张路由表 + 守卫链）。被引到的只有两处：
 *   1. LayoutNavUser.vue（业务「布局容器」组件的用户区）读 userInfo、执行 logout；
 *   2. service/request/shared.ts 在 refresh 失败分支动态 import 后调 resetStore()。
 * 对外分享的预览页不该为首屏（1）或 401 边角（2）下载整站骨架。
 *
 * 【语义对齐】
 * userInfo 与真 store 一样是 reactive 的 { user, roles, permissions } 形状；
 * 匿名预览没有登录态，user 恒为空对象，LayoutNavUser 自带的
 * readFallbackUser()（读 localStorage 的 sso_user 缓存）会接管显示。
 * logout/resetStore 退化为「清内存令牌 + 跳登录页」，不触碰标签/菜单/通知缓存
 * ——轻量入口里根本没有这些状态，清无可清。
 */
import { reactive, ref } from 'vue';
import { defineStore } from 'pinia';
import { clearSessionToken } from '@/utils/auth/tokenStore';

export const useAuthStore = defineStore('auth-store', () => {
  const token = ref('');
  const isLogin = ref(false);
  const loginLoading = ref(false);
  const userInfo: { user?: Record<string, unknown>; roles: string[]; permissions: string[] } = reactive({
    user: undefined,
    roles: [],
    permissions: []
  });

  function resetStore() {
    clearSessionToken();
    token.value = '';
    isLogin.value = false;
    userInfo.user = undefined;
    userInfo.roles = [];
    userInfo.permissions = [];
  }

  async function logout() {
    resetStore();
    window.location.href = '/user/login';
  }

  /** 轻量入口不做真实登录；保留方法签名供潜在调用点空转 */
  async function login() {
    window.location.href = '/user/login';
  }

  async function initUserInfo() {
    // 匿名预览：无用户信息可取
  }

  return {
    token,
    userInfo,
    isLogin,
    isStaticSuper: ref(false),
    loginLoading,
    resetStore,
    login,
    logout,
    initUserInfo
  };
});
