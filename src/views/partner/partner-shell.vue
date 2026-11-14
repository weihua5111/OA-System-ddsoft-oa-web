// 20261113-chenweihua：伙伴管理演示外壳（决策 D4 临时演示层）。 // 依赖：vue-router、pinia（theme/app store）、主项目
ThemeDrawer、demo/store。被依赖：各演示页以 Frame 包裹。 // 约束：UI 与配色完全继承主项目主题——Naive 组件由 App.vue 根部
themeStore.naiveTheme 注入； // 自定义表面/文字/主色/圆角一律走 :root 主题变量（下方 --pv-*
别名），随主题色与明暗模式联动； // 嵌入主项目真实 ThemeDrawer，主题设置与主系统共用同一 store。后端落地后整层移除。
<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { dismissToast, pushToast, resetDemo, stats, toasts } from './demo/store';
import { backendReady, demoMode, setDemoMode } from './demo/mode';
import { ensurePartnerData, reloadPartnerData } from './demo/source';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

/*
  20261113-chenweihua：伙伴域控件高度统一 30px。
  naive-ui 的按钮 / 输入框 / 下拉 / 分段单选高度都取自主题的 common.heightSmall|heightMedium
  令牌（见 naive-ui _mixins/use-theme：组件 self 由 mergedCommon 计算得出），所以只需叠一层
  abstract 的 NConfigProvider 覆盖这两个令牌，不必逐页传 size、也不写 !important 硬压样式。
  small 与 medium 同压到 30px，是为了让检索条里「搜索 / 新建 / 导出」这类按钮与关键词输入框
  完全同高；表格行内的「查看 / 编辑」走 heightTiny（22px），本处不动，行高密度保持原样。
  abstract 不生成包装 DOM，故只影响本外壳 <slot /> 里的演示页；外壳顶栏（主题 / 明暗切换）与
  嵌入的 ThemeDrawer 属主系统组件，仍按系统主题 28 / 32 / 38 渲染。
  嵌套 provider 的 overrides 与父级是深合并（lodash merge），圆角、字号、明暗配色照常继承。
*/
const pvThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const themeStore = useThemeStore();
const keyword = ref('');

interface NavItem {
  path: string;
  label: string;
  icon: string;
  badge?: number;
  soon?: boolean;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const groups = computed<NavGroup[]>(() => [
  { title: '总览', items: [{ path: '/partner/dashboard', label: '工作台', icon: 'grid' }] },
  {
    title: '伙伴档案',
    items: [
      { path: '/partner/list', label: '伙伴主数据', icon: 'users', badge: stats.value.total },
      { path: '/partner/contract', label: '合同管理', icon: 'cert' }
    ]
  },
  {
    title: '准入与合规',
    items: [
      { path: '/partner/admission', label: '准入审核', icon: 'check', badge: stats.value.pending },
      { path: '/partner/invitation', label: '邀请管理', icon: 'mail' },
      { path: '/partner/qualification', label: '资质证照', icon: 'cert', badge: stats.value.expiring }
    ]
  },
  {
    title: '治理与风险',
    items: [
      { path: '/partner/category', label: '分类分级', icon: 'tree' },
      { path: '/partner/blacklist', label: '风险黑名单', icon: 'shield', badge: stats.value.blackActive }
    ]
  },
  {
    title: '业务协同',
    items: [
      { path: '/partner/srm', label: '供应商协同 SRM', icon: 'truck' },
      { path: '/partner/drm', label: '渠道管理 DRM', icon: 'store' },
      { path: '/partner/prm', label: '伙伴生态 PRM', icon: 'handshake' },
      { path: '/partner/cockpit', label: '分析驾驶舱', icon: 'chart' },
      { path: '/partner/portal', label: '伙伴门户', icon: 'handshake' }
    ]
  }
]);

const pageTitle = computed(() => (route.meta.title as string) || '伙伴管理');
const isActive = (path: string): boolean => route.path === path || route.path.startsWith(`${path}/`);
function go(path: string): void {
  if (path) router.push(path);
}
function doSearch(): void {
  router.push({ path: '/partner/list', query: keyword.value ? { keyword: keyword.value } : {} });
}
function openTheme(): void {
  appStore.themeDrawerVisible = true;
}
function onToggleDemo(on: boolean): void {
  setDemoMode(on);
  reloadPartnerData();
  pushToast(on ? 'info' : 'warning', on ? '已开启静态演示数据' : '已关闭演示数据，切换为后台服务');
}
onMounted(() => {
  ensurePartnerData();
});

const icons: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  users:
    'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  check: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M22 6l-10 7L2 6',
  cert: 'M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14M8.21 13.89 7 23l5-3 5 3-1.21-9.12',
  tree: 'M12 3v6M12 15v6M5 9h14M5 9v6h4M19 9v6h-4M9 21h6',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10M9 12l2 2 4-4',
  truck:
    'M1 3h15v13H1zM16 8h4l3 3v5h-7V8M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  store: 'M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6M3 9h18',
  handshake:
    'M11 17l2 2a1 1 0 0 0 3-3M14 14l2.5 2.5a1 1 0 0 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 0 1-3-3l2.81-2.81a5 5 0 0 1 7.06 0l1.41 1.41',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  palette:
    'M12 22a10 10 0 1 1 10-10c0 2-2 3-4 3h-2a2 2 0 0 0-2 2c0 1 1 1 1 2s-1 3-3 3M7.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2M12 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 11a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  moon: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42'
};
</script>

