<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NConfigProvider, darkTheme } from 'naive-ui';
import type { WatermarkProps } from 'naive-ui';
import { appState } from '@/store/appState';
// 20261117-chenweihua：全局「真闲」预加载调度器（设计器/RevoGrid/预览宿主/IM/路由组件/大库统一收口）
import { startIdleScheduler } from '@/utils/idle-preload';
import { refreshSessionToken } from '@/utils/auth/tokenStore';
import { installFilePreviewAutoOpen } from '@/components/file-viewer/file-preview-auto';
// 20261113-chenweihua：IM 悬浮球全局宿主，挂在根组件、与布局无关，保证 base/blank 所有登录页都显示（详见组件头注释）
// 20261214：改为异步组件（见下方 ImFloatGlobal 定义处注释），预览深链不渲染。
// 20261117-chenweihua：访问弹框的站内直达判定必须在应用启动时注册（全屏/独立访问页不渲染 GlobalMenu）
import { ensureMenuPopupCheck } from '@/layouts/modules/global-menu/composables/use-default-menu';
import {
  isPreviewLikelyNeededAt,
  registerFilePreviewHostLauncher,
  requestFilePreviewHost,
  unregisterFilePreviewHostLauncher,
  useFilePreviewHostRequested
} from '@/components/file-viewer/host-bootstrap';
// 20261214：只读预览深链的「轻装」判定（按 pathname，不依赖路由注册状态）
import { isStudioPreviewPathname } from '@/views/studio/route';
import { useThemeStore } from './store/modules/theme';
import { useAppStore } from './store/modules/app';
import { useSiteSettingsStore } from './store/modules/site-settings';
import { useAuthStore } from './store/modules/auth';
import { naiveDateLocales, naiveLocales } from './locales/naive';

// 两个弹层都是 NModal :show 自守卫：关闭时不输出任何 DOM，异步化不会出现可见元素迟到或撑开布局。
// 首屏只保留组件壳，模板/逻辑等用户真正触发弹框时才下载。
const MenuVisitPopup = defineAsyncComponent(
  () => import('@/layouts/modules/global-menu/components/MenuVisitPopup.vue')
);
const MenuPasswordModal = defineAsyncComponent(
  () => import('@/layouts/modules/global-menu/components/MenuPasswordModal.vue')
);

/**
 * 20261214：IM 悬浮球改异步组件。
 *
 * 原来它是静态 import，IM 整条依赖图（im store / useImBootstrap / 会话与消息接口）会跟着
 * App.vue 进所有页面的首屏 —— 包括只读预览深链。实测预览页首屏后仍在发 IM 会话/历史/黑名单等
 * 十余个请求，与预览内容毫无关系。改成异步后：渲染时才下载 chunk（悬浮球仍在所有页面显示，
 * 只是晚一个 chunk 的时间），预览深链则完全不渲染、整条 IM 链不进首屏。
 */
const ImFloatGlobal = defineAsyncComponent(() => import('@/views/_business/im/im/components/ImFloatGlobal.vue'));
// 20261226-chenweihua：全局 AI 悬浮助手改为 App 级异步组件，覆盖 layout.base 与 /audit 等独立外壳；
// 全站只此一个悬浮入口，/audit 通过 floatingProvider 接管的领域 Copilot 也由它触发。
const AiFloatingAssistant = defineAsyncComponent(() => import('@/components/AiFloatingAssistant/index.vue'));

// 代码高亮只在真正渲染代码块时才需要，首屏不下载语言包；
// 类型级 import 不会把 highlight.js 拉回静态依赖图。
type HljsInstance = (typeof import('highlight.js/lib/core'))['default'];
const hljsInstance = shallowRef<HljsInstance | undefined>(undefined);

/** 2026-10-08 chenweihua：定时刷新 token 间隔（毫秒）
 * 策略：后端 access token 有效期约 1 小时，refresh cookie 同周期。
 * 每 10 分钟主动刷新一次，1 小时内至少刷新 5-6 次，确保用户不退出时 token 始终有效。
 */
const TOKEN_REFRESH_INTERVAL = 10 * 60 * 1000; // 10 分钟

/**
 * 预览宿主按需加载。
 *
 * 注意这里刻意绕过 '@components/file-viewer' 的 barrel：那个入口同步 re-export 了
 * CascadeFilePreviewModal，走 barrel 会把弹层一起拉回首屏依赖图。只引具体文件，
 * 且 host-bootstrap 本身只依赖 vue，保证这条链在触发前始终是轻的。
 */
