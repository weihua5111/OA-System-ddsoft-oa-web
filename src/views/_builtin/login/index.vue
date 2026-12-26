<script setup lang="ts">
/**
 * 20260325-陈伟华：登录页面入口
 * 功能：
 *   1. 渲染登录表单界面，支持多种登录模块（密码/验证码/SSO/注册/重置密码）。
 *   2. 处理 SSO 回调：解析 URL 参数，写入双地存储，跳转主页
 *   3. 20260812-新增：读取后端登录页设置，动态应用配置（logo、背景、文案等）
 *
 * 【SSO 回调流程】：
 *   SSO Center 登录成功后回调本页面，URL 携带 token 和 user 参数：
 *   http://xxx/login?token=xxx&user=yyy&backend=ruoyi
 *   - token: JWT Token
 *   - user: 用户信息 JSON（已 URL 编码）
 *   - backend: 当前后台类型
 *
 * 【统一登录机制】：
 *   SSO 回调成功后：
 *   - 令牌只写内存单一真源（utils/auth/tokenStore.ts），刷新页面靠 HttpOnly 的
 *     refresh cookie 换发；不再写 SSO 统一存储的 sso_token —— 令牌落盘等于把长期
 *     凭据交给任意注入脚本。兄弟应用请改走 POST /auth/refresh 或一次性 URL 交接。
 *   - localStorage 仍写 sso_user / login_type / sso_backend 等非凭据标记，供跨应用识别。
 */

import { computed, onMounted, ref, shallowRef, watch } from 'vue';
import type { Component } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useAuthStore } from '@/store/modules/auth';
import { getToken } from '@/store/modules/auth/shared';
import { splitRedirectLocation, useRouterPush } from '@/hooks/common/router';
import { normalizeCustomLoginRoute, resolveForcedLoginTemplate } from '@/utils/auth/customLoginEntryCore';
import { createSsoState, verifySsoState } from '@/utils/auth/ssoState';
// 20261120-chenweihua：原 login-background.svg 的 import 从未被使用（模板里没有引用），
// 但文件放在 src/assets/svg-icon 下会被 vite-plugin-svg-icons 打进全局雪碧图，
// 所有页面（含首页）都要为它多下载约 192KB。现文件已移到 src/assets/images，
// 这里直接删掉这条死 import，雪碧图不再包含它。
import { getDefaultConfig, useLoginSettings } from '@/views/_common/svc-login-settings/composables/useLoginSettings';
import type { LoginTemplateConfig, LoginTemplateId } from '@/views/_common/svc-login-settings/types';
import { useEulaAgreement } from '@/components/EulaAgreement/useEulaAgreement';
// 20260817-性能优化（4-H）：登录页兜底骨架屏，仅在无任何可用配置时防白屏
import Skeleton from '@/components/Skeleton/skeleton.vue';

interface Props {
  /** The login module */
  module?: UnionKey.LoginModule;
}

const props = defineProps<Props>();
const route = useRoute();
const router = useRouter();

const appStore = useAppStore();
const themeStore = useThemeStore();
const authStore = useAuthStore();
const { redirectFromLogin } = useRouterPush();
const { agreed: eulaAgreed } = useEulaAgreement();

// 20261112-chenweihua：登录表单由模板组件内部各自 import（统一是 PwdLogin），本页的
// moduleMap 从未参与渲染；它带来的 6 个静态 import 只把整批表单依赖钉进 dev 首屏模块图，故移除。

// 20260812-登录页设置：读取后端保存的配置
const { settings, load: loadLoginSettings } = useLoginSettings();
const loginConfig = ref<LoginTemplateConfig | null>(null);
const activeTemplateId = ref<string>('system');
// 20260825-性能优化(4-G)：模板内部是"非响应式"读取 config（const config = props.config || 默认值），
// 后台配置更新后必须通过变更 key 强制重挂载模板，新配置才能生效。
const configVersion = ref(0);
// 20260825-性能优化(4-G)：仅当"无任何可用配置"（理论上不会发生，默认配置始终兜底）时才显示骨架屏
const isLoadingConfig = ref(true);

