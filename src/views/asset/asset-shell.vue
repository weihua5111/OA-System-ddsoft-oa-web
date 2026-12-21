<script setup lang="ts">
// 20261219-chenweihua：设备资产管理外壳（左侧分组导航 + 顶栏 + 内容区，静态演示/后台双数据源）。
// 依赖：vue-router、pinia（app store）、主项目 ThemeDrawer、demo/mode、demo/source、AsSidebar / AsTopbar。
// 被依赖：routes/index.ts 里 /asset 父路由的组件（view.assetShell）。
// 约束：外壳常驻，子页经嵌套 RouterView 渲染进 main，跳转只换内容区；UI 全部走主项目主题变量。
//   开关只切数据源不改视觉；后台态接口失败显示空态，绝不回退静态种子。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NAlert, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { backendReady, demoLocked, demoMode, setDemoMode } from './demo/mode';
import { ensureAssetData, reloadAssetData } from './demo/source';
import AsSidebar from './components/AsSidebar.vue';
import AsTopbar from './components/AsTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

/*
  20261219-chenweihua：资产域控件高度统一 30px（与 partner 外壳同一手法）。
  naive-ui 按钮 / 输入框 / 下拉的高度取自主题 common.heightSmall|heightMedium 令牌，
  这里叠一层 abstract 的 NConfigProvider 覆盖这两个令牌即可，不必逐页传 size。
  abstract 不生成包装 DOM，只影响 main 内容区；外壳顶栏与 ThemeDrawer 仍按系统主题渲染。
*/
const asThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const pageTitle = computed(() => (route.meta.title as string) || '设备资产管理');

/*
  20261219-chenweihua：外壳常驻后 .as-content 滚动容器不随页面销毁重建，
  切页会沿用上一页的滚动位置；路径变化后把内容区滚回顶部（nextTick 等新页 DOM 落地再置零）。
*/
const contentEl = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);

/** 顶栏全局搜索：统一跳台账页，由台账页按 q 关键字过滤（不在外壳里另建检索口径） */
function doSearch(keyword: string): void {
  const q = keyword.trim();
  router.push({ path: '/asset/ledger', query: q ? { q } : {} });
}

function openTheme(): void {
  appStore.themeDrawerVisible = true;
}

/** 演示数据是模块级静态种子，最可靠的「重置」就是重载页面 */
function resetDemo(): void {
  window.location.reload();
}

function onToggleDemo(on: boolean): void {
  setDemoMode(on);
  reloadAssetData();
  window.$message?.info(on ? '已开启静态演示数据' : '已关闭演示数据，切换为后台服务');
}

// 20261219-chenweihua：与 partner-shell 同手法，在 setup 同步播种，避免子页 mounted 读到空数组。
ensureAssetData();
</script>

<template>
  <div class="as-app page-root">
    <AsSidebar :demo-mode="demoMode" @reset="resetDemo" />

    <div class="as-main">
      <AsTopbar
        :title="pageTitle"
        :demo-mode="demoMode"
        :demo-locked="demoLocked"
        @search="doSearch"
        @toggle-demo="onToggleDemo"
        @open-theme="openTheme"
      />

      <NAlert v-if="!demoMode" type="warning" :bordered="false" class="backend-banner">
        演示数据已关闭，当前使用后台服务{{
          backendReady
            ? '（接口分期接入中，未接入的资源显示空数据）'
            : '（后台未就绪，显示空数据；接口就绪后切换或刷新页面重试）'
        }}。{{ demoLocked ? '' : '可在右上角打开「演示数据」开关恢复静态演示数据。' }}
      </NAlert>

      <main ref="contentEl" class="as-content">
        <NConfigProvider abstract :theme-overrides="asThemeOverrides">
          <!--
            子路由出口。key 只用 leafRoute.path：路径变了才重挂，仅 query 变化（ledger?q=x）不重挂，
            搜索/筛选态不会被自己触发的跳转冲掉。
          -->
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="leafRoute.path" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <ThemeDrawer />
  </div>
</template>

<style scoped>
.as-app {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
  font-family: inherit;
  color: var(--text-1);
  background: rgb(var(--layout-bg-color));
}

.as-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.backend-banner {
  margin: 12px 20px 0;
  border-radius: 6px;
}

/*
  20261219-chenweihua：间距只保留这一层——页面自身（.as-page）不再带 padding，
  由外壳内容区统一给 16px 20px，避免外壳与页面双重留白。
  去掉这层会让页头标题紧贴顶栏、面板紧贴侧栏（滚动容器会把标题字形顶部裁掉）。
*/
.as-content {
  flex: 1;
  padding: 16px 20px;
  overflow-y: auto;
}
</style>