const FilePreviewHost = defineAsyncComponent(() => import('@/components/file-viewer/FilePreviewHost.vue'));

/** 宿主是否已被请求加载（路由白名单 / 用户意图 / 空闲兜底三条通道置位） */
const previewHostRequested = useFilePreviewHostRequested();

defineOptions({
  name: 'App'
});

const themeStore = useThemeStore();
const appStore = useAppStore();
const siteSettingsStore = useSiteSettingsStore();
const authStore = useAuthStore();
const route = useRoute();
const router = useRouter();

/**
 * 20261214：当前是不是 Studio 只读预览深链（/studio/preview/:projectId[/:pageId]）。
 *
 * 预览是「发给别人看的一屏」：不需要 IM 悬浮球、菜单访问弹框、文件预览宿主与代码高亮。
 * 这些宿主过去挂在根组件上无条件渲染，实测把 IM/菜单整条依赖图拖进预览首屏，
 * 首屏后还在持续发 IM 会话、历史消息、黑名单等无关请求。
 *
 * 为什么不能只看 route.path：App 挂载早于首次导航落定，首帧 route.path 还是 '/'，
 * 用它判定会让 IM 悬浮球先渲染一帧 —— bootstrapImRuntime 一旦跑起来就已经在发请求了，
 * 之后 v-if 再把它关掉也于事无补。所以再叠一条「入口 pathname 就是预览深链」的静态判定。
 */
const entryIsStudioPreview = isStudioPreviewPathname(
  typeof window === 'undefined' ? '' : window.location.pathname || ''
);
const isStudioPreviewRoute = computed(() => entryIsStudioPreview || isStudioPreviewPathname(route.path || ''));

// 20261117-chenweihua：访问弹框的 afterEach 判定原先挂在 useDefaultMenu（GlobalMenu 渲染时才执行）上，
// 全屏首屏直连 / 刷新 / meta.standalone 独立访问页都没有 GlobalMenu → 判定从没注册 → 配了弹框也不弹。
// 这里在应用启动时注册一次（内部幂等，且会补记当前路由，登录后的首次落点也能判定）。
// 20261214：只读预览深链不注册 —— 它一启动就会拉默认菜单（fe/sys/menu/type/default + getMenuByMenuType），
// 预览页没有菜单可点，这两个请求纯属白打。
if (!entryIsStudioPreview) {
  ensureMenuPopupCheck(router);
}

/**
 * 监听登录状态，登录完成后加载站点设置。
 *
 * 背景：App.vue 挂载时路由守卫可能尚未完成鉴权，此时调用 initLoad() 会因 401 失败。
 * 修复：使用 watch 监听 authStore.isLogin，登录确认后再加载，确保 API 请求携带有效 token。
 *
 * 20260822-性能优化-登录后请求削峰：站点设置已有 localStorage 兜底
 * （index.html 内联脚本在首帧前就应用了缓存的标题/加载文字），
 * 服务端同步请求不属于首屏关键路径，推迟到浏览器空闲时发起，
 * 避免与登录后的菜单/工作台请求挤占同一时间窗口。
 */
watch(
  () => authStore.isLogin,
  () => {
    if (authStore.isLogin) {
      const win = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
      };
      if (typeof win.requestIdleCallback === 'function') {
        win.requestIdleCallback(() => siteSettingsStore.initLoad(), { timeout: 5000 });
      } else {
        setTimeout(() => siteSettingsStore.initLoad(), 3000);
      }
      // 20261117-chenweihua：登录确认后启动全局「真闲」预加载调度器，
      // 统一收口设计器/RevoGrid/预览宿主/IM/路由组件/大库的闲时暖机（内部再延时 + 真闲判定）
      startIdleScheduler();
    }
  },
  { immediate: true }
);

// 20261012-chenweihua：进入确实用得到文件预览的页面就立刻挂宿主，不等空闲窗口。
// 用 path 而非 name 判：初次导航时动态路由可能尚未注册，name 会解析不出来。
watch(
  () => route.path,
  path => {
    if (isPreviewLikelyNeededAt(path)) {
      requestFilePreviewHost();
    }
  },
  { immediate: true }
);

/**
 * 「点文件即预览」的全局拦截钩子在这里装，而不是等宿主挂载后再装。
 *
 * 钩子本身只有两个事件监听，代价可忽略；但它必须在用户第一次点文件之前就位。
 * 宿主弹层按需加载后可能还没挂载，此时由 openFilePreview 内部请求挂载
 * （state 是 file-viewer 模块级响应式单例，宿主 chunk 到位后读同一份 state 立刻出弹层），
 * 保证首次点击依然能弹出预览，且点击链路不引入 await 延迟。
 */