/**
 * 20261013-chenweihua：URL 强制指定的内置登录模板（`/login/fallback`、`/login/feishu` …）。
 *
 * 空串 = 没指定，走后台配置的 activeTemplate。非空 = 人工兜底通道：
 * 无视 activeTemplate（含 custom），强制渲染该内置模板。
 *
 * 这是配置失效时唯一不依赖任何配置的自救入口 —— 不读 localStorage、不请求后端，
 * 因此后端挂了 / localStorage 被清 / 自定义页面坏了，这一步依然能得到一个可用登录表单。
 */
const forcedTemplateId = computed(() => {
  // 优先走路由 props / params；再兜底从 path 尾段解析。
  // 兜底不是冗余：冷启动首帧动态路由尚未注册时 params 可能是空对象，
  // 拿不到 module 时页面会退化成「跟随配置」——配了「全自定义」就会被
  // redirectToCustomEntry 跳走，正是显式敲 /login/<样式> 要避免的行为。
  const fromRoute = resolveForcedLoginTemplate(props.module || route.params.module);
  if (fromRoute) return fromRoute;
  const fromPath = route.path.startsWith('/login/') ? route.path.slice('/login/'.length) : '';
  return resolveForcedLoginTemplate(fromPath);
});

/**
 * 20261013-chenweihua：解析本次要渲染的模板 ID。
 *
 * 优先级：`/login/<id>` 强制指定 > 后台配置的 activeTemplate。
 * 强制指定时永远返回一个内置模板 id（resolveForcedLoginTemplate 保证），
 * 因此 `activeId === 'custom'` 的让位逻辑不会误伤这条通道。
 */
function resolveActiveTemplateId(): LoginTemplateId {
  return forcedTemplateId.value || settings.value.activeTemplate;
}

/**
 * 20261025-性能优化(4-G)：登录页配置"先渲染后更新"（与 20260817 方案对齐）。
 * 1) useLoginSettings() 创建 settings 时已同步读取 localStorage（首次访问则用默认配置），
 *    setup 中同步调用 applyLoginConfig()，首帧即渲染真实模板，不被后端配置接口阻塞；
 * 2) 后台调用 loadLoginSettings() 拉取后端最新配置（不 await），
 *    返回后再次 applyLoginConfig()：配置有变化才重挂载模板更新，无变化则零重渲染、零闪烁。
 *
 * @param force 强制应用（首次渲染用）
 */
function applyLoginConfig(force = false) {
  const activeId = resolveActiveTemplateId();
  const config = settings.value.templates?.[activeId];
  if (!config) {
    // 兜底：无任何可用配置时保持骨架屏防白屏（正常流程不会走到这里）
    //
    // 20261013-chenweihua：但强制通道（/login/fallback 等）例外 ——
    // 逃生入口卡在骨架屏等于没有逃生入口。这里改用 getDefaultConfig 的出厂默认配置，
    // 它是纯代码常量、不依赖 localStorage 也不依赖后端，因此一定能渲染出可用的登录表单。
    // 触发条件虽然罕见（localStorage 里缺该模板的条目，如手改过存储或旧版本残留），
    // 但代价只是「配置不还原」，换来的是这条通道在任何状态下都出得来登录表单。
    if (forcedTemplateId.value) {
      activeTemplateId.value = forcedTemplateId.value;
      loginConfig.value = getDefaultConfig(forcedTemplateId.value);
      configVersion.value += 1;
      isLoadingConfig.value = false;
      return;
    }
    isLoadingConfig.value = true;
    return;
  }
  // 20261013-chenweihua：选中「全自定义」时，本页不该渲染任何内置模板。
  // 正常路径下守卫已在导航阶段把未登录用户直接送到自定义路由、根本不会进本页；
  // 这里处理的是「已登录状态下手动访问 /login」等旁路：立即让位，避免闪一个默认模板。
  //
  // forcedTemplateId 非空时上面的 resolveActiveTemplateId() 已返回内置模板 id，
  // activeId 根本不会是 'custom'，所以 /login/fallback 天然不受这条让位逻辑影响。
  if (activeId === 'custom') {
    redirectToCustomEntry();
    return;
  }
  const changed = activeTemplateId.value !== activeId || JSON.stringify(loginConfig.value) !== JSON.stringify(config);
  if (changed || force) {
    activeTemplateId.value = activeId;
    loginConfig.value = config;
    configVersion.value += 1;
  }
  isLoadingConfig.value = false;
}

