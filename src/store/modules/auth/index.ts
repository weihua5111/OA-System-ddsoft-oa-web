/**
 * 20260325-陈伟华-认证状态管理
 * 功能：统一管理用户登录状态，同时支持本地登录和 SSO 统一登录
 *
 * 【统一登录机制】
 * 1. 登录时令牌只写入内存单一真源（见 utils/auth/tokenStore）：
 *    - access token 不落 localStorage，XSS 无法窃取长期凭据
 *    - 刷新令牌由后端写入 HttpOnly cookie，刷新页面时静默换发
 *    - localStorage 仅保存 sso_user / sso_backend / login_type 等非凭据信息
 * 2. 登出时清除内存令牌与本地资料，并向 SSO Center 发送登出通知
 * 3. 跨应用/跨 Tab 检测：通过 storage 事件监听统一登出时间戳
 *    - 其他应用登出时清除本应用状态
 *    - 其他 Tab 登出时清除本 Tab 状态
 *
 * 【性能优化】
 * - SSO 登录时 userInfo 已在回调 URL 中，直接写入 store，避免额外一次 API 请求
 * - storage 事件监听使用标志位防止自身触发
 * - 登出时先同步清除存储，再异步通知 SSO Center，避免阻塞
 */

import { computed, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { defineStore, getActivePinia } from 'pinia';
import { useLoading } from '@sa/hooks';
// 20261112-chenweihua：直引具体模块，避免 dev 下经全量 barrel 转译整条 API 依赖图
import { establishRefreshCredential, fetchGetUserInfo, fetchLogin, fetchLogout } from '@/service/api/auth';
import { fetchUpdateUserSettings } from '@/service/api/system/user';
import { getAuthorization } from '@/service/request/shared';
import { useRouterPush } from '@/hooks/common/router';
import { localStg } from '@/utils/storage';
import { getServiceBaseURL } from '@/utils/service';
import { ssoLogout } from '@/utils/ssoApi';
import { SSO_KEYS } from '@/utils/sso';
import { clearSensitiveIndexedDb } from '@/utils/auth/clearSensitiveIndexedDb';
// 20261119-chenweihua：开发环境免登录的两个「刹车/解除」入口。
// 模块内部自带 import.meta.env.DEV 判断（生产构建里整段失效），这里只留单语句调用，
// 不给已到复杂度上限的 login() / logout() 再加分支。
import { clearDevAutoLoginOptOut, markDevAutoLoginOptOut } from '@/utils/auth/devAutoLogin';
import { SetupStoreId } from '@/enum';
import { useRouteStore } from '../route';
import { useTabStore } from '../tab';
import useNoticeStore from '../notice';
import { clearAuthStorage, clearAuthStorageAsync, getToken, setToken } from './shared';

// 20260325-陈伟华-【常量】SSO 统一登出通知 Key（用于跨 Tab 通知）
// 说明：登出时写入时间戳，其他 Tab 监听到 storage 变化后对比时间戳判断是否为自身触发
const SSO_LOGOUT_KEY = 'sso_logout_timestamp';

/**
 * 20261019-chenweihua-用户设置接口地址（含代理前缀，与 axios 拦截器用的 baseURL 同源）
 * 模块加载时算一次即可；卸载兜底保存是同步发请求，不能在里面现算。
 */
const USER_SETTINGS_URL = `${getServiceBaseURL(import.meta.env).baseURL}/system/user/settings`;

/**
 * 20261019-chenweihua-页面卸载时的保命通道（beforeunload 兜底保存专用）
 *
 * 背景：beforeunload 里走 axios(XHR) 发 PUT /system/user/settings，页面一销毁浏览器
 * 就把在途 XHR 掐掉 —— 控制台每次跳转/刷新都刷一行 net::ERR_ABORTED，后端也收不到这次补存。
 *
 * fetch(keepalive:true) 是浏览器专为「页面已卸载仍要把请求送达」设计的通道，不会被中止；
 * （sendBeacon 只能发 POST，而本接口是 PUT，故用 fetch。）
 * 请求头按 axios 拦截器实际发送的内容补齐，保证后端在这里收到的与正常路径完全一致。
 *
 * @param payload 与 saveUserSettings 里组装的载荷同结构
 */
function sendUserSettingsOnUnload(payload: { locale: string; themeSettings: string | undefined }) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    clientid: import.meta.env.VITE_APP_CLIENT_ID,
    'Content-Language': (localStg.get('lang') || 'zh-CN').replace('-', '_')
  };
  const Authorization = getAuthorization();
  if (Authorization) headers.Authorization = Authorization;
  // 20261114（开源前独立安全审计 H3）：与 axios 拦截器保持一致——不再发送
  // X-User-Id（客户端自报身份，后端不得据此识别用户）。此处的 getLoginUser
  // 读取也一并移除，避免两条路径的请求头不一致。
  // 卸载通道只求送达、不求响应；失败无处上报，静默吞掉避免未捕获的 rejection
  fetch(USER_SETTINGS_URL, {
    method: 'PUT',
    keepalive: true,
    headers,
    body: JSON.stringify(payload)
  }).catch(() => {});
}

