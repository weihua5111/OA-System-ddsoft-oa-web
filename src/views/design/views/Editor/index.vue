<script lang="ts" setup>
import { defineAsyncComponent, nextTick, onBeforeMount, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { preloadDesignerData } from '@/utils/preload';
import { ensureDesignLoaded } from '@/router/guard/design';
import useI18n from '@/views/design/hooks/useI18n';
import { useMainStore, useSnapshotStore, useTemplatesStore, useUserStore } from '@/views/design/store';
import { isMobile } from '@/views/design/utils/common';
import { LocalStorageDiscardedKey } from '@/views/design/configs/canvas';
import { deleteDiscardedDB } from '@/views/design/utils/database';

// 20260810-陈伟华-性能优化：Computer + Mobile 改为 defineAsyncComponent 异步加载。
// 2026-09-16 chenweihua：全程只用 EditorPageSkeleton（编辑器布局），去掉 DesignerSkeleton 避免两套骨架切换闪一下
import EditorPageSkeleton from './EditorPageSkeleton.vue';

const Computer = defineAsyncComponent({
  loader: () => import('@/views/design/views/Editor/computer.vue'),
  loadingComponent: EditorPageSkeleton,
  delay: 0,
  // 2026-09-17 chenweihua：取消 30s 超时，避免首编大包误杀
  suspensible: false
});

const Mobile = defineAsyncComponent({
  loader: () => import('@/views/design/views/Editor/mobile.vue'),
  loadingComponent: EditorPageSkeleton,
  delay: 0,
  suspensible: false
});

const { elLocale } = useI18n();

defineOptions({ inheritAttrs: false });

const { databaseId } = storeToRefs(useMainStore());
const templatesStore = useTemplatesStore();
const userStore = useUserStore();
const mainStore = useMainStore();
const route = useRoute();

/** 20260913-chenweihua-守卫已放行时，等插件注册完再挂 Computer，期间只显示骨架 */
const designPluginsReady = ref(false);

const AUTO_SAVE_INTERVAL_MS = 60 * 1000;
const autoSaveTimerId = ref<ReturnType<typeof setInterval> | null>(null);

const startAutoSaveTimer = () => {
  if (autoSaveTimerId.value) clearInterval(autoSaveTimerId.value);
  autoSaveTimerId.value = setInterval(async () => {
    if (templatesStore.serverDataLoaded && templatesStore.currentTemplate && templatesStore.editorDirty) {
      console.debug('[Editor] 自动保存...');
      // 20260914-chenweihua-无脏数据不打保存，避免空转
      // 20260811-陈伟华-修复：自动保存不再无条件吞掉成功/失败。
      //          persistEditorToServer 返回 boolean 表示后端是否真的保存成功。
      //          失败时 store 内部已 ElMessage.error，定时器这里仅打印日志便于排查。
      try {
        const ok = await templatesStore.persistEditorToServer();
        if (!ok) {
          console.warn('[Editor] 自动保存失败');
        }
      } catch (err) {
        console.error('[Editor] 自动保存异常:', err);
      }
    }
  }, AUTO_SAVE_INTERVAL_MS);
};

const onVisibilityPersist = () => {
  if (document.visibilityState !== 'hidden') return;
  if (templatesStore.serverDataLoaded && templatesStore.editorDirty) {
    void templatesStore.persistEditorToServer();
  }
};

const onBeforeUnloadWarn = (e: BeforeUnloadEvent) => {
  if (!templatesStore.editorDirty) return;
  e.preventDefault();
  e.returnValue = '';
};

// CanvasCenter 先于 App.doLoginCheck 完成挂载，initEditor 时画板尚未从后台读取
// 自动登录在 App onMounted 中完成，需要在此（或 loginStatus 改为 true 后）进行 loadFromServer + renderTemplate
// 20260913-chenweihua-watch(immediate)+onMounted 会并发两次；串行合并，避免 processDesignData 互踢 paintToken 导致首屏空白
let loadDesignInFlight: Promise<void> | null = null;

async function tryLoadDesignDataAfterLogin() {
  // 20260810-陈伟华-关键修复：soybean 集成模式下访问 /design/editor，
  // design/App.vue 不会被挂载 → design userStore.loginStatus 永远是 false，
  // 这里会被直接 return，画板永远拉不到数据。
  // 现在改用 access_token 作为登录判定依据：
  //   - design 独立运行时：doLoginCheck 会写入 access_token + 设置 loginStatus=true
  //   - soybean 集成时：主项目登录后已写 access_token + design-entry 同步设置 loginStatus=true
  // 两者都会让这里继续往下走 loadFromServer。
  const hasToken = Boolean(getSessionToken());
  const loggedIn = userStore.loginStatus || hasToken;
  if (!loggedIn) return;
  if (route.query.templateId || route.query.userTemplate) {
    return;
  }
  if (templatesStore.editingUserTemplateId) {
    return;
  }
  // 20260821-陈伟华-项目作用域：从路由读取项目ID并注入 store（切换项目时会自动重置加载状态）
  const projectId = typeof route.params.projectId === 'string' ? route.params.projectId : '';
  templatesStore.setProjectId(projectId);
  // 同步一次 loginStatus（design-entry 同步过来的兜底）
  if (hasToken && !userStore.loginStatus) {
    userStore.setLoginStatus(true);
  }

  // 20260913-chenweihua-若正在加载旧项目，等结束后若当前 projectId 已变则继续拉新项目，勿直接 return
  if (loadDesignInFlight) {
    await loadDesignInFlight;
    const stillSame =
      (typeof route.params.projectId === 'string' ? route.params.projectId : '') === projectId &&
      templatesStore.projectId === projectId;
    if (stillSame && templatesStore.serverDataLoaded && templatesStore.currentTemplate) {
      return;
    }
  }

  loadDesignInFlight = (async () => {
    try {
      // 侧栏已有页但画布空：不能因 serverDataLoaded 直接 return，须再灌当前页
      if (templatesStore.serverDataLoaded && templatesStore.currentTemplate && templatesStore.projectId === projectId) {
        await templatesStore.renderTemplate();
        return;
      }
      // 2026-09-16 chenweihua：首开优先吃 hover/点击预取的 meta，勿 forceReload 丢掉白下的缓存（刷新按钮仍走 force）
      const loaded = await templatesStore.loadFromServer(false);
      if (loaded) {
        await templatesStore.renderTemplate();
      }
    } catch (e) {
      console.warn('[Editor] 自动加载页面数据失败:', e);
    }
  })();

  try {
    await loadDesignInFlight;
  } finally {
    loadDesignInFlight = null;
  }
}

// 仅在用户有交互后才启用离屏确认，避免 Chrome Intervention 警告
if (import.meta.env.MODE === 'production') {
  const enableBeforeUnload = () => {
    window.onbeforeunload = () => false;
    // 只需绑定一次
    document.removeEventListener('click', enableBeforeUnload);
    document.removeEventListener('keydown', enableBeforeUnload);
  };
  document.addEventListener('click', enableBeforeUnload, { once: true });
  document.addEventListener('keydown', enableBeforeUnload, { once: true });
}

const snapshotStore = useSnapshotStore();

let stopLoginWatch: (() => void) | null = null;

onBeforeMount(() => {
  mainStore.setEditorShellReady(false);
  mainStore.setFabricCanvasReady(false);
});

onMounted(async () => {
  // 20260913-chenweihua-行为审计：localStorage.DESIGN_AUDIT=1 或 ?designAudit=1 时开启
  void import('@/views/design/utils/designAudit').then(({ initDesignAuditFromEnv }) => initDesignAuditFromEnv());

  // 20260913-chenweihua-注册 / fabric / 画板数据预取三者并行，缩短骨架停留
  const projectId = typeof route.params.projectId === 'string' ? route.params.projectId : '';
  if (projectId) {
    void preloadDesignerData(projectId);
  }

  // 2026-09-16 chenweihua：Computer chunk 与插件/extension 并行下载，缩短「等门禁再下壳」的瀑布
  const shellChunk = isMobile()
    ? import('@/views/design/views/Editor/mobile.vue')
    : import('@/views/design/views/Editor/computer.vue');

  await Promise.all([ensureDesignLoaded(), import('@/extension/index'), shellChunk.catch(() => {})]);
  designPluginsReady.value = true;
  await nextTick();

  // 登录态变化再拉数；首开由下方单次 await，避免 watch(immediate)+再 await 重复起两次
  stopLoginWatch = watch(
    () => userStore.loginStatus,
    async (ok, prev) => {
      if (ok && !prev) {
        await tryLoadDesignDataAfterLogin();
      }
    }
  );

  // 20260913-chenweihua-同组件切换 :projectId 不会 remount，须 watch 后重新拉首页并灌画布
  watch(
    () => (typeof route.params.projectId === 'string' ? route.params.projectId : ''),
    async (pid, prev) => {
      if (!pid || pid === prev) return;
      void preloadDesignerData(pid);
      await tryLoadDesignDataAfterLogin();
    }
  );

  // 2026-09-16 chenweihua：Dexie 清理不挡首屏拉数/灌画布
  void deleteDiscardedDB();
  await tryLoadDesignDataAfterLogin();
  if (!route.query.templateId && !route.query.userTemplate) {
    mainStore.setEditorShellReady(true);
  }

  startAutoSaveTimer();
  document.addEventListener('visibilitychange', onVisibilityPersist);
  window.addEventListener('beforeunload', onBeforeUnloadWarn);
});

onBeforeUnmount(() => {
  stopLoginWatch?.();
  stopLoginWatch = null;
  if (autoSaveTimerId.value) {
    clearInterval(autoSaveTimerId.value);
    autoSaveTimerId.value = null;
  }
  document.removeEventListener('visibilitychange', onVisibilityPersist);
  window.removeEventListener('beforeunload', onBeforeUnloadWarn);
});

// 应用注销时向 localStorage 中记录下次 indexedDB 的数据库ID，用于之后清除数据库
// 20260809-ChenWeihua-Fix: 浏览器 Permissions Policy 默认禁止 `unload` 事件，
// 报 "[Violation] Permissions policy violation: unload is not allowed in this document"。
// 改用 `pagehide`（更现代、对单页应用 SPA 友好，是浏览器官方推荐的替代方案）；
// 若浏览器不支持 pagehide，再降级到 beforeunload。
window.addEventListener('pagehide', () => {
  const discardedDB = localStorage.getItem(LocalStorageDiscardedKey);
  const discardedDBList: string[] = discardedDB ? JSON.parse(discardedDB) : [];
  discardedDBList.push(databaseId.value);
  const newDiscardedDB = JSON.stringify(discardedDBList);
  localStorage.setItem(LocalStorageDiscardedKey, newDiscardedDB);
});
</script>

<template>
  <div class="relative h-full min-h-0 flex flex-col overflow-hidden">
    <EditorPageSkeleton v-if="!designPluginsReady" />
    <ElConfigProvider v-else :locale="elLocale">
      <KeepAlive :include="isMobile() ? ['Mobile'] : ['Computer']">
        <Computer v-if="!isMobile()" />
        <Mobile v-else />
      </KeepAlive>
    </ElConfigProvider>
  </div>
</template>