/**
 * 20261013-chenweihua：把用户送到管理员配置的自定义登录路由。
 *
 * 路由不可用（未配置 / 已被删除 / 需要登录才能访问）时不跳转、也不清登录态 ——
 * 本页退回渲染当前内置模板，保证管理员始终有一条能进系统的路。
 */
function redirectToCustomEntry() {
  const customRoute = normalizeCustomLoginRoute(settings.value.templates?.custom?.customRoute);
  if (!customRoute) {
    isLoadingConfig.value = false;
    return;
  }
  const resolved = router.resolve(customRoute);
  if (!resolved.name || resolved.name === 'not-found' || resolved.matched.length === 0) {
    console.warn(`[login] 自定义登录路由「${customRoute}」不可访问，保留内置登录页`, resolved.name);
    isLoadingConfig.value = false;
    return;
  }
  if (route.path === customRoute || route.path === resolved.path) {
    // 已经在自定义路由上（该页自行跳到 /login 的极端情况）：不再重复跳，避免循环
    isLoadingConfig.value = false;
    return;
  }
  const { path, query, hash } = splitRedirectLocation(customRoute);
  void router.replace({ path, query, hash });
}

// 20260825-性能优化(4-G)：先渲染（同步应用本地缓存/默认配置），
// 再后台更新（后端接口返回后，配置有变化才重挂载模板）。
applyLoginConfig(true);

// 20261013-chenweihua：`/login/fallback` 等强制通道下不去拉后台配置。
//
// 两个原因：
// 1. 渲染结果不依赖它 —— applyLoginConfig 已被 forcedTemplateId 钉死成内置模板，
//    后端返回什么都不改变渲染内容，纯属多余请求；
// 2. 更关键的是，loadLoginSettings 在后端不可达时会弹「连接后台服务失败」错误提示。
//    而「后端挂了 / 自定义登录页坏了」恰恰是用户敲这条 URL 的时刻 —— 此时最不该
//    往逃生通道上盖一层错误弹窗。
if (!forcedTemplateId.value) {
  void loadLoginSettings().then(() => applyLoginConfig());
}

// 20261112-chenweihua：7 个模板合计 3400+ 行，原先全量静态 import 却只渲染其中一个，
// dev 下会把 7 份模板一起钉进首屏模块图。改成按 activeTemplateId 只取当前一个。
const templateLoaders: Record<string, () => Promise<Component>> = {
  system: () => import('@/views/_common/svc-login-settings/templates/template-4-system.vue').then(m => m.default),
  default: () => import('@/views/_common/svc-login-settings/templates/template-1-default.vue').then(m => m.default),
  feishu: () => import('@/views/_common/svc-login-settings/templates/template-2-feishu.vue').then(m => m.default),
  modern: () => import('@/views/_common/svc-login-settings/templates/template-3-modern.vue').then(m => m.default),
  darktech: () => import('@/views/_common/svc-login-settings/templates/template-5-darktech.vue').then(m => m.default),
  minimal: () => import('@/views/_common/svc-login-settings/templates/template-6-minimal.vue').then(m => m.default),
  gradient: () => import('@/views/_common/svc-login-settings/templates/template-7-gradient.vue').then(m => m.default)
};