/**
 * 判断一个请求错误是不是「凭据确实无效」。
 *
 * 20261009-chenweihua：这是「已登录却被踢到登录页」的关键判据。
 * 只有服务端明确回了 401/403（或业务码 401），才算凭据失效；
 * 网络不可达、超时、后端重启、5xx 都只是「暂时拿不到」，两者绝不能混同 ——
 * 混同的后果是：后端一抖动，全站已登录用户被集体resetStore 踢去登录页，
 * 刷新一下又自己弹回主页面，用户完全看不懂发生了什么。
 *
 * 判据按可靠性排序：HTTP 状态码（axios 唯一可靠信号）→ 响应体里的业务码。
 *
 * 20261029-chenweihua：改为具名导出，供 route store 的 initDynamicAuthRoute 复用同一口径
 * （菜单接口失败原先无条件 resetStore，后端一抖就全员掉线）。判据必须只有一份，
 * 否则两处各写各的，迟早又漂移成「问不到 = 没登录」。
 */
export function isAuthFailure(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as {
    response?: { status?: unknown; data?: { code?: unknown } };
    status?: unknown;
    code?: unknown;
  };
  const httpStatus = err.response?.status ?? err.status;
  if (httpStatus === 401 || httpStatus === 403) return true;
  // 没有 HTTP 状态码时退看业务码（R 里code=401 也表示认证失败）
  const businessCode = err.response?.data?.code;
  if (businessCode === 401 || businessCode === 403) return true;

  return false;
}

// 20260325-陈伟华-【状态标志】是否正在执行登录（防止 storage 事件监听器在登录过程中误触发重置）
let _isLoggingIn = false;

