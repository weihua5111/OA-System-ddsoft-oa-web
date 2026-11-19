<script setup lang="ts">
// 20261119-chenweihua：人事单页工作台（左导航+右内容，用户拍板「全部功能一个页面」形态）。
// 8 域分组导航（域按 view 码门控），右侧懒加载嵌入现有 55 页组件（零改动，经 extendedViews 单一 import 真源）；
// 选中态同步 URL query.page（刷新/分享保持），现有 /hr/* 路由保留作深链。
// 20261119-chenweihua：左导航样式照 PvPartnerSidebar（品牌区+分组 SVG 图标按钮+选中左竖条+徽标+--pv-* 主题变量），与伙伴管理一致。
import { computed, defineAsyncComponent, provide, ref, watch } from 'vue';
import { type LocationQueryRaw, useRoute, useRouter } from 'vue-router';
import { extendedViews } from '@/store/modules/route/extended-views';
import { hrCan } from './core/perms';
import { demoMode } from './demo/mode';
import { hdb } from './demo/store';
import HrWorkspaceTopbar from './components/hr-workspace-topbar.vue';
import { HR_NAV_DOMAINS, HR_WORKSPACE_DEFAULT_KEY, findPageByKey, findPageByPath } from './workspace/nav';

defineOptions({ name: 'HrWorkspace' });

const route = useRoute();
const router = useRouter();

// 20261119-chenweihua：嵌入态标记——hr-page 据此隐藏自带的演示开关/角色选择器，全局 chrome 由顶栏接管，避免重复。
provide('hrEmbedded', true);

/** 域可见性按 view 码门控（hrCan），无权域整组隐藏 */
const domains = computed(() => HR_NAV_DOMAINS.filter(d => hrCan(d.viewCode)));

/** 选中页须在可见域内，否则回落默认（防越权深链） */
function resolveKey(raw: unknown): string {
  const path = typeof raw === 'string' ? raw : '';
  const page = findPageByPath(path);
  if (page && domains.value.some(d => d.pages.some(p => p.key === page.key))) return page.key;
  const fallback = findPageByKey(HR_WORKSPACE_DEFAULT_KEY);
  return fallback && domains.value.some(d => d.pages.some(p => p.key === fallback.key))
    ? HR_WORKSPACE_DEFAULT_KEY
    : (domains.value[0]?.pages[0]?.key ?? HR_WORKSPACE_DEFAULT_KEY);
}

const activeKey = ref<string>(resolveKey(route.query.page));

/** 组件缓存：defineAsyncComponent 每键稳定一份，避免切换重渲染抖动 */
const componentCache = new Map<string, any>();
const activeComponent = computed(() => {
  const key = activeKey.value;
  if (!componentCache.has(key)) {
    const loader = extendedViews[key];
    componentCache.set(key, typeof loader === 'function' ? defineAsyncComponent(loader as any) : loader);
  }
  return componentCache.get(key);
});

function select(key: string): void {
  const page = findPageByKey(key);
  if (!page) return;
  activeKey.value = key;
  router.replace({ query: { ...route.query, page: page.path } });
}

/** 顶栏面包屑当前页名 */
const activeLabel = computed(() => findPageByKey(activeKey.value)?.label ?? '人事工作台');

/** 顶栏全局搜索：定位到花名册并把关键字写入 query.keyword（花名册据此预置过滤，同伙伴搜索→列表口径） */
function onSearch(raw: string): void {
  const keyword = raw.trim();
  const roster = findPageByKey(HR_WORKSPACE_DEFAULT_KEY);
  if (!roster || !domains.value.some(d => d.pages.some(p => p.key === roster.key))) return;
  activeKey.value = roster.key;
  const query: LocationQueryRaw = { ...route.query, page: roster.path };
  if (keyword) query.keyword = keyword;
  else delete query.keyword;
  router.replace({ query });
}

/** 浏览器前进/后退或外部改 query 时同步选中态 */
watch(
  () => route.query.page,
  q => {
    const next = resolveKey(q);
    if (next !== activeKey.value) activeKey.value = next;
  }
);

/** 侧栏徽标：取数据层既有口径（与伙伴侧栏一致，不另建统计），0 不显示 */
const badges = computed<Record<string, number>>(() => ({
  hr_core_roster: hdb.employees.length,
  hr_core_onboarding: hdb.onboardings.filter(o => o.status === 'draft' || o.status === 'pending').length,
  hr_core_talent: hdb.talents.length,
  hr_att_request: hdb.attRequests.filter(r => r.status === 'pending').length
}));