const templateReady = ref(false);
// 20261112-chenweihua：Skeleton 只作 :is 的非空占位，加载态由 v-if 拦截，不会真的当模板渲染
const currentTemplateComponent = shallowRef<Component>(Skeleton);
let templateLoadSeq = 0;

// 20261112-chenweihua：后台配置回源可能改 activeTemplateId。序号只认最后一次请求，避免
// 旧模板慢返回覆盖新模板；切换期间留着旧组件，登录页不闪回骨架屏。
async function loadTemplateComponent(id: string) {
  templateLoadSeq += 1;
  const seq = templateLoadSeq;
  const loader = templateLoaders[id] || templateLoaders.system;
  try {
    const component = await loader();
    if (seq === templateLoadSeq) {
      currentTemplateComponent.value = component;
      templateReady.value = true;
    }
  } catch {
    // 20261112-chenweihua：单个模板加载失败不能让登录页永久停在骨架屏，退回 system 逃生模板
    if (seq === templateLoadSeq && loader !== templateLoaders.system) {
      await loadTemplateComponent('system');
    }
  }
}

watch(activeTemplateId, loadTemplateComponent, { immediate: true });

const SSO_PENDING_KEY = '__ruoyi_sso_pending';

/**
 * 20261114（审计 B5）：URL 直传令牌默认关闭，与 router/guard/route.ts 保持一致。
 * 未完成 ticket 改造的历史 SSO center 可临时设 VITE_SSO_LEGACY_URL_TOKEN=Y。
 */
const LEGACY_URL_TOKEN_ENABLED = import.meta.env.VITE_SSO_LEGACY_URL_TOKEN === 'Y';

// 20260824-新增：EULA 勾选前的挂起状态（SSO 自动跳转 / SSO 回调登录都等勾选后才执行）
const ssoRedirectPending = ref(false);
const pendingSsoLogin = ref<{ token: string; userStr: string | null; backend: 'srjeeping' | 'ruoyi' | null } | null>(
  null
);

/** 解析 SSO 回调中的 user（兼容 searchParams 一次编码与历史双次编码） */
function parseSsoUserFromQuery(raw: string | null): (Api.System.User & { roles: string[] }) | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Api.System.User & { roles: string[] };
  } catch {
    try {
      return JSON.parse(decodeURIComponent(raw)) as Api.System.User & { roles: string[] };
    } catch {
      return null;
    }
  }
}

/**
 * 20260325-陈伟华：【端口跳转 SSO】执行跳转到统一登录中心
 */
function handleSsoRedirect() {
  const ssoBase = (import.meta.env.VITE_SSO_URL as string | undefined)?.trim();
  if (!ssoBase) return;
  // 已从 SSO 跳转但仍无 token（参数丢失被拦截）：不再自动跳转，避免循环
  if (sessionStorage.getItem(SSO_PENDING_KEY) === '1') {
    sessionStorage.removeItem(SSO_PENDING_KEY);
    console.warn('[SSO] 已从统一登录中心返回但未携带 token，请检查 SSO 回调 URL 或改用本地账号登录');
    return;
  }
  sessionStorage.setItem(SSO_PENDING_KEY, '1');
  const callback = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  const appId = import.meta.env.VITE_APP_ID || '';
  // 20261112-chenweihua：携带随机 state，回调校验一致性防登录 CSRF（审计 M1）
  const state = createSsoState();
  // 20261113-chenweihua：携带 clientId 供 center 绑定票据（审计 A），交换时校验一致
  const clientId = import.meta.env.VITE_APP_CLIENT_ID || '';
  const target = `${ssoBase.replace(/\/$/, '')}/login?redirect=${encodeURIComponent(callback)}&appId=${encodeURIComponent(appId)}&state=${encodeURIComponent(state)}&clientId=${encodeURIComponent(clientId)}`;
  window.location.replace(target);
}