onMounted(() => {
  installFilePreviewAutoOpen();
  // 20261114-chenweihua：把「让宿主挂上」的动作注册到 window。
  // 业务侧（open-file-preview）调 requestFilePreviewHost 时，即使因为热更新换了模块实例，
  // 也能真正触发到当前这个 App 的 v-if —— 否则就是「点了文件不弹预览、刷新才好」。
  registerFilePreviewHostLauncher(() => {
    previewHostRequested.value = true;
  });
});

onUnmounted(() => {
  unregisterFilePreviewHostLauncher();
});

const naiveDarkTheme = computed(() => (themeStore.darkMode ? darkTheme : undefined));

// 20260602-修复：从 appStore 读取语言，确保响应式更新
// 之前从 i18n.global.locale.value 读取不是响应式的，导致语言切换后 Naive UI 组件不更新
const naiveLocale = computed(() => {
  return naiveLocales[appStore.locale as keyof typeof naiveLocales];
});

const naiveDateLocale = computed(() => {
  return naiveDateLocales[appStore.locale as keyof typeof naiveDateLocales];
});

const watermarkProps = computed<WatermarkProps>(() => {
  return {
    content: themeStore.watermarkContent,
    cross: true,
    fullscreen: true,
    fontSize: 14,
    lineHeight: 14,
    width: 384,
    height: 384,
    xOffset: 12,
    yOffset: 60,
    rotate: -13,
    zIndex: 9999,
    fontColor: themeStore.darkMode ? 'rgba(200, 200, 200, 0.03)' : 'rgba(200, 200, 200, 0.2)'
  };
});

/** 主题背景样式（纯色/渐变/图片）：铺到应用根容器，保证整屏（含内容区之外的边角）一致 */
const bgStyle = computed(() => themeStore.backgroundStyle);

/**
 * 用户设置背景后给 <html> 打标记，供 global.css 把页面级实色容器（NLayout 系列等）
 * 改成透明，让系统背景完整透出；未设背景时保持原有观感，不产生回归。
 */
watch(
  () => themeStore.hasCustomBackground,
  has => {
    document.documentElement.classList.toggle('has-custom-bg', has);
  },
  { immediate: true }
);

/**
 * 20261022-chenweihua：登录界面（/login 与全部 /login/<module> 内置登录样式）强制浅色。
 *
 * 需求是「系统的多套登录页样式单独使用浅色主题」——登录页是进入系统的第一屏，
 * 深色系统下呈现深色登录页既不符合品牌观感，也和桌面端客户端的登录弹窗不一致
 * （客户端那边是浅色）。这里只切界面级的 loginScene，不改用户的主题模式设置，
 * 离开登录页立即按用户设置恢复。
 */
const isLoginScene = computed(() => route.path === '/login' || route.path.startsWith('/login/'));

watch(
  isLoginScene,
  inLogin => {
    themeStore.setLoginScene(inLogin);
  },
  { immediate: true }
);

onMounted(() => {
  // 高亮器异步补齐：NConfigProvider 的 hljs 是可选 prop，未就绪时代码块只是暂不高亮，不影响任何页面显隐。
  // 20261214：只读预览深链不补 —— 预览页没有代码块场景，这 4 个 chunk 属于白下载。
  if (!isStudioPreviewRoute.value) {
    Promise.all([
      import('highlight.js/lib/core'),
      import('highlight.js/lib/languages/json'),
      import('highlight.js/lib/languages/bash'),
      import('highlight.js/lib/languages/xml')
    ])
      .then(([core, json, bash, xml]) => {
        core.default.registerLanguage('json', json.default);
        core.default.registerLanguage('bash', bash.default);
        core.default.registerLanguage('xml', xml.default);
        core.default.registerLanguage('html', xml.default);
        core.default.registerLanguage('vue', xml.default);
        hljsInstance.value = core.default;
      })
      .catch(() => undefined);
  }

  installFilePreviewAutoOpen();
  // 20261114-chenweihua：把「让宿主挂上」的动作注册到 window。
  // 业务侧（open-file-preview）调 requestFilePreviewHost 时，即使因为热更新换了模块实例，
  // 也能真正触发到当前这个 App 的 v-if —— 否则就是「点了文件不弹预览、刷新才好」。
  registerFilePreviewHostLauncher(() => {
    previewHostRequested.value = true;
  });
});

/**
 * 2026-10-08 chenweihua：定时刷新 token 机制
 * 原理：每 5 分钟静默刷新一次 access token，避免 token 过期导致跳登录
 * 触发点：登录后启动，登出后停止
 */