<template>
  <div class="pv-app">
    <aside class="pv-side">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 32 32" width="24" height="24">
            <circle cx="16" cy="7" r="3.4" fill="rgb(var(--warning-color))" />
            <circle cx="7" cy="24" r="3.4" fill="rgb(var(--success-color))" />
            <circle cx="25" cy="24" r="3.4" fill="rgb(var(--primary-color))" />
            <path
              d="M16 10.4 9 21M16 10.4 23 21M9.5 24h13"
              stroke="rgb(var(--primary-color))"
              stroke-width="1.6"
              fill="none"
              opacity="0.5"
            />
          </svg>
        </div>
        <div class="brand-text">
          <strong>伙伴管理</strong>
          <span>ERM · 全渠道关系</span>
        </div>
      </div>

      <nav class="nav">
        <div v-for="g in groups" :key="g.title" class="nav-group">
          <div class="nav-title">{{ g.title }}</div>
          <button
            v-for="it in g.items"
            :key="it.label"
            class="nav-item"
            :class="{ active: isActive(it.path), soon: it.soon }"
            :disabled="it.soon"
            @click="go(it.path)"
          >
            <svg
              class="nav-ico"
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path :d="icons[it.icon]" />
            </svg>
            <span class="nav-label">{{ it.label }}</span>
            <span v-if="it.soon" class="soon-tag">P1/P2</span>
            <span v-else-if="it.badge" class="nav-badge">{{ it.badge }}</span>
          </button>
        </div>
      </nav>

      <div class="side-foot">
        <div class="demo-pill">
          <span class="pulse" />
          静态演示数据
        </div>
        <button class="reset-btn" @click="resetDemo">重置演示数据</button>
      </div>
    </aside>

    <div class="pv-main">
      <header class="pv-top">
        <div class="crumb">
          <span class="crumb-root">伙伴管理</span>
          <span class="crumb-sep">/</span>
          <span class="crumb-cur">{{ pageTitle }}</span>
        </div>
        <div class="top-right">
          <div class="search">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input v-model="keyword" placeholder="搜索伙伴名称 / 信用代码…" @keyup.enter="doSearch" />
          </div>
          <button class="icon-btn" title="主题设置（与主系统共用）" @click="openTheme">
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path :d="icons.palette" />
            </svg>
          </button>
          <button
            class="icon-btn"
            :title="themeStore.darkMode ? '切换浅色' : '切换深色'"
            @click="themeStore.toggleThemeScheme()"
          >
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path :d="themeStore.darkMode ? icons.sun : icons.moon" />
            </svg>
          </button>
          <div
            class="demo-switch"
            :title="demoMode ? '当前使用静态演示数据，关闭后切换为后台服务' : '当前使用后台服务'"
          >
            <span class="ds-label">演示数据</span>
            <NSwitch :value="demoMode" size="small" @update:value="onToggleDemo" />
          </div>
          <div class="env-tag">{{ demoMode ? 'DEV 演示' : '后台模式' }}</div>
          <div class="avatar">陈</div>
        </div>
      </header>

      <NAlert v-if="!demoMode" type="warning" :bordered="false" class="backend-banner">
        演示数据已关闭，当前使用后台服务{{ backendReady ? '' : '（后台未就绪，显示空数据；接口就绪后自动加载）' }}。
      </NAlert>
      <main class="pv-content">
        <NConfigProvider abstract :theme-overrides="pvThemeOverrides">
          <slot />
        </NConfigProvider>
      </main>
    </div>

    <TransitionGroup name="pv-toast" tag="div" class="toast-wrap">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">
        <span class="toast-ico" />
        <span class="toast-text">{{ t.text }}</span>
        <button
          v-if="t.undo"
          class="toast-undo"
          @click="
            t.undo();
            dismissToast(t.id);
          "
        >
          撤销
        </button>
        <button class="toast-close" @click="dismissToast(t.id)">×</button>
      </div>
    </TransitionGroup>

    <ThemeDrawer />
  </div>