/**
 * 20260325-陈伟华：【统一登录】处理 SSO 回调登录：写入双地存储并跳转主页
 */
async function handleSsoLoginCallback(token: string, userStr: string | null, backend?: 'srjeeping' | 'ruoyi' | null) {
  let user: (Api.System.User & { roles: string[] }) | null = null;
  if (userStr) {
    user = parseSsoUserFromQuery(userStr);
    if (!user) {
      console.error('[SSO] 解析用户信息失败，原文 user 长度:', userStr?.length);
    }
  }

  if (user) {
    // 20260325-陈伟华：【统一登录】写入双地存储（SSO 统一 + app 本地），并直接写入 userInfo（避免重复 API 请求）
    // 保留 SSO 回调历史字段名 expires_in（LoginToken 类型声明为 expire_in），
    // 仅在编译期断言为 LoginToken，运行时对象键不变。
    const loginToken = {
      access_token: token,
      refresh_token: '',
      expires_in: 7200
    } as Api.Auth.LoginToken;
    await authStore.loginByTokenWithUserInfo(loginToken, user, backend || undefined);

    // 20260430-修复：恢复原始 redirect 参数（从 SSO 跳转前保存）
    const originalRedirect = sessionStorage.getItem('__sso_original_redirect');
    if (originalRedirect) {
      // 将原始 redirect 参数加回 URL，以便 redirectFromLogin 能正确读取
      window.history.replaceState(
        {},
        document.title,
        `${window.location.pathname}?redirect=${encodeURIComponent(originalRedirect)}`
      );
      sessionStorage.removeItem('__sso_original_redirect');
    }

    // 登录成功后跳转到主页（redirectFromLogin 会读取 redirect= 参数）
    await redirectFromLogin(true);
  }
}

// 20260325-陈伟华：SSO 回调处理：解析 URL 参数，同时写入双地存储并跳转主页
onMounted(async () => {
  // 20260825-性能优化(4-G)：登录设置已在 setup 中"先渲染 + 后台更新"，此处不再 await 阻塞渲染。
  // SSO 回调解析本身只依赖 URL 参数与本地 token，与登录页配置无关。

  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  const error = params.get('error');
  const userStr = params.get('user');
  const backend = params.get('backend') as 'srjeeping' | 'ruoyi' | null;

  // 20261114（审计 B5）：URL 直传令牌默认停用；仍开启时必须通过严格 state 校验
  // （verifySsoState 现在对「无 pending state」也返回 false，防会话固定）。
  if (token && (!LEGACY_URL_TOKEN_ENABLED || !verifySsoState(params.get('state')))) {
    console.warn('[SSO] URL 直传令牌已停用或 state 校验失败，已拒绝本次登录交接');
    sessionStorage.removeItem(SSO_PENDING_KEY);
    window.history.replaceState({}, document.title, window.location.pathname);
    return;
  }

  // 解析失败
  if (error) {
    console.warn('[SSO] 登录失败:', decodeURIComponent(error));
    sessionStorage.removeItem(SSO_PENDING_KEY);
    window.history.replaceState({}, document.title, window.location.pathname);
    return;
  }

  // 已从本域恢复登录（例如刷新），交给路由守卫
  if (getToken() && !token) {
    sessionStorage.removeItem(SSO_PENDING_KEY);
    return;
  }

  // SSO 回调成功：清除以待后续 SSO 返回标识，避免循环
  if (token) {
    sessionStorage.removeItem(SSO_PENDING_KEY);
  }

  // 20260824-新增：未同意 EULA 前，SSO 回调登录挂起，等勾选后再执行
  if (token) {
    if (!eulaAgreed.value) {
      pendingSsoLogin.value = { token, userStr, backend };
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }
    await handleSsoLoginCallback(token, userStr, backend);
    // 清理 URL 参数（避免刷新页面重复处理）
    window.history.replaceState({}, document.title, window.location.pathname);
    return;
  }

  /**
   * 20260325-陈伟华：【端口跳转 SSO】无 token 时自动跳转 SSO Center
   * 原因：9000 和 9527 不同 origin，localStorage 不共享；必须从 SSO 登录页发起 redirect 回参并携带 token
   * 关闭方式：在 env 中设置 VITE_SSO_AUTO_REDIRECT=N（仅用本地账号登录）
   */
  const ssoBase = (import.meta.env.VITE_SSO_URL as string | undefined)?.trim();
  const ssoAutoOff = import.meta.env.VITE_SSO_AUTO_REDIRECT === 'N';
  const moduleKey = (props.module ||
    (route.params.module as string | undefined) ||
    'pwd-login') as UnionKey.LoginModule;
  const skipSsoRedirectModules: UnionKey.LoginModule[] = ['register', 'reset-pwd', 'code-login', 'bind-wechat'];
  // 20261013-chenweihua：强制通道（/login/fallback、/login/<模板id>）必须留在本地登录页。
  //
  // 它的全部意义就是「其他路都走不通时，这里还能手动敲进来」——若被自动跳去 SSO Center，
  // 而 SSO Center 恰好也挂了（或用户就是想用本地账号密码登录），逃生通道等于不存在。
  // 用户既然显式敲了这条 URL，就尊重这个意图，不做任何自动跳转。
  const shouldSsoDiscover =
    !forcedTemplateId.value &&
    !skipSsoRedirectModules.includes(moduleKey) &&
    !token &&
    !error &&
    ssoBase &&
    !ssoAutoOff;
  if (shouldSsoDiscover) {
    // 20260824-新增：未同意 EULA 前不自动跳转 SSO，先让用户看到并勾选协议
    if (!eulaAgreed.value) {
      ssoRedirectPending.value = true;
      return;
    }
    handleSsoRedirect();
  }
});