export const useAuthStore = defineStore(SetupStoreId.Auth, () => {
  const route = useRoute();
  // 20260325-陈伟华-【关键修复】useAuthStore() 在 defineStore 内部调用自身会导致循环引用
  // 正确做法：直接通过 getActivePinia().state 访问，或者在 return 的方法中延迟获取
  const routeStore = useRouteStore();
  const tabStore = useTabStore();
  const noticeStore = useNoticeStore();
  const { toLogin, redirectFromLogin } = useRouterPush(false);
  const { loading: loginLoading, startLoading, endLoading } = useLoading();

  const token = ref(getToken());

  const userInfo: Api.Auth.UserInfo = reactive({
    user: undefined,
    roles: [],
    permissions: []
  });

  /** 20260325-陈伟华-是否为静态路由超级管理员 */
  const isStaticSuper = computed(() => {
    const { VITE_AUTH_ROUTE_MODE, VITE_STATIC_SUPER_ROLE } = import.meta.env;

    return VITE_AUTH_ROUTE_MODE === 'static' && userInfo.roles.includes(VITE_STATIC_SUPER_ROLE);
  });

  /** 20260325-陈伟华-是否已登录（同时检查 app 本地 token 和 SSO 统一 token） */
  const isLogin = computed(() => Boolean(token.value));

  // 【跨 Tab 监听】监听其他 Tab 的存储变化，检测跨应用/跨 Tab 登出
  // 说明：同一浏览器的不同 Tab 共享 localStorage，storage 事件只会在其他 Tab 触发
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e: StorageEvent) => {
      // 改成监听统一登出时间戳：令牌已不再落 localStorage，无法再用它做跨 Tab 感知，
      // 而登出时间戳在所有登出路径都会写入，语义也更明确
      if (e.key !== SSO_LOGOUT_KEY) return;

      // _isLoggingIn=true 时为自身登录操作触发的 storage 变化，跳过
      if (_isLoggingIn) return;

      // 收到新的登出时间戳即视为其他 Tab/应用已登出
      if (e.newValue) {
        // 异步执行，不阻塞当前操作
        handleForceLogout();
      }
    });
  }

  /**
   * 20260325-陈伟华-强制登出（不调用任何 API，仅清除本地状态）
   * 说明：用于其他应用/其他 Tab 触发登出时，本应用收到通知后执行
   */
  async function handleForceLogout() {
    // 清除所有存储（包含 SSO 统一存储）
    await clearAuthStorageAsync();

    // 清除 Pinia store 状态
    const pinia = getActivePinia();
    if (pinia) {
      const state = pinia.state.value[SetupStoreId.Auth] as Record<string, unknown> | undefined;
      if (state) {
        state.token = '';
        (state.userInfo as Record<string, unknown>) = { user: undefined, roles: [], permissions: [] };
      }
    }

    // 清除 Tab 相关状态
    noticeStore.clearNotice();
    tabStore.cacheTabs();
    routeStore.resetStore();

    // 跳转到登录页（仅当不在登录页时）
    if (!route.meta.constant) {
      await toLogin();
    }
  }

  /**
   * 20260325-陈伟华-重置认证状态
   * 说明：主动登出时调用，同时清除 app 和 SSO 存储，并通知 SSO Center
   */
  async function resetStore() {
    recordUserId();

    // 20260325-陈伟华-【统一登出】写入登出时间戳，通知其他 Tab
    localStorage.setItem(SSO_LOGOUT_KEY, String(Date.now()));

    // 20260325-陈伟华-【统一登出】同时清除 app 本地存储和 SSO 统一存储
    await clearAuthStorageAsync();

    // 20260325-陈伟华-清除 Pinia store 状态
    const pinia = getActivePinia();
    if (pinia) {
      const state = pinia.state.value[SetupStoreId.Auth] as Record<string, unknown> | undefined;
      if (state) {
        state.token = '';
        (state.userInfo as Record<string, unknown>) = { user: undefined, roles: [], permissions: [] };
      }
    }

    if (!route.meta.constant) {
      await toLogin();
    }

    noticeStore.clearNotice();
    tabStore.cacheTabs();
    routeStore.resetStore();
  }

  /**
   * 20260325-陈伟华-主动登出
   * 说明：用户点击退出按钮时调用，同时清除本应用和 SSO 统一存储，并向 SSO Center 发送登出通知
   */
  async function logout() {
    const currentToken = token.value || getToken() || '';

    // 20261119-chenweihua：开发环境自动登录的「刹车」。
    // 必须在任何清会话动作之前写，否则清完后守卫下一轮导航就会把用户又自动登回去，
    // 表现为「点了退出，页面闪一下还是登录态」。
    // 只在这一主动退出路径写标记；resetStore（凭据失效/被踢）不写 —— 那种情况应该继续免登录。
    markDevAutoLoginOptOut();

    // 20261008-chenweihua：先通知后端清除 refresh cookie，再清前端。
    // 令牌内存化后，每次导航都会用 refresh cookie 静默续期；
    // 若不清除 cookie，点击浏览器返回按钮时守卫会重新换发 token，导致"退出后仍登录"。
    try {
      await fetchLogout();
    } catch {
      // 后端登出失败不影响本地登出流程
    }

    // 20260325-陈伟华-【统一登出】写入登出时间戳（通知其他 Tab）
    localStorage.setItem(SSO_LOGOUT_KEY, String(Date.now()));

    // 20260325-陈伟华-【统一登出】立即清除存储（同步执行，确保其他 Tab 能立即感知）
    // 20261114（审计 M1）：同步部分必须立刻完成，不能等 IndexedDB 删除；
    // IDB 清理放在 token ref 清空之后再 await，避免异步期间守卫仍读到旧登录态。
    clearAuthStorage();
    // 20261008-chenweihua：同步清空 ref，触发响应式更新，避免路由守卫读到旧 token
    token.value = '';
    await clearSensitiveIndexedDb();

    // 20260325-陈伟华-异步通知 SSO Center（不阻塞本地登出流程）
    // 即使请求失败，本地登出也已完成，用户体验不受影响
    ssoLogout(currentToken).catch(err => {
      console.warn('[SSO] 通知 SSO Center 登出失败（本地登出已成功）:', err);
    });

    // 清除 Pinia store 状态
    const pinia = getActivePinia();
    if (pinia) {
      const state = pinia.state.value[SetupStoreId.Auth] as Record<string, unknown> | undefined;
      if (state) {
        state.token = '';
        (state.userInfo as Record<string, unknown>) = { user: undefined, roles: [], permissions: [] };
      }
    }

    // 清除 Tab 相关状态
    noticeStore.clearNotice();
    tabStore.cacheTabs();
    routeStore.resetStore();

    // 跳转到登录页
    if (!route.meta.constant) {
      await toLogin();
    }
  }

  /** 20260325-陈伟华-记录上一次登录的用户 ID（用于 Tab 清理判断） */
  function recordUserId() {
    if (!userInfo.user?.userId) {
      return;
    }

    localStg.set('lastLoginUserId', userInfo.user?.userId);
  }

  /**
   * 20260325-陈伟华-检查是否需要清除 Tab（用户变更检测）
   *
   * @returns 是否已清除 Tab
   */
  function checkTabClear(): boolean {
    if (!userInfo.user?.userId) {
      return false;
    }

    const lastLoginUserId = localStg.get('lastLoginUserId');

    if (!lastLoginUserId || lastLoginUserId !== userInfo.user?.userId) {
      localStg.remove('globalTabs');
      tabStore.clearTabs();

      localStg.remove('lastLoginUserId');
      return true;
    }

    localStg.remove('lastLoginUserId');
    return false;
  }

  /**
   * 20260325-陈伟华-本地登录（用户名密码）
   * 说明：普通本地登录，同时保存到 app 本地存储（供本应用使用）和 SSO 统一存储（供其他应用识别）
   *
   * @param loginForm  登录表单
   * @param redirect   登录后是否重定向（默认 true）
   */
  async function login(loginForm: Api.Auth.PwdLoginForm | Api.Auth.SocialLoginForm, redirect = true) {
    startLoading();

    const { VITE_APP_CLIENT_ID } = import.meta.env;

    // 20260609-新增：获取浏览器和操作系统信息
    const userAgent = navigator.userAgent;
    let browser = 'Chrome';
    let os = 'Windows';

    if (userAgent.includes('Firefox')) {
      browser = 'Firefox';
    } else if (userAgent.includes('Edg')) {
      browser = 'Edge';
    } else if (userAgent.includes('Chrome')) {
      browser = 'Chrome';
    } else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) {
      browser = 'Safari';
    } else if (userAgent.includes('Opera') || userAgent.includes('OPR')) {
      browser = 'Opera';
    }

    if (userAgent.includes('Windows')) {
      os = 'Windows';
    } else if (userAgent.includes('Mac OS X') || userAgent.includes('Macintosh')) {
      os = 'macOS';
    } else if (userAgent.includes('Linux')) {
      os = 'Linux';
    } else if (userAgent.includes('Android')) {
      os = 'Android';
    } else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) {
      os = 'iOS';
    }

    // 20261013-chenweihua：租户ID 与客户端ID 的兜底必须用「空值判断」而不是 `??`。
    //
    // 原写法 `loginForm.tenantId ?? '000000'` 只在 null/undefined 时兜底，
    // 而 `'' ?? '000000'` 的结果仍然是 `''`。于是只要调用方传了空串（NSelect 被清空、
    // 记住我回填出空值、social-callback 的 state 里 tenantId 为空串），
    // 空串就会原样发给后端，被 SysLoginService.checkTenant 判为 blank并抛
    // `tenant.number.not.blank`（日志里表现为「/auth/login 发生未知异常」）。
    // 前端各处已经写死了合法默认值 '000000'，这里做最后一道归一。
    const tenantId = loginForm.tenantId?.trim() || '000000';
    const clientId = VITE_APP_CLIENT_ID?.trim();

    // 20261013-chenweihua：clientId 缺失时在本地拦下。
    // 它来自构建期 env（VITE_APP_CLIENT_ID），为空说明 .env 没配或没注入，
    // 发出去必然被后端 @NotBlank 拦下并返回「认证客户端id不能为空」。
    // 那属于部署配置错误，不是用户的输入错误 —— 早失败并说人话，
    // 比让用户对着一个他改不动的报错发呆要好。
    if (!clientId) {
      endLoading();
      const message = '缺少客户端 ID 配置（VITE_APP_CLIENT_ID），请检查前端 .env 文件';
      window.$message?.error(message);
      throw new Error(message);
    }

    const loginData: Api.Auth.PwdLoginForm = {
      ...loginForm,
      tenantId,
      clientId,
      grantType: loginForm.grantType?.trim() || 'password',
      browser,
      os
    };

    const { data: loginToken, error } = await fetchLogin(loginData);

    if (!error) {
      // 20260325-陈伟华-【统一登录】本地登录也写入 SSO 统一存储，使其他应用也能识别已登录
      _isLoggingIn = true;
      const pass = await loginByTokenWithUserInfo(loginToken, undefined, 'ruoyi');
      _isLoggingIn = false;

      if (pass) {
        // 20261119-chenweihua：手动登录成功 → 解除开发环境自动登录的刹车。
        // 场景：退出后切了另一个账号调试，之后重开标签页应当回到默认的自动登录账号。
        clearDevAutoLoginOptOut();
        // 20260823-修复：checkTabClear 只负责清理历史 Tab，不再影响 redirect 跳转。
        // 原逻辑：首次登录或 lastLoginUserId 缺失时 isClear=true → needRedirect=false
        // → 登录后永远跳首页，URL 上的 ?redirect=/xxx 被丢弃，导致
        // /login?redirect=/about 登录后无法跳转到 /about。
        checkTabClear();
        const needRedirect = redirect;
        // 20260609-修复：恢复 redirect 参数（从 pwd-login 保存）
        const savedRedirect = sessionStorage.getItem('__login_redirect');
        if (savedRedirect) {
          sessionStorage.removeItem('__login_redirect');
          // 将 redirect 参数加回 URL，以便 redirectFromLogin 能正确读取
          window.history.replaceState(
            {},
            document.title,
            `${window.location.pathname}?redirect=${encodeURIComponent(savedRedirect)}`
          );
        }
        await redirectFromLogin(needRedirect);
      }
    } else {
      resetStore();
    }

    endLoading();

    return error ? Promise.reject(error) : Promise.resolve();
  }

  /**
   * 20260325-陈伟华-通过 Token 登录（需调用 API 获取 userInfo）
   * 说明：用于本地登录场景，会发起一次 API 请求获取用户信息
   *
   * @param loginToken 后端返回的登录 Token
   */
  async function loginByToken(loginToken: Api.Auth.LoginToken) {
    // 刷新令牌由后端写入 HttpOnly cookie，前端只保留 access token
    setToken(loginToken.access_token!);

    const pass = await getUserInfo();

    if (pass) {
      token.value = loginToken.access_token!;

      return true;
    }

    return false;
  }

  /**
   * 20260325-陈伟华-【性能优化】通过 Token 登录（直接使用传入的 userInfo，无需额外 API 请求）
   * 说明：用于 SSO 登录场景，userInfo 已从 SSO Center 回调 URL 中获取，直接写入 store
   *       避免再发起一次 getUserInfo API 请求，减少网络开销和等待时间
   *
   * @param loginToken 后端返回的登录 Token
   * @param userInfoFromSSO SSO Center 返回的用户信息（直接使用，不重复请求）
   * @param backend  后台类型（用于 SSO 统一存储，可选）
   */
  async function loginByTokenWithUserInfo(
    loginToken: Api.Auth.LoginToken,
    userInfoFromSSO?: Api.System.User & { roles: string[] },
    backend?: 'srjeeping' | 'ruoyi'
  ) {
    // 1. token 只进内存单一真源，设计器与主应用共用
    setToken(loginToken.access_token!);

    // 1.1 20261020-chenweihua：补发刷新凭据。SSO 等「直接把 access token 交给前端」的登录
    //     没走过本服务的 /auth/login，浏览器里因此没有 HttpOnly 的 refresh cookie ——
    //     页面一刷新 access token 就没了，冷启动探测 /auth/refresh 必然 401。
    //     这里用裸 fetch 且失败静默，绝不影响本次登录本身（理由见 establishRefreshCredential）。
    establishRefreshCredential();

    // 2. SSO 统一存储：只写非凭据信息（user / backend / login_type / login_app_id）
    //    刻意不写 SSO_KEYS.TOKEN —— 令牌落盘等于把长期凭据交给任意注入脚本。
    //    兄弟应用请改用 POST /auth/refresh（HttpOnly cookie 换新令牌）或一次性 ?token= 交接，
    //    详见 utils/auth/tokenStore.ts 顶部的接入说明。
    if (loginToken.access_token) {
      // 【20260325-陈伟华-修复】同时写入 sso_user/sso_backend/login_type/login_app_id
      // 确保其他应用能完整识别登录状态（之前只写了 sso_token）
      const userToSave = userInfoFromSSO || userInfo.user;
      if (userToSave) {
        const ssoUser = {
          userId: userToSave.userId,
          username: userToSave.username,
          name: userToSave.name,
          avatar: userToSave.avatar,
          roles: Array.isArray(userInfo.roles) ? userInfo.roles : userInfoFromSSO?.roles || []
        };
        localStorage.setItem(SSO_KEYS.USER, JSON.stringify(ssoUser));
        localStorage.setItem(SSO_KEYS.BACKEND, backend || 'srjeeping');
        localStorage.setItem(SSO_KEYS.LOGIN_TYPE, 'local');
        localStorage.setItem(SSO_KEYS.LOGIN_APP, import.meta.env.VITE_APP_ID || '');
      }
    }

    // 3. 直接使用传入的 userInfo，避免重复 API 请求（SSO 回调场景）
    if (userInfoFromSSO) {
      const mappedInfo: Api.Auth.UserInfo = {
        // SSO 回传 roles 为 string[]，与本地 Role[] 结构不同，先经 unknown 断言保留原对象
        user: userInfoFromSSO as unknown as Api.System.User & { roles: Api.System.Role[] },
        roles: userInfoFromSSO.roles || [],
        permissions: (userInfoFromSSO as unknown as { perms?: string[] }).perms || []
      };
      Object.assign(userInfo, mappedInfo);
      token.value = loginToken.access_token!;
      return true;
    }

    // 4. 未传入 userInfo 时，回退到调用 API 获取（本地登录场景）
    const pass = await getUserInfo();
    if (pass) {
      token.value = loginToken.access_token!;

      // 【20260325-陈伟华-修复】本地登录也写入 sso_user，供其他应用感知
      const u = userInfo.user;
      if (u) {
        const ssoUser = {
          userId: u.userId,
          username: u.username,
          name: u.name,
          avatar: u.avatar,
          roles: userInfo.roles || []
        };
        localStorage.setItem(SSO_KEYS.USER, JSON.stringify(ssoUser));
        localStorage.setItem(SSO_KEYS.BACKEND, 'ruoyi');
        localStorage.setItem(SSO_KEYS.LOGIN_TYPE, 'local');
        localStorage.setItem(SSO_KEYS.LOGIN_APP, import.meta.env.VITE_APP_ID || '');
      }
      return true;
    }

    return false;
  }

  /**
   * 20260325-陈伟华-获取用户信息（通过 API）
   *
   * 20261009-chenweihua：返回值从boolean 改成三态，原因见initUserInfo 的注释。
   * 一律return false 会让「网络抖动 / 后端重启 / 单接口超时」都等同于「登录失效」，
   * 于是已登录用户被 resetStore 踢到登录页——用户观感就是「明明已登录却又跳登录页，
   * 一刷新又自己回到主页面」。现在把「凭据确实无效」与「暂时拿不到」分开报。
   */
  async function getUserInfo(): Promise<'ok' | 'unauthorized' | 'unavailable'> {
    try {
      const { data: info, error } = await fetchGetUserInfo();

      if (error) {
        return isAuthFailure(error) ? 'unauthorized' : 'unavailable';
      }

      if (!info) {
        return 'unavailable';
      }

      Object.assign(userInfo, info);

      // 20260608-同步用户设置到前端：语言和主题从后端获取
      // 20260817-性能优化（4-E）：不 await，改为后台执行。权限判断（roles/permissions）
      // 在上面的 Object.assign 后已就绪，不依赖语言/主题同步；菜单文案/主题在首屏渲染完成后
      // 异步生效即可，避免把动态 import 语言包 + setLocale 串进首屏关键路径。
      if (info.user) {
        syncUserSettingsFromBackend(info.user).catch(e => {
          console.error('[authStore] 后台同步用户设置失败:', e);
        });
      }

      return 'ok';
    } catch (e) {
      // 20260808-修复：@sa/axios 的 createFlatRequest 在 backend error 时会 re-throw（见 node_modules/@sa/axios/src/index.ts 的
      // "【20260729 修复】" 注释），导致 fetchGetUserInfo() 直接抛 AxiosError。
      // 这里不能让异常穿透 initUserInfo → initAuthRoute → 路由守卫 → app.use(router)，
      // 否则 Vue Router 会打印 "uncaught error during route navigation" 并把首屏导航卡死。
      // 20261112-chenweihua：完整 AxiosError 带 config.headers.Authorization 与失败响应体，落日志即泄露凭据，只留 message 与状态码
      const brief = e instanceof Error ? e.message : String(e);
      const status = (e as { response?: { status?: unknown } } | null)?.response?.status;
      console.error('[getUserInfo] 后端请求失败:', brief, typeof status === 'number' ? `（HTTP ${status}）` : '');
      return isAuthFailure(e) ? 'unauthorized' : 'unavailable';
    }
  }

  /**
   * 20260608-从后端用户信息同步语言和主题设置到前端
   */
  async function syncUserSettingsFromBackend(user: Api.System.User) {
    // 动态导入需要的 store（避免循环引用）
    const { useAppStore } = await import('../app');
    const { useThemeStore } = await import('../theme');

    const appStore = useAppStore();
    const themeStore = useThemeStore();

    // 同步语言设置：优先使用 localStorage，否则用后端，否则默认中文
    let finalLocale = localStg.get('lang') as App.I18n.LangType | undefined;

    if (!finalLocale && user.locale) {
      finalLocale = user.locale as App.I18n.LangType;
    }

    if (!finalLocale) {
      finalLocale = 'zh-CN';
    }

    // 20260617-修复：不再无条件写 localStg.set('lang', ...)
    // 因为：
    // 1. setLocale() 内部已经会写 'lang' 和 'lang_user_set'
    // 2. 如果用户从未显式切过语言（lang_user_set 为空），后端 locale 写到 'lang' 会导致
    //    下次刷新时 setupI18n 误判为用户已选 → columns 等在 setup 阶段求值会拿到 en-us 文案
    // 正确做法：只更新 store + i18n，不污染 localStg
    if (localStg.get('lang_user_set')) {
      localStg.set('lang', finalLocale);
    }

    // 使用 setLocale 确保加载语言包并同步所有依赖
    const { setLocale } = await import('@/locales');
    await setLocale(finalLocale);

    // 更新 appStore locale ref
    appStore.locale = finalLocale;

    // 20260831-陈伟华-同步主题设置：写入 localStorage + 应用到已初始化的 themeStore
    if (user.themeSettings) {
      try {
        const parsed = JSON.parse(user.themeSettings);
        // 校验基本结构（至少有 themeScheme 和 themeColor 才能认为是合法主题设置）
        if (parsed && typeof parsed === 'object' && parsed.themeScheme !== undefined) {
          // 20261120-chenweihua：后端值与本地缓存一致直接跳过——getUserInfo 频繁调用，
          // 重复写同值进 localStorage 会触发跨标签事件与 watcher 空转，喂养振荡循环
          const cachedTheme = localStg.get('themeSettings');
          if (cachedTheme && JSON.stringify(cachedTheme) === JSON.stringify(parsed)) return;
          // 【临时排查-主题闪烁】记录每次后端主题覆盖，定位后移除
          console.warn('[theme-debug] 后端同步主题 scheme=', parsed.themeScheme, 'userId=', user.userId);
          console.trace('[theme-debug] syncUserSettingsFromBackend 调用栈');
          localStg.set('themeSettings', parsed);
          // 同时应用到已初始化的 themeStore（解决登录后 store 已用默认值初始化的问题）
          // themeStore 已在函数顶部导入，此处直接复用
          themeStore.loadThemeSettings?.(parsed);
        } else {
          console.warn('[authStore] 后端 themeSettings 格式非法，忽略:', parsed);
        }
      } catch (e) {
        console.error('[authStore] 解析后端 themeSettings 失败:', e);
      }
    }
  }

  /**
   * 20260608-保存用户设置到后端
   * @param locale 语言设置
   * @param themeSettings 主题设置（JSON字符串）
   *
   * 20260901-修复【不允许重复提交 / 设置保存失败】：
   * 直接访问 /wecom/workbench?_nav=1 等双模式路由（整页加载）时，
   * beforeunload 兜底保存 + 页面启动后 authStore 同步后端主题触发 deep watcher 保存，
   * 会在很短时间内对完全相同的载荷连续 PUT /system/user/settings。
   *
   * 20260902-节流升级 + 配合后端去掉 updateUserSettings 的 @RepeatSubmit：
   * - 相同载荷 5s 内跳过（原方案 A）
   * - 不同载荷但也极短间隔内（<800ms）也跳过，避免"单位时间内一直提交"：
   *   多标签页同时刷新时，各标签 beforeunload 并发补发同内容甚至接近的内容，
   *   后端已不做防重，但大量重复写请求是浪费；deep watcher 会在用户停手约 1.5s 后
   *   补发最新值，故这里节流丢掉的中间态不会被真正丢失。
   */
  async function saveUserSettings(locale?: string, themeSettings?: string, options?: { keepalive?: boolean }) {
    // 2026-09-16 chenweihua：localStg 里 themeSettings 是对象；后端 SysUserBo.themeSettings 是 String。
    // 只改语言时未传第二参会直接塞对象，触发 JSON parse error（START_OBJECT → String）。
    const themeRaw = themeSettings ?? localStg.get('themeSettings');
    let themeStr: string | undefined;
    if (typeof themeRaw === 'string') {
      themeStr = themeRaw;
    } else if (themeRaw != null) {
      try {
        themeStr = JSON.stringify(themeRaw);
      } catch {
        themeStr = undefined;
      }
    }
    const payload = {
      locale: locale || localStg.get('lang') || 'zh-CN',
      themeSettings: themeStr
    };
    const sig = JSON.stringify(payload);
    const now = Date.now();
    const SAME_SIG_WINDOW_MS = 5000; // 相同载荷的窗口期
    const MIN_SEND_GAP_MS = 800; // 任意载荷的最小发送间隔（节流）
    // 读取最近一次调用记录（含 sig、发送时间）。localStorage 跨页面共享，可拦多标签并发
    const last = localStg.get('userSettingsLastSave');
    if (last) {
      const sameSigInWindow = last.sig === sig && now - last.time < SAME_SIG_WINDOW_MS;
      const tooSoon = now - last.time < MIN_SEND_GAP_MS;
      // 20261020-chenweihua：卸载兜底保存的载荷与上一次「已经发出去」的那份完全一致就直接跳过。
      // 卸载期发出的请求，浏览器一律会在控制台打一行 net::ERR_ABORTED（keepalive 通道也一样，
      // 页面销毁时渲染进程被回收），而绝大多数刷新/跳转时用户设置根本没变过，
      // 这行红字纯属噪声、这次 PUT 本身也没有任何意义。
      // 只要确实存在「尚未发出」的变更（卸载时 sig 与上次不同），照旧补发，不会丢最终态。
      const unchangedOnUnload = options?.keepalive === true && last.sig === sig;
      if (sameSigInWindow || tooSoon || unchangedOnUnload) {
        // 窗口期内的重复调用直接放弃；deep watcher 会在静默后补发最新主题，不会丢最终态
        return;
      }
    }
    // 无论后续是否成功，都立即记录本次时间戳，保证刷新/并发场景下节流生效
    localStg.set('userSettingsLastSave', { sig, time: now });
    try {
      if (options?.keepalive) {
        // 20261019-chenweihua：卸载兜底走 fetch keepalive —— 此时页面即将销毁，
        // axios(XHR) 会被浏览器中止（net::ERR_ABORTED），keepalive 通道才能送达。
        // 这里不 await：请求由浏览器接管继续发送，saveUserSettings 立即返回，
        // 语义与原来「beforeunload 里发了就不管了」一致。
        sendUserSettingsOnUnload(payload);
      } else {
        const { error } = await fetchUpdateUserSettings(payload);
        // 20261020-chenweihua：保存失败就撤掉这份「已发送」记录，让卸载兜底还能再补一次。
        // 否则卸载时会因为「相同载荷早发过了」而跳过，把一个失败的保存永久丢掉。
        if (error) {
          localStg.remove('userSettingsLastSave');
        }
      }
    } catch (e: any) {
      // 网络错误静默记录，不弹窗打扰用户（历史防重报错也在此被吞掉，现后端已去防重）
      console.error('[authStore] 保存用户设置到后端失败:', e);
      localStg.remove('userSettingsLastSave');
    }
  }

  /**
   * 20260325-陈伟华-初始化用户信息（应用启动时调用）
   * 说明：检查 token 是否存在，存在则获取用户信息；token 无效则清除状态
   */
  async function initUserInfo() {
    const hasToken = getToken();

    if (hasToken) {
      const result = await getUserInfo();

      // 20261009-chenweihua：只在「凭据确实无效」时清会话。
      // 原实现是 `if (!pass) resetStore()`，而 getUserInfo 一律 return false ——
      // 于是后端重启、网络抖动、单个接口超时，全都被当成「登录过期」，
      // 已登录用户被踢到登录页；等他一刷新，refresh cookie 又换回令牌、
      // 于是又自己弹回主页面。用户看到的正是「明明已登录，却先跳登录页再自己回来」。
      //
      // 'unavailable'（暂时拿不到）时保持现状不动：userInfo 保持原值，
      // 让路由守卫按「已登录」继续放行 —— 顶多是这一屏菜单/昵称暂时不全，
      // 比把人踢出登录态好得多，且下次导航会自然重试。
      if (result === 'unauthorized') {
        resetStore();
      } else if (result === 'unavailable') {
        console.error('[authStore] 取用户信息失败（网络或后端异常），保留当前登录态，不重置');
      }
    }
  }

  return {
    token,
    userInfo,
    isStaticSuper,
    isLogin,
    loginLoading,
    resetStore,
    login,
    logout,
    initUserInfo,
    loginByTokenWithUserInfo,
    saveUserSettings
  };
});