/** SVG 图标集：照 PvPartnerSidebar 的 24x24 stroke 路径 */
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
  scale: 'M12 3v18M7 21h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z',
  coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M14.5 9.5a3 3 0 0 0-4.2-.4L8.5 10.5v3h5v3l-1.8 1.4a3 3 0 0 1-4.2-.4',
  box: 'M21 8l-9-5-9 5 9 5 9-5M3 8v8l9 5 9-5V8M12 13v8',
  megaphone: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1M17 8a5 5 0 0 1 0 8M19.5 5a9 9 0 0 1 0 14',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  stamp: 'M5 22h14M6 18h12v-2a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2zM9 14V6a3 3 0 0 1 6 0v8',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  sync: 'M21 2v6h-6M3 22v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L21 8M20.5 15a9 9 0 0 1-14.9 3.4L3 16'
};

defineExpose({ select, onSearch, activeKey, activeLabel });
</script>

<template>
  <div class="hr-workspace">
    <aside class="hr-side">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 32 32" width="24" height="24">
            <circle cx="16" cy="8" r="4" fill="rgb(var(--primary-color))" />
            <path
              d="M8 26c0-4.4 3.6-8 8-8s8 3.6 8 8"
              stroke="rgb(var(--primary-color))"
              stroke-width="1.8"
              fill="none"
              opacity="0.5"
            />
          </svg>
        </div>
        <div class="brand-text">
          <strong>人事管理</strong>
          <span>HRM · 全生命周期</span>
        </div>
      </div>

      <nav class="nav">
        <div v-for="g in domains" :key="g.key" class="nav-group">
          <!-- 20261119-chenweihua：无标题域（置顶 HR驾驶舱）不渲染分组标题，按钮直接顶到导航最上方 -->
          <div v-if="g.label" class="nav-title">{{ g.label }}</div>
          <button
            v-for="p in g.pages"
            :key="p.key"
            class="nav-item"
            :class="{ active: activeKey === p.key }"
            @click="select(p.key)"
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
              <path :d="icons[p.icon]" />
            </svg>
            <span class="nav-label">{{ p.label }}</span>
            <span v-if="badges[p.key]" class="nav-badge">{{ badges[p.key] }}</span>
          </button>
        </div>
      </nav>

      <div v-if="demoMode" class="side-foot">
        <div class="demo-pill">
          <span class="pulse" />
          静态演示数据
        </div>
      </div>
    </aside>

    <div class="hr-main">
      <HrWorkspaceTopbar :title="activeLabel" @search="onSearch" />
      <main class="hr-content">
        <component :is="activeComponent" v-if="activeComponent" :key="activeKey" />
        <NEmpty v-else description="无可用页面" />
      </main>
    </div>
  </div>
</template>

<style scoped>
.hr-workspace {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-surface: rgb(var(--container-bg-color));
  --pv-text: rgb(var(--base-text-color));
  --pv-text-2: rgb(var(--base-text-color) / 0.72);
  --pv-muted: rgb(var(--base-text-color) / 0.55);
  --pv-faint: rgb(var(--base-text-color) / 0.38);
  --pv-border-soft: rgb(var(--base-text-color) / 0.08);
  --pv-border: rgb(var(--base-text-color) / 0.12);
  --pv-fill: rgb(var(--base-text-color) / 0.045);
  --pv-radius: 6px;
  --pv-warning: rgb(var(--warning-color));
  --pv-layout: rgb(var(--layout-bg-color));

  display: flex;
  flex-direction: row;
  flex: 1 1 0;
  height: 100%;
  min-height: 0;
  width: 100%;
  color: var(--pv-text);
}
.hr-main {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--pv-layout);
}
.hr-side {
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
.nav-item:hover {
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
  animation: hrPulse 1.8s infinite;
}
@keyframes hrPulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
  }
}
/* 20261119-chenweihua：右侧内容区整体做成卡片（容器底色+圆角+细边+浅投影），
   上/左留 12px 间隙，右侧贴齐视口不留边距（右角直角、去右边框），
   滚动仍在卡片内部，内页 height:100% 布局不受影响。
   20261119-chenweihua：底部边距去除（用户拍板）——margin/padding 下侧归零，内容直达视口底部。 */
.hr-content {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  margin: 12px 0 0 12px;
  padding: 16px 16px 0;
  box-sizing: border-box;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-right: none;
  border-radius: 8px 0 0 8px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 6%);
}
@media (max-width: 900px) {
  .hr-side {
    width: 64px;
    flex: 0 0 64px;
  }
  .brand-text,
  .nav-title,
  .nav-label,
  .nav-badge,
  .side-foot {
    display: none;
  }
  .nav-item {
    justify-content: center;
  }
}
</style>