// 20260824-新增：勾选 EULA 后，执行挂起的 SSO 自动跳转或回调登录
watch(
  eulaAgreed,
  val => {
    if (!val) return;
    if (pendingSsoLogin.value) {
      const { token, userStr, backend } = pendingSsoLogin.value;
      pendingSsoLogin.value = null;
      handleSsoLoginCallback(token, userStr, backend);
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }
    if (ssoRedirectPending.value) {
      ssoRedirectPending.value = false;
      handleSsoRedirect();
    }
  },
  { immediate: false }
);
</script>

<template>
  <!-- 20261112-chenweihua：模板按需加载后，加载窗口也要靠这层骨架兜住，避免露白 -->
  <div v-if="isLoadingConfig || !templateReady" class="login-skeleton">
    <div class="login-skeleton__card">
      <Skeleton type="circle" height="56px" width="56px" />
      <Skeleton type="text" height="18px" width="45%" />
      <div class="login-skeleton__form">
        <Skeleton type="rect" height="40px" />
        <Skeleton type="rect" height="40px" />
      </div>
      <Skeleton type="rect" height="40px" border-radius="4px" />
    </div>
  </div>
  <!-- 20260812-配置就绪后，根据配置动态渲染对应的模板组件 -->
  <!--
 20260825-性能优化(4-G)：key 含 configVersion，后台拉取的后端配置与当前渲染不同时
       强制重挂载模板（模板内部非响应式读取 config），确保"后更新"真正生效
-->
  <component
    :is="currentTemplateComponent"
    v-else
    :key="`${activeTemplateId}-${configVersion}`"
    :config="loginConfig"
  />
</template>

<style scoped>
/* 20260817-性能优化（4-H）：登录页兜底骨架屏布局（与配置解耦的通用形状） */
.login-skeleton {
  width: 100vw;
  height: 100vh;
  background: rgb(var(--container-bg-color));
  display: flex;
  align-items: center;
  justify-content: center;
}

.login-skeleton__card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;
  max-width: 360px;
  padding: 24px;
}

.login-skeleton__form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}
</style>