</template>

<style>
/* 演示层全局滚动条（继承主题文字色，决策 D4，后端落地后移除） */
.pv-app,
.pv-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.pv-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.pv-app ::-webkit-scrollbar-track {
  background: transparent;
}
.pv-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.pv-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}
</style>

<style scoped>
/* 主项目主题变量别名：全部映射 :root 主题令牌，随主题色/明暗/圆角联动 */
.pv-app {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  --pv-surface: rgb(var(--container-bg-color));
  --pv-layout: rgb(var(--layout-bg-color));
  --pv-text: rgb(var(--base-text-color));
  --pv-text-2: rgb(var(--base-text-color) / 0.72);
  --pv-muted: rgb(var(--base-text-color) / 0.55);
  --pv-faint: rgb(var(--base-text-color) / 0.38);
  --pv-border: rgb(var(--base-text-color) / 0.12);
  --pv-border-soft: rgb(var(--base-text-color) / 0.08);
  --pv-fill: rgb(var(--base-text-color) / 0.045);
  --pv-radius: 6px; /* Arco Design Pro 基准圆角；权威样板 dashboard.vue 也是 6px，故本模块不跟随 --app-radius 的 8px */
  --pv-radius-sm: 4px; /* 按钮、徽标、小控件 */
  --pv-success: rgb(var(--success-color));
  --pv-warning: rgb(var(--warning-color));
  --pv-error: rgb(var(--error-color));
  --pv-info: rgb(var(--info-color));

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  color: var(--pv-text);
  background: var(--pv-layout);
  font-family: inherit;
}
.pv-side {
  width: 220px;
  flex: 0 0 220px;
  display: flex;
  flex-direction: column;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
  position: relative;
  z-index: 5;
}
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 18px 14px;
}
.brand-mark {
  width: 38px;
  height: 38px;
  border-radius: var(--pv-radius);
  display: grid;
  place-items: center;
  background: var(--pv-primary-soft);
}
.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--pv-text);
}
.brand-text span {
  font-size: 11px;
  color: var(--pv-muted);
  letter-spacing: 0.03em;
}
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 6px 12px 12px;
}
.nav-group {
  margin-bottom: 12px;
}
.nav-title {
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--pv-faint);
  padding: 6px 10px;
  font-weight: 600;
}
.nav-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 0;
  cursor: pointer;
  background: transparent;
  color: var(--pv-text-2);
  border-radius: var(--pv-radius);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  transition:
    background 0.15s,
    color 0.15s;
  margin-bottom: 2px;
  position: relative;
}
.nav-item:hover:not(:disabled) {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.nav-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.nav-item.active::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 2px;
  background: var(--pv-primary);
}
.nav-item.soon {
  opacity: 0.5;
  cursor: not-allowed;
}
.nav-ico {
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
}
.nav-badge {
  background: var(--pv-primary);
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 4px;
}
.soon-tag {
  font-size: 10px;
  color: var(--pv-faint);
  border: 1px solid var(--pv-border);
  padding: 0 5px;
  border-radius: 2px;
}
.side-foot {
  padding: 14px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
.demo-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--pv-warning);
  background: rgb(var(--warning-color) / 0.12);
  padding: 6px 10px;
  border-radius: var(--pv-radius);
  margin-bottom: 9px;
}
.pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-warning);
  animation: pvPulse 1.8s infinite;
}
@keyframes pvPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}
.reset-btn {
  width: 100%;
  background: var(--pv-fill);
  color: var(--pv-text-2);
  border: 1px solid var(--pv-border-soft);
  padding: 7px;
  border-radius: var(--pv-radius);
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s;
}
.reset-btn:hover {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}

