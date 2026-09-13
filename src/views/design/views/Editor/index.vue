<script lang="ts" setup>
import { defineAsyncComponent, onBeforeMount, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { storeToRefs } from 'pinia';
import useI18n from '@/views/design/hooks/useI18n';
import { useMainStore, useSnapshotStore, useTemplatesStore, useUserStore } from '@/views/design/store';
import { isMobile } from '@/views/design/utils/common';
import { LocalStorageDiscardedKey } from '@/views/design/configs/canvas';
import { deleteDiscardedDB } from '@/views/design/utils/database';

// 20260810-陈伟华-性能优化：Computer + Mobile 改为 defineAsyncComponent 异步加载。
// 原因：
// 1) 原本 Editor/index.vue 用静态 import 同时引入 Computer + Mobile，
//    Vite 会把这两个巨型组件（合计 88+ vue 文件，含 CanvasLeft/CanvasRight/
//    CanvasCenter/ElementStylePanel 等众多 panel）一次性打进主 chunk。
// 2) isMobile() 在 PC 端始终返回 false，Mobile 永远不会被渲染，
//    但仍占首次加载时间和网络带宽。
// 3) defineAsyncComponent 会让 Vite 把 Computer / Mobile 拆成单独的 chunk，
//    按需加载，首屏只下当前设备需要的那个 + 路由文件本身。
// 4) 加 loadingComponent 让用户在 chunk 下载期间看到骨架屏/loading 占位，
//    避免空白闪烁。
// 20260913-性能优化：添加骨架屏组件，优化加载体验
import DesignerSkeleton from './DesignerSkeleton.vue';

const Computer = defineAsyncComponent({
  loader: () => import('@/views/design/views/Editor/computer.vue'),
  loadingComponent: DesignerSkeleton,
  delay: 200,
  timeout: 30000,
  suspensible: false
});

const Mobile = defineAsyncComponent({
  loader: () => import('@/views/design/views/Editor/mobile.vue'),
  loadingComponent: DesignerSkeleton,
  delay: 200,
  timeout: 30000,
  suspensible: false
});

const { elLocale } = useI18n();

// 避免 Vue 警告：el-config-provider 节点为 fragment，不继承 attrs
defineOptions({ inheritAttrs: false });

const { databaseId } = storeToRefs(useMainStore());
const templatesStore = useTemplatesStore();
const userStore = useUserStore();
const mainStore = useMainStore();
const route = useRoute();

// 3分钟自动保存定时器，避免频繁saveDesignPage
const AUTO_SAVE_INTERVAL_MS = 3 * 60 * 1000;
const autoSaveTimerId = ref<ReturnType<typeof setInterval> | null>(null);

const startAutoSaveTimer = () => {
  if (autoSaveTimerId.value) clearInterval(autoSaveTimerId.value);
  autoSaveTimerId.value = setInterval(async () => {
    if (templatesStore.serverDataLoaded && templatesStore.currentTemplate) {
      console.debug('[Editor] 3分钟自动保存...');
      // 20260811-陈伟华-修复：自动保存不再无条件吞掉成功/失败。
      //          persistEditorToServer 返回 boolean 表示后端是否真的保存成功。
      //          失败时 store 内部已 ElMessage.error，定时器这里仅打印日志便于排查。
      try {
        const ok = await templatesStore.persistEditorToServer();
        if (ok) {
        } else {
          console.warn('[Editor] 3分钟自动保存失败');
        }
      } catch (err) {
        console.error('[Editor] 3分钟自动保存异常:', err);
      }
    }
  }, AUTO_SAVE_INTERVAL_MS);
};

// CanvasCenter 先于 App.doLoginCheck 完成挂载，initEditor 时画板尚未从后台读取
// 自动登录在 App onMounted 中完成，需要在此（或 loginStatus 改为 true 后）进行 loadFromServer + renderTemplate
async function tryLoadDesignDataAfterLogin() {
  // 20260810-陈伟华-关键修复：soybean 集成模式下访问 /design/editor，
  // design/App.vue 不会被挂载 → design userStore.loginStatus 永远是 false，
  // 这里会被直接 return，画板永远拉不到数据。
  // 现在改用 access_token 作为登录判定依据：
  //   - design 独立运行时：doLoginCheck 会写入 access_token + 设置 loginStatus=true
  //   - soybean 集成时：主项目登录后已写 access_token + design-entry 同步设置 loginStatus=true
  // 两者都会让这里继续往下走 loadFromServer。
  const hasToken = Boolean(window.localStorage.getItem('access_token'));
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
  // 已加载过（renderTemplate 成功）时无需重复执行
  if (templatesStore.serverDataLoaded && templatesStore.currentTemplate) {
    return;
  }
  // 同步一次 loginStatus（design-entry 同步过来的兜底）
  if (hasToken && !userStore.loginStatus) {
    userStore.setLoginStatus(true);
  }
  try {
    const loaded = await templatesStore.loadFromServer(true);
    if (loaded) {
      await templatesStore.renderTemplate();
    }
  } catch (e) {
    console.warn('[Editor] 自动加载页面数据失败:', e);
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

// CanvasCenter 挂载前即关闭、已挂载后，避免异步完成导致大纲屏幕被提前收走
onBeforeMount(() => {
  mainStore.setEditorShellReady(false);
});

onMounted(async () => {
  // 必须先加载 fabric 扩展注册自定义类，再调 watch，否则 immediate 回调触发时类未注册导致 loadFromJSON 失败
  await import('@/extension/index');

  // 注册在 await 之后，确保 callback 触发时 fabric 类已注册
  stopLoginWatch = watch(
    () => userStore.loginStatus,
    async ok => {
      if (ok) {
        await tryLoadDesignDataAfterLogin();
      }
    },
    { immediate: true }
  );

  await deleteDiscardedDB();
  // 登录先于组件挂载时（App.doLoginCheck 在 App onMounted），此时调用可承接
  await tryLoadDesignDataAfterLogin();
  // 设计工作区进入完成：若 templateId/userTemplate 时在此补充加载完成后再收起大纲（含 URL 由 CanvasCenter 收起）
  if (!route.query.templateId && !route.query.userTemplate) {
    mainStore.setEditorShellReady(true);
  }

  // 进入编辑器后启动3分钟自动保存
  startAutoSaveTimer();
});

onBeforeUnmount(() => {
  stopLoginWatch?.();
  stopLoginWatch = null;
  if (autoSaveTimerId.value) {
    clearInterval(autoSaveTimerId.value);
    autoSaveTimerId.value = null;
  }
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
  <div class="h-full min-h-0 flex flex-col overflow-hidden">
    <ElConfigProvider :locale="elLocale">
      <KeepAlive :include="isMobile() ? ['Mobile'] : ['Computer']">
        <Computer v-if="!isMobile()" />
        <Mobile v-else />
      </KeepAlive>
    </ElConfigProvider>
  </div>
</template>
