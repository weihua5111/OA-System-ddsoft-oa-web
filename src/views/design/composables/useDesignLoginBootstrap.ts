/**
 * 20260328-陈伟华-设计器登录引导（SSO + 自动登录 + LoginDialog 状态）
 * 用于 design/App.vue（独立入口）中的 BlankLayout 到 DesignLoginBridge（soybean 集成）共用，
 * 避免集成模式下只渲染 Home 而不挂载 App.vue 导致时 token、登录按钮无效。
 *
 * 【重要】所有 token 均使用 raw 字符串存储：
 * - window.localStorage.getItem/setItem 是原始方法，不做 JSON 编码
 * - localStorage.set/get 是设置器的 JSON 包装，仅用于 sso_user_info 等复杂对象
 * - 必须与 design/request.ts 的 localStorage.get('access_token') 格式一致
 *
 * 20260427-陈伟华-重大修改：
 * 设计器和 OA 是同一个项目，登录状态完全共享，不再需要设计器自己的登录弹框。
 * 所有登录都通过 OA 主应用进行，设计器模块完全依赖主应用的登录状态。
 */
import { nextTick, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
// getSessionToken 必须显式 import：readRawToken/doLoginCheck 都用它取内存令牌，
// 漏 import 时 TS2304 被存量基线吞掉、运行期直接 ReferenceError（本轮实测）
import { getSessionToken, setSessionToken } from '@/utils/auth/tokenStore';
import useI18n from '@/views/design/hooks/useI18n';
import { useAuthStore } from '@/views/design/store/modules/auth';
import { findConfigData } from '@/views/design/api/config';
import { oauthLogin } from '@/views/design/api/oauth';
import { localStorage } from '@/views/design/utils/storage';
import { getDesignLoginUserPayload, isDesignLoginApiSuccess } from '@/views/design/utils/loginCompat';

// soybean 登录后 token 的存储 key（SITE_STORAGE_PREFIX 为空时）
const SOYBEAN_TOKEN_KEY = 'token';
// soybean 用 vue-ls 存 token，会 JSON 编码
const SOYBEAN_TOKEN_VUE_LS = 'pro__Access-Token';

/**
 * 20261002-配置后端化整改：后台返回的系统标题改为内存缓存，不再写入 localStorage。
 * 仅用于路由切换时恢复 document.title，非配置存储。
 */
let cachedSystemTitle = '';
export function getCachedSystemTitle(): string {
  return cachedSystemTitle;
}

/**
 * 20260427-陈伟华-检测是否为 soybean 集成模式
 * 通过判断是否存在 soybean 的 token 存储来判断是否为集成模式
 */
function isSoybeanIntegrated(): boolean {
  // 如果存在 soybean 的 token，说明在集成模式下运行
  const t = window.localStorage.getItem('token');
  if (t) return true;
  const vueLsStr = window.localStorage.getItem(SOYBEAN_TOKEN_VUE_LS);
  if (vueLsStr) return true;
  const userId = window.localStorage.getItem('pro__USER_ID');
  if (userId) return true;
  return false;
}

/**
 * 读取 raw token
 *
 * 令牌只认内存单一真源（tokenStore）；soybean 时代翻 localStorage 的
 * localStg('token') 与 vue-ls 编码值都是长期凭据副本，已随存储改造移除。
 * 曾有残留块引用 isSoybeanIntegrated 的局部变量 vueLsStr（未定义，
 * TS2304 被存量基线吞掉），无内存令牌时执行到即 ReferenceError，
 * 连累 doLoginCheck 中断——清理时必须连使用块一起删，只删声明会留下这种坑
 */
function readRawToken(): string | null {
  const a = getSessionToken();
  if (a && a.length > 0 && !a.startsWith('{') && !a.startsWith('[')) {
    return a;
  }
  return null;
}

function persistToken(token: string) {
  // 写两个 key，确保设置器 request 和 soybean guard 都能读到
  setSessionToken(token); // raw，request.ts 不读这个，但 guard 备用
}

export function useDesignLoginBootstrap() {
  const { messages } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const authStore = useAuthStore();

  // 20260427-陈伟华-修复：集成模式下永远不显示登录弹框
  // 设计器和 OA 是同一个项目，登录状态完全共享
  const isIntegratedMode = isSoybeanIntegrated();
  const loginDialogVisible = ref(false); // 集成模式下始终为 false
  const targetRoute = ref('');

  function normalizePathNoTrail(p: string): string {
    return (p || '/').replace(/\/$/, '') || '/';
  }

  function isStandalonePreviewPath(path: string): boolean {
    const p = normalizePathNoTrail(path);
    if (p === '/design/preview' || p.startsWith('/design/preview/')) return true;
    if (p === '/preview') return true;
    return false;
  }

  function isStandalonePreviewFromAddressBar(): boolean {
    return isStandalonePreviewPath(window.location.pathname);
  }

  function handleLoginDialogClose(visible: boolean) {
    loginDialogVisible.value = visible;
    if (!visible) {
      targetRoute.value = '';
    }
  }

  function handleDesignLoginSuccess() {
    loginDialogVisible.value = false;
    targetRoute.value = '';
  }

  async function syncLoginState(token: string, userName: string) {
    setSessionToken(token);
    window.dispatchEvent(new CustomEvent('design:auth-ready'));
    // 更新 design userStore
    const { useUserStore } = await import('@/views/design/store');
    const userStore = useUserStore();
    userStore.loginStatus = true;
    userStore.username = userName;
    // 更新 design authStore
    authStore.isLoggedIn = true;
    authStore.ssoVerified = true;
    authStore.setLoginMethod('trunk');
    authStore.userInfo = { userId: userName, username: userName, token };
    // 20261112-chenweihua：sso_user_info 只存展示字段，token 不落盘（审计 C4）——
    // 任何 XSS 都能读 localStorage，凭据真源只保留在内存 tokenStore
    localStorage.set('sso_user_info', JSON.stringify({ userId: userName, username: userName }));
    localStorage.set('sso_last_verify', Date.now().toString());
  }

  const doAutoLogin = async (): Promise<boolean> => {
    try {
      const isDev = import.meta.env.DEV || import.meta.env.MODE === 'development';
      if (isDev) {
        const result = (await oauthLogin({
          username: 'admin',
          password: 'admin123',
          ua: '07A4262F562EC8915F862F91AF268FE6',
          qianduanbaohao: 'OA_WEB_1.0',
          origin: window.location.origin
        })) as any;
        if (isDesignLoginApiSuccess(result)) {
          const userResult = getDesignLoginUserPayload(result) ?? (result as { data?: Record<string, unknown> }).data;
          if (!userResult) {
            return false;
          }
          const token = (userResult.tokenValue || userResult.access_token) as string;
          const userName = userResult.loginName || userResult.name || (userResult.user && userResult.user.username);
          syncLoginState(token, userName as string);
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  };

  async function setBrowserTitleAndIcon() {
    try {
      const res = await findConfigData();
      const data = res.data?.data || res.data;
      if (data) {
        if (data.systemTitle) {
          document.title = data.systemTitle;
          cachedSystemTitle = data.systemTitle;
        }
        if (data.systemTitleIcon) {
          let iconUrl = data.systemTitleIcon;
          if (iconUrl.startsWith('/upload') || iconUrl.startsWith('/userfiles')) {
            iconUrl = `/api${iconUrl}`;
          }
          const link = document.querySelector("link[rel*='icon']") as HTMLLinkElement;
          if (link) {
            link.href = iconUrl;
          } else {
            const newLink = document.createElement('link');
            newLink.rel = 'icon';
            newLink.type = 'image/x-icon';
            newLink.href = iconUrl;
            document.head.appendChild(newLink);
          }
        }
      }
    } catch {
      // 静默失败
    }
  }

  /**
   * 20260427-陈伟华-修复：集成模式下不执行登录检查
   * 设计器和 OA 是同一个项目，登录状态完全共享。
   * 集成模式下只同步主应用的 token，不再显示登录弹框。
   */
  async function doLoginCheck() {
    // 集成模式下跳过所有登录检查
    if (isIntegratedMode) {
      // 同步主应用的 token
      const mainToken = readRawToken();
      if (mainToken) {
        setSessionToken(mainToken);
        window.dispatchEvent(new CustomEvent('design:auth-ready'));
        try {
          const { useUserStore } = await import('@/views/design/store');
          useUserStore().loginStatus = true;
        } catch {
          /* ignore */
        }
      }
      // 设置浏览器标题
      setBrowserTitleAndIcon();
      // 集成模式下永远不显示登录弹框
      loginDialogVisible.value = false;
      return;
    }

    // 以下是独立模式（设计器独立运行）的登录逻辑
    await router.isReady();
    await nextTick();

    const mainToken = readRawToken();
    if (mainToken) {
      setSessionToken(mainToken);
      window.dispatchEvent(new CustomEvent('design:auth-ready'));
      try {
        const { useUserStore } = await import('@/views/design/store');
        useUserStore().loginStatus = true;
      } catch {
        /* ignore */
      }
    }

    const previewFromBar = isStandalonePreviewFromAddressBar();
    if (previewFromBar) {
      targetRoute.value = window.location.pathname + window.location.search;
    } else {
      targetRoute.value = route.fullPath;
      if (targetRoute.value === '/design/' || targetRoute.value === '/design') {
        targetRoute.value = '/design/editor';
      }
    }

    if (previewFromBar && getSessionToken()) {
      loginDialogVisible.value = false;
      void authStore.verifySso().catch(() => false);
      void doAutoLogin();
      return;
    }

    const ssoPromise = authStore.verifySso();
    const autoLoginPromise = doAutoLogin();
    const [ssoSuccess, autoLoginSuccess] = await Promise.all([ssoPromise, autoLoginPromise]);

    if (previewFromBar) {
      if (autoLoginSuccess) {
        authStore.cancelVerify();
        authStore.setLoginMethod('trunk');
        loginDialogVisible.value = false;
        authStore.startTrunkSyncCheck();
        window.dispatchEvent(new CustomEvent('design:auth-ready'));
        return;
      }
      if (ssoSuccess) {
        loginDialogVisible.value = false;
        window.dispatchEvent(new CustomEvent('design:auth-ready'));
        return;
      }
      loginDialogVisible.value = true;
      return;
    }

    if (autoLoginSuccess) {
      authStore.cancelVerify();
      authStore.setLoginMethod('trunk');
      loginDialogVisible.value = false;
      authStore.startTrunkSyncCheck();
      window.dispatchEvent(new CustomEvent('design:auth-ready'));
      const currentPath = route.fullPath;
      const stayOnPreview = isStandalonePreviewPath(route.path) || isStandalonePreviewFromAddressBar();
      if (!stayOnPreview && currentPath !== targetRoute.value && targetRoute.value) {
        router.replace(targetRoute.value).catch(() => {});
      }
      return;
    }

    if (ssoSuccess) {
      loginDialogVisible.value = false;
      window.dispatchEvent(new CustomEvent('design:auth-ready'));
      const currentPath = route.fullPath;
      const stayOnPreviewSso = isStandalonePreviewPath(route.path) || isStandalonePreviewFromAddressBar();
      if (!stayOnPreviewSso && currentPath !== targetRoute.value && targetRoute.value) {
        router.replace(targetRoute.value).catch(() => {});
      }
      return;
    }

    loginDialogVisible.value = true;
  }

  return {
    messages,
    loginDialogVisible,
    targetRoute,
    handleLoginDialogClose,
    handleDesignLoginSuccess,
    doLoginCheck,
    setBrowserTitleAndIcon
  };
}