.pv-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.pv-top {
  height: 52px;
  flex: 0 0 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 20px;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
  position: sticky;
  top: 0;
  z-index: 4;
}
.crumb {
  font-size: 13px;
  color: var(--pv-muted);
  display: flex;
  gap: 6px;
  align-items: center;
  white-space: nowrap;
  flex: 0 0 auto;
}
.crumb-cur {
  color: var(--pv-text);
  font-weight: 600;
  white-space: nowrap;
}
.crumb-root {
  flex: 0 0 auto;
}
.crumb-sep {
  color: var(--pv-faint);
}
.top-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.search {
  display: flex;
  align-items: center;
  gap: 7px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 6px 11px;
  color: var(--pv-faint);
  transition:
    border-color 0.15s,
    box-shadow 0.15s;
}
.search:focus-within {
  border-color: var(--pv-primary);
  box-shadow: 0 0 0 3px var(--pv-primary-soft);
}
.search input {
  border: 0;
  outline: 0;
  font-size: 13px;
  width: 200px;
  background: transparent;
  color: var(--pv-text);
}
.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--pv-radius);
  border: 1px solid var(--pv-border-soft);
  background: var(--pv-fill);
  color: var(--pv-text-2);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background-color 0.15s,
    box-shadow 0.15s;
}
.icon-btn:hover {
  color: var(--pv-primary);
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.env-tag {
  font-size: 11px;
  font-weight: 700;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  padding: 4px 9px;
  border-radius: var(--pv-radius);
}
.demo-switch {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.ds-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.backend-banner {
  margin: 12px 20px 0;
  border-radius: var(--pv-radius);
}
.avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--pv-primary);
  color: #fff;
  display: grid;
  place-items: center;
  font-size: 13px;
  font-weight: 700;
}
.pv-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  /* 20261115：右侧留白单独归零——外层 page-host 已带右间距，内容区再留会双重留白，
     卡片右缘与外框对不齐；只覆盖 right，其余三边保持上面的留白。 */
  padding-right: 0;
}

/* 表格统一卡片化：与 dashboard.vue 的 .panel 同一套外观（表面色 + 1px 细边 + 6px 圆角） */
:deep(.pv-body .n-data-table) {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.pv-body .n-data-table .n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}

.toast-wrap {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 100;
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--pv-surface);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  border: 1px solid var(--pv-border-soft);
  border-left: 3px solid var(--pv-primary);
  min-width: 260px;
  max-width: 380px;
}
.toast.success {
  border-left-color: var(--pv-success);
}
.toast.warning {
  border-left-color: var(--pv-warning);
}
.toast.error {
  border-left-color: var(--pv-error);
}
.toast.info {
  border-left-color: var(--pv-info);
}
.toast-ico {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}
.toast.success .toast-ico {
  color: var(--pv-success);
}
.toast.warning .toast-ico {
  color: var(--pv-warning);
}
.toast.error .toast-ico {
  color: var(--pv-error);
}
.toast.info .toast-ico {
  color: var(--pv-info);
}
.toast-text {
  flex: 1;
  font-size: 13px;
  color: var(--pv-text);
}
.toast-undo {
  background: var(--pv-primary);
  color: #fff;
  border: 0;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.toast-close {
  background: transparent;
  border: 0;
  color: var(--pv-faint);
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
}
.pv-toast-enter-active,
.pv-toast-leave-active {
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.pv-toast-enter-from {
  opacity: 0;
  transform: translateX(40px);
}
.pv-toast-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.95);
}

@media (max-width: 900px) {
  .pv-side {
    width: 64px;
    flex: 0 0 64px;
  }
  .brand-text,
  .nav-title,
  .nav-label,
  .nav-badge,
  .soon-tag,
  .side-foot {
    display: none;
  }
  .nav-item {
    justify-content: center;
  }
  .search input {
    width: 120px;
  }
}
</style>