let tokenRefreshTimer: ReturnType<typeof setInterval> | null = null;

function startTokenRefreshTimer() {
  if (tokenRefreshTimer) return;
  tokenRefreshTimer = setInterval(() => {
    // 20261009-chenweihua：登录页不续期。
    // 登录页的语义就是「此刻没有会话」，在那儿换发必然拿到 code=500「登录状态已失效」，
    // 于是每 10 分钟往控制台打一条「凭据已失效（将清除登录态）」——纯噪音，
    // 而且会诱导排查方向跑偏（看起来像鉴权链路坏了，其实只是用户停在登录页）。
    // 用 path 而非 name 判：初次导航时动态路由可能尚未注册，name 会解析不出来。
    if (route.path === '/login') {
      return;
    }
    // 只在内存有 token 时才刷新（避免未登录时无意义请求）
    if (authStore.isLogin) {
      // 20261009-chenweihua：改用 refreshSessionToken（原为 ensureSessionToken）。
      // 原因：ensureSessionToken 第一行就是 `if (accessToken) return true` ——
      // 而这个定时器恰恰只在「已经有 token」时才跑，于是每次都是秒回 true，
      // 所谓「每 10 分钟续期」从来没有真正换过令牌。后端 access token 默认 30 分钟过期
      // （flowengine.auth.access-timeout 未显式配置，走类默认值），到点后必然 401，
      // 只能靠整页刷新自救（这正是预览页 401 风暴的上游原因）。
      // 20261009-chenweihua（补）：换发失败不再是「定时不管」——
      // 'unavailable'（网络/后端抖动）说明令牌可能仍然有效，只是这会儿换不到。
      // 下一次定时自然会再试；这里额外打一条诊断，便于用户报障时定位。
      // 'unauthorized' 才是会话真没了，此时 isLogin 已由 shared.ts 的 resetStore 拉低，
      // 定时器随之被 watch 停掉，不需要这里处理。
      refreshSessionToken()
        .then(result => {
          if (result !== 'ok') {
            console.warn(`[auth] 定时续期未成功（${result}），保留登录态，下个周期重试`);
          }
        })
        .catch(e => {
          // 静默失败：refreshSessionToken 内部已兜住异常，这里只是防御
          console.error('[auth] 定时续期异常:', e);
        });
    }
  }, TOKEN_REFRESH_INTERVAL);
}

function stopTokenRefreshTimer() {
  if (tokenRefreshTimer) {
    clearInterval(tokenRefreshTimer);
    tokenRefreshTimer = null;
  }
}

watch(
  () => authStore.isLogin,
  isLogin => {
    if (isLogin) {
      startTokenRefreshTimer();
    } else {
      stopTokenRefreshTimer();
    }
  },
  { immediate: true }
);

// 20260602-修复：标记应用已卸载，防止 WebSocket 等异步任务在卸载后更新导致报错
onUnmounted(() => {
  appState.isUnmounted = true;
  stopTokenRefreshTimer();
});
</script>

<template>
  <NConfigProvider
    :theme="naiveDarkTheme"
    :theme-overrides="themeStore.naiveTheme"
    :locale="naiveLocale"
    :date-locale="naiveDateLocale"
    :hljs="hljsInstance"
    class="h-full"
    :style="bgStyle"
  >
    <AppProvider>
      <RouterView class="h-full min-h-0" :class="{ 'bg-layout': !themeStore.hasCustomBackground }" />
      <!-- 20261214：只读预览深链不挂 IM 悬浮球与菜单弹框（它们与预览内容无关，却会把整条 IM/菜单依赖图拖进首屏） -->
      <template v-if="!isStudioPreviewRoute">
        <!-- 20261113-IM 悬浮球全局宿主：挂在 RouterView 之外，所有页面（含 layout.blank 独立页）统一显示 -->
        <ImFloatGlobal />
        <!-- 20261226：全局唯一 AI 悬浮助手入口（组件内部按登录态与路由控制显隐） -->
        <AiFloatingAssistant />
        <!-- 20261116-菜单访问弹框：菜单配置开启后，访问对应链接时展示 -->
        <MenuVisitPopup />
        <!-- 20261118-菜单访问密码：菜单配置 verifyType 后，点击菜单时先校验口令 -->
        <MenuPasswordModal />
      </template>
      <FilePreviewHost v-if="previewHostRequested" />
      <NWatermark v-if="themeStore.watermark.visible" v-bind="watermarkProps" />
    </AppProvider>
  </NConfigProvider>
</template>

<style scoped></style>
