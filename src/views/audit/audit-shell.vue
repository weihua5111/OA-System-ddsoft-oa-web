<script setup lang="ts">
// 20261225-chenweihua：内控审计独立子系统外壳（父路由常驻组件 → 侧栏 + 顶栏 + 内容路由出口）。
// 手法同 /crm（crm-shell.vue）与 /partner（partner-shell.vue）：子页只换内容区，跳转不重建整壳；
// 演示数据 / 后台接口的一键切换与主题抽屉都收在顶栏。视图登记见 store/modules/route/extended-views.ts。
import { computed, defineAsyncComponent, nextTick, onScopeDispose, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NButton, NConfigProvider, NSelect } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { registerAiFloatingProvider } from '@/views/_business/ai/embed/floatingProvider';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';
import { backendReady, demoMode } from './demo/mode';
import { dataEpoch, ensureAuditData, toggleAuditDemo } from './demo/source';
import AuditSidebar from './shell/AuditSidebar.vue';
import TraditionalAuditSidebar from './shell/TraditionalAuditSidebar.vue';
import AuditTopbar from './shell/AuditTopbar.vue';
import AllToolsDrawer from './shell/AllToolsDrawer.vue';
import CommandPalette from './workspace/CommandPalette.vue';
import AuditCopilot from './components/copilot/AuditCopilot.vue';
import AuditErrorBoundary from './components/AuditErrorBoundary.vue';
import AuditStatePanel from './components/AuditStatePanel.vue';
import { copilotUi, openCopilot, requestCreateTask } from './components/copilot/copilot-ui';
import { AUDIT_LEGACY_REDIRECTS, AUDIT_NAV_ALL } from './nav';
import { formatMessage, useAuditI18n, useAuditRole } from './locales';
import { buildAuditPageContext } from './ai/context';
import {
  TRADITIONAL_DIRECTORY_PATH,
  aiPathForTraditionalPath,
  isTraditionalPath,
  traditionalRelFromPath
} from './traditional/fallback';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

// 与伙伴域/CRM 同口径：small/medium 控件高度压到 30px，检索条按钮与输入框同高
const auditThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  },
  // 表头与单元格口径统一由外壳注入，避免各页面通过 :deep 下钻 Naive UI 内部
  DataTable: {
    fontSizeMedium: '12px',
    thPaddingMedium: '10px 8px',
    tdPaddingMedium: '10px 8px',
    thFontWeight: '600',
    thTextColor: 'rgb(var(--base-text-color) / 0.55)',
    thColor: 'rgb(var(--base-text-color) / 0.045)',
    tdTextColor: 'rgb(var(--base-text-color) / 0.72)'
  }
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const { messages, tPath, tRole } = useAuditI18n();
const { role, roleOptions, setRole, isItemAllowed, resolveNavByPath } = useAuditRole();

const contentEl = ref<HTMLElement | null>(null);
const announce = ref('');

// 20261227-L5：顶栏面包屑 / document.title 随语言与路由即时切换；中文回退 route.meta.title
const isWorkspaceRoute = computed(() => route.path === '/audit/workspace' || route.name === 'audit_workspace');

// 20261228-AUDIT-FALLBACK：显式传统视图（兜底）路径。仅由用户显式入口或直接访问 /audit/traditional/** 进入，
// 不读取 audit-view-mode 等 localStorage 历史偏好，也不参与默认 /audit/** 的自动重定向。
const isTraditionalRoute = computed(() => isTraditionalPath(route.path));
const isTraditionalDirectory = computed(() => isTraditionalRoute.value && traditionalRelFromPath(route.path) === '');

/**
 * 「返回 AI 原生」目标解析：
 * - 正常旧页 /audit/traditional/<rel> → /audit/<rel>，保留 route.query；
 * - 目录页、/audit/traditional/workspace、或 AI 路由无法匹配
 *   （resolved.name 为 audit_not_found / audit_traditional_* / 空）时回 /audit/workspace。
 */
const backAiTarget = computed(() => {
  const workspaceTarget = { path: '/audit/workspace' };
  if (!isTraditionalRoute.value) return workspaceTarget;
  const candidate = aiPathForTraditionalPath(route.path);
  if (candidate === '/audit/workspace') return workspaceTarget;
  const resolved = router.resolve(candidate);
  const resolvedName = resolved?.name;
  const unmatched =
    !resolvedName || resolvedName === 'audit_not_found' || String(resolvedName).startsWith('audit_traditional_');
  if (unmatched) return workspaceTarget;
  return { path: candidate, query: { ...route.query } };
});

function backToAiNative(): void {
  router.push(backAiTarget.value).catch(() => undefined);
}

function goTraditionalDirectory(): void {
  if (route.path === TRADITIONAL_DIRECTORY_PATH) return;
  router.push(TRADITIONAL_DIRECTORY_PATH).catch(() => undefined);
}

const pageTitle = computed(() => {
  // 20261228-AUDIT-FALLBACK：传统路径标题——目录页固定「传统视图（兜底）」；
  // 旧页尽量沿用原导航项/路由标题并追加后缀，取不到时回退相对路径。
  if (isTraditionalRoute.value) {
    const rel = traditionalRelFromPath(route.path);
    const suffix = messages.value.sidebar.traditionalFallback;
    if (!rel) return suffix;
    const legacy = AUDIT_LEGACY_REDIRECTS[rel];
    const target = legacy && !legacy.external ? legacy.to : rel;
    const item = resolveNavByPath(target) || resolveNavByPath(rel);
    let base = item ? tPath(item.path, item.title) : (route.meta.title as string) || rel;
    // A 的传统路由表可能已在 meta.title 末尾追加同语义后缀（中英文），拼接前先去除避免重复
    base = base.replace(/\s*·\s*(?:传统视图（兜底）|Traditional view \(fallback\))$/i, '');
    return `${base} · ${suffix}`;
  }
  // 20261227-W5：AI 原生工作台标题走 i18n
  if (isWorkspaceRoute.value) return messages.value.workspace.title;
  // 未知 /audit/** 兜底页：标题走审计 i18n（中/英随语言切换），不取 route.meta.title 的中文静态文案
  if (route.name === 'audit_not_found') return messages.value.state.notFoundTitle;
  const rel = normalizeAuditRel(route.path);
  if (rel) {
    const legacy = AUDIT_LEGACY_REDIRECTS[rel];
    const target = legacy && !legacy.external ? legacy.to : rel;
    const item = resolveNavByPath(target) || resolveNavByPath(rel);
    if (item) return tPath(item.path, (route.meta.title as string) || item.title);
  }
  return (route.meta.title as string) || messages.value.brand.title;
});

// 20261227-L5：路由级视角权限。未登记进 nav.ts 的路径（详情页/AI 中心/404 等）不拦截，
// 保持既有路由与 404 行为；仅当能定位到导航项且其分组对当前视角不可见时展示无权限状态卡。
const permission = computed(() => {
  // 20261228-AUDIT-FALLBACK：显式传统视图（兜底）始终可达，不参与 AI 导航视角权限判定
  if (isTraditionalRoute.value) return { allowed: true, item: undefined };
  if (route.path === '/audit' || route.path === '/audit/') return { allowed: true, item: undefined };
  // 20261227-W5：AI 原生工作台对全部 6 视角开放（角色差异在工作台内部适配）
  if (isWorkspaceRoute.value) return { allowed: true, item: undefined };
  // 未知 /audit/** 的 404 兜底页（audit_not_found）始终可达，不参与视角权限判定
  if (route.name === 'audit_not_found') return { allowed: true, item: undefined };
  const rel = normalizeAuditRel(route.path);
  if (!rel) return { allowed: true, item: undefined };
  const legacy = AUDIT_LEGACY_REDIRECTS[rel];
  if (legacy?.external) return { allowed: true, item: undefined };
  const targetRel = legacy && !legacy.external ? legacy.to : rel;
  const item = resolveNavByPath(targetRel) || resolveNavByPath(rel);
  if (!item) return { allowed: true, item: undefined };
  return { allowed: isItemAllowed(item), item };
});

const forbiddenDesc = computed(() => formatMessage(messages.value.state.forbiddenDesc, { role: tRole(role.value) }));

// 20261227-L5：未匹配的 /audit 子路由兜底提示。
// 20261227 更新：未知 /audit/** 已由 routes/index.ts 的 audit_not_found 子路由（:pathMatch(.*)*）接管，
// 在壳层内渲染 not-found.vue（.audit-not-found）；本分支仅保留作防御性兜底（仅匹配到父壳层、无子路由时）。
const routeMissing = computed(() => {
  // 20261228-AUDIT-FALLBACK：传统路径由传统路由/目录页自行渲染，壳层不显示 AI 404 状态卡
  if (isTraditionalRoute.value) return false;
  if (route.name === 'audit_not_found') return false;
  if (isWorkspaceRoute.value) return false;
  if (route.path === '/audit' || !route.path.startsWith('/audit/')) return false;
  if (!permission.value.allowed) return false;
  const rel = normalizeAuditRel(route.path);
  if (!rel || AUDIT_LEGACY_REDIRECTS[rel]) return false;
  if (resolveNavByPath(rel)) return false;
  return route.matched.length <= 1;
});

watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
      announce.value = formatMessage(messages.value.live.routeChanged, { title: pageTitle.value });
      if (typeof document !== 'undefined') {
        document.title = `${pageTitle.value} - ${messages.value.brand.title}`;
      }
    });
  },
  { immediate: true }
);

function focusMain(): void {
  contentEl.value?.focus();
}

function goWorkbench(): void {
  // 20261227-W5：壳层内所有「返回工作台」统一回到 AI 原生工作台
  router.push('/audit/workspace');
}

function openTheme(): void {
  appStore.themeDrawerVisible = true;
}

async function onToggleDemo(on: boolean): Promise<void> {
  await toggleAuditDemo(on);
}

// 演示态是同步播种，必须在 setup 里执行：外壳作为父路由时，子页 mounted 早于外壳 mounted
ensureAuditData();

// 20261226-chenweihua：注册内控审计页面上下文（module/namespace/dataSource/actualData/工具清单）
// 与 audit 命名空间页面动作，供全局悬浮助手与 Audit Copilot 后端态共享。
function normalizeAuditRel(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/^\/?audit\/?/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}

// 20261227：信息架构 v2 —— 重复页面旧路由保留兼容，统一重定向到新 Hub 的对应页签。
// 放在外壳监听而非删改原路由，既能覆盖浏览器直达/书签/跨模块链接，也保留原有 302 条路由注册不破坏引用。
watch(
  () => route.path,
  path => {
    // 20261228-AUDIT-FALLBACK：显式传统视图路径跳过旧地址 → AI 原生重定向 watcher
    if (isTraditionalPath(path)) return;
    if (path !== '/audit' && !path.startsWith('/audit/')) return;
    const rel = normalizeAuditRel(path);
    const legacy = AUDIT_LEGACY_REDIRECTS[rel];
    if (!legacy) return;
    const query = legacy.external ? { ...route.query } : { ...route.query, ...(legacy.tab ? { tab: legacy.tab } : {}) };
    router.replace({ path: legacy.external ? legacy.to : `/audit/${legacy.to}`, query });
  },
  { immediate: true }
);

function findAuditNav(args: Record<string, unknown>): (typeof AUDIT_NAV_ALL)[number] | undefined {
  const rel = normalizeAuditRel(args.path ?? args.navPath ?? '');
  if (rel) {
    const legacy = AUDIT_LEGACY_REDIRECTS[rel];
    if (legacy?.external) return undefined;
    return AUDIT_NAV_ALL.find(n => n.path === (legacy ? legacy.to : rel));
  }
  const title = String(args.title ?? args.name ?? '').trim();
  if (title) return AUDIT_NAV_ALL.find(n => n.title === title) || AUDIT_NAV_ALL.find(n => n.title.includes(title));
  const group = String(args.group ?? '').trim();
  if (group) return AUDIT_NAV_ALL.find(n => n.group === group);
  return undefined;
}

useAiPageBridge({
  context: () =>
    buildAuditPageContext({
      routePath: route.path,
      title: pageTitle.value,
      demoMode: demoMode.value,
      backendReady: backendReady.value
    }),
  actions: [
    {
      code: 'audit.open_entity',
      name: '打开审计页面',
      description:
        '跳转到内控审计菜单页面，参数：{"path":"risk/list"} 或 {"title":"风险库与评估"} 或 {"group":"CSA 与控制测试"}（仅限 /audit 菜单内已存在页面）',
      confirmText: '确认打开目标审计页面？',
      run: async args => {
        const nav = findAuditNav(args);
        if (!nav) throw new Error('未在内控审计菜单中找到目标页面');
        await router.push(`/audit/${nav.path}`);
        return `已打开「${nav.title}」`;
      }
    },
    {
      code: 'audit.apply_filter',
      name: '带筛选条件查看审计列表',
      description:
        '跳转到内控审计列表页并写入筛选 query（如 keyword/status/riskLevel/level/overdue），参数：{"path":"risk/list","riskLevel":"HIGH"}',
      confirmText: '确认按该条件打开审计列表？',
      run: async args => {
        const rel = normalizeAuditRel(args.path) || normalizeAuditRel(route.path);
        const nav = rel ? AUDIT_NAV_ALL.find(n => n.path === rel) : undefined;
        if (!nav) throw new Error('未在内控审计菜单中找到目标列表页');
        const allowed = [
          'keyword',
          'status',
          'riskLevel',
          'level',
          'source',
          'dimension',
          'overdue',
          'ownerName',
          'categoryId',
          'controlId',
          'schemeId',
          'ruleId',
          'isKey',
          'pageNum',
          'pageSize'
        ];
        const query: Record<string, string> = {};
        for (const key of allowed) {
          const val = args[key];
          if (val !== undefined && val !== null && String(val).trim() !== '') query[key] = String(val).trim();
        }
        await router.push({ path: `/audit/${nav.path}`, query });
        window.dispatchEvent(new CustomEvent('audit:ai-filter', { detail: { path: nav.path, query } }));
        return `已打开「${nav.title}」${Object.keys(query).length ? `并按条件筛选：${JSON.stringify(query)}` : ''}`;
      }
    },
    {
      code: 'audit.create_action',
      name: '发起内控审批/整改动作',
      description: '跳转到 AI 建议中心并发起新建 WRITE 审批任务，参数：{"scene":"风险应对"}（可选场景说明）',
      confirmText: '确认跳转到 AI 建议中心新建审计动作？',
      run: async args => {
        requestCreateTask(String(args.scene ?? '').trim());
        await router.push('/audit/copilot/suggestions');
        return '已打开发起入口，请确认后提交审批';
      }
    }
  ]
});

// 20261226-chenweihua：/audit 不再自建悬浮球与顶栏 AI 按钮，改为把全站唯一 AI 悬浮入口
// 接到审计 Copilot 抽屉；进入 /audit 时注册，离开外壳自动注销，回到主系统助手。
onScopeDispose(
  registerAiFloatingProvider({
    match: path => path === '/audit' || path.startsWith('/audit/'),
    open: () => openCopilot(),
    isOpen: () => copilotUi.open,
    allowAnonymous: true
  })
);
</script>

<template>
  <div class="audit-app page-root">
    <!-- L5 a11y：键盘用户首个 Tab 可见的跳转链接，直达主内容 landmark -->
    <a class="audit-skip-link" href="#audit-main" @click.prevent="focusMain">
      {{ messages.skip.toMain }}
    </a>

    <!-- 20261228-AUDIT-FALLBACK：传统路径渲染独立传统分组菜单壳；AI 六主入口 AuditSidebar 整体不挂载 -->
    <TraditionalAuditSidebar v-if="isTraditionalRoute" />
    <AuditSidebar v-else />

    <div class="audit-main">
      <AuditTopbar
        :title="pageTitle"
        :demo-mode="demoMode"
        :show-traditional-directory="!isTraditionalDirectory"
        @toggle-demo="onToggleDemo"
        @open-theme="openTheme"
        @back-ai="backToAiNative"
        @open-traditional-directory="goTraditionalDirectory"
      />

      <main
        id="audit-main"
        ref="contentEl"
        class="audit-content"
        :class="{ 'audit-content--workspace': isWorkspaceRoute }"
        role="main"
        tabindex="-1"
        :aria-label="messages.skip.mainLabel"
      >
        <NConfigProvider abstract :theme-overrides="auditThemeOverrides">
          <!-- L5 未匹配路由：友好提示 + 返回工作台（不改动既有 404/redirect 行为） -->
          <AuditStatePanel
            v-if="routeMissing"
            class="ap-body audit-not-found"
            type="info"
            :title="messages.state.notFoundTitle"
            :description="messages.state.notFoundDesc"
          >
            <NButton type="primary" @click="goWorkbench">{{ messages.state.backHome }}</NButton>
          </AuditStatePanel>

          <!-- L5 权限视角：当前视角不可见分组时展示友好状态卡（保留 .ap-body 容器与既有验收选择器） -->
          <AuditStatePanel
            v-else-if="!permission.allowed"
            class="ap-body audit-forbidden"
            type="forbidden"
            :description="forbiddenDesc"
          >
            <div class="forbidden-role">
              <label for="audit-forbidden-role" class="forbidden-label">
                {{ messages.state.currentRole }}
              </label>
              <NSelect
                id="audit-forbidden-role"
                v-model:value="role"
                class="forbidden-select"
                size="small"
                :consistent="true"
                :options="roleOptions"
                :aria-label="messages.state.switchRole"
              />
            </div>
            <NButton type="primary" @click="goWorkbench">{{ messages.state.backHome }}</NButton>
            <NButton @click="setRole('all')">{{ messages.state.allMenus }}</NButton>
          </AuditStatePanel>

          <!-- L5 异常恢复：渲染错误捕获 + 重试/刷新；key 带 dataEpoch：切换数据源后当前页重挂并重新取数 -->
          <AuditErrorBoundary v-else :reset-key="`${route.path}:${dataEpoch}`">
            <RouterView v-slot="{ Component, route: leafRoute }">
              <component :is="Component" :key="`${leafRoute.path}:${dataEpoch}`" />
            </RouterView>
          </AuditErrorBoundary>
        </NConfigProvider>
      </main>
    </div>

    <!-- L5 a11y：路由切换动态播报（视觉隐藏，aria-live polite） -->
    <div class="audit-live" aria-live="polite" role="status">{{ announce }}</div>

    <ThemeDrawer />

    <!-- 审计 Copilot 抽屉：由全站唯一的全局 AI 悬浮入口触发，315 个 /audit 页面常驻可用 -->
    <AuditCopilot />

    <!-- 20261227-W5：全壳层命令面板（Ctrl/Cmd+K）与「全部 AI 页面」目录抽屉，各只挂载一次 -->
    <CommandPalette />
    <AllToolsDrawer />
  </div>
</template>

<style>
.audit-app,
.audit-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.audit-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.audit-app ::-webkit-scrollbar-track {
  background: transparent;
}
.audit-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.audit-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}
.audit-app .n-data-table-th {
  white-space: nowrap;
}
.audit-app .dt.inner .n-data-table-th {
  background: transparent;
}
.audit-app .inner-dt .n-data-table-th {
  padding: 8px;
}
.audit-app .dt.cm2-th-compact .n-data-table-th {
  padding: 8px 6px;
}
.audit-app .dt.portal-th-compact .n-data-table-th {
  padding: 8px;
}
.audit-app .corr-dt .n-data-table-th {
  padding: 6px 8px;
  background: transparent;
  text-align: center;
}
.audit-app .dt.heat-dt .n-data-table-th {
  padding: 6px 4px;
  background: var(--pv-fill);
  text-align: center;
}
@media (prefers-reduced-motion: reduce) {
  .audit-app *,
  .audit-app *::before,
  .audit-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}

/*
  20261227-chenweihua：审计子系统所有 NTabs（Hub 页签 segment + 各页 line）统一为 AI 面板 .aip-tabs 胶囊按钮风格：
  未选中白底、选中主题色软底 + 主题色文字，宽度随内容固定不拉伸、圆角胶囊、文字居左。
  覆盖 Naive 默认分段/下划线样式（Naive 样式运行时注入且优先级较高，关键属性用 !important 兜底）。
*/
.audit-app .n-tabs .n-tabs-wrapper {
  justify-content: flex-start;
  gap: 4px;
}
.audit-app .n-tabs .n-tabs-tab-wrapper {
  flex: 0 0 auto !important;
  justify-content: flex-start !important;
}
/* 隐藏 Naive 自带滑块、页签间隙占位与下划线指示条，间距统一由 gap 控制 */
.audit-app .n-tabs .n-tabs-capsule,
.audit-app .n-tabs .n-tabs-tab-pad,
.audit-app .n-tabs .n-tabs-bar {
  display: none !important;
}
.audit-app .n-tabs .n-tabs-tab-wrapper .n-tabs-tab {
  width: auto !important;
  height: auto !important;
  min-height: 0 !important;
  justify-content: flex-start !important;
  margin: 0 !important;
  padding: 3px 10px !important;
  border: 1px solid transparent !important;
  border-radius: var(--pv-radius) !important;
  background: var(--pv-surface) !important;
  color: var(--pv-text-2) !important;
  font-size: 12px !important;
  font-weight: 400 !important;
  line-height: 1.6 !important;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.audit-app .n-tabs .n-tabs-tab-wrapper .n-tabs-tab:hover {
  background: var(--pv-fill) !important;
  color: var(--pv-text-2) !important;
}
.audit-app .n-tabs .n-tabs-tab-wrapper .n-tabs-tab.n-tabs-tab--active {
  background: var(--pv-primary-soft) !important;
  color: var(--pv-primary) !important;
  font-weight: 600 !important;
}
/* segment 类型（仅 Hub 页签在用）：去掉灰色轨道底，改为与 line 类型一致的分隔线 + 左对齐胶囊 */
.audit-app .n-tabs.n-tabs--segment-type .n-tabs-rail {
  justify-content: flex-start;
  gap: 4px;
  padding: 0 0 6px !important;
  border-bottom: 1px solid var(--pv-border);
  border-radius: 0 !important;
  background: transparent !important;
}
/* line 类型：保留底部细分隔线，补充与胶囊一致的底部间距 */
.audit-app .n-tabs.n-tabs--line-type .n-tabs-nav-scroll-content {
  padding-bottom: 6px;
}

/*
  20261225：共享表面类（对齐 partner-shell 的 .pv-panel 系列，规范 §4.1 / §4.2）。
  只挂在 .audit-app 作用域内，页面组件可直接套 class="pv-panel"，不必每页再抄一份 .panel；
  面板 16px 20px 内边距、6px 圆角、1px 浅边；标题 15px/600，标题下 1px 分隔线 + 12px 间距。
*/
.audit-app .pv-panel {
  min-width: 0;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
}
.audit-app .pv-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.audit-app .pv-panel-title {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.audit-app .pv-panel-extra {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.audit-app .pv-link {
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
}
.audit-app .pv-link:hover {
  text-decoration: underline;
}

/*
  20261227-chenweihua：审计端所有页面统计卡片统一为工作台 KPI 卡风格（对齐 pm/index OverviewKpis 的 button.kpi）：
  白底 + 10px 圆角 + 1px 细边 + 左侧 44px 图标块（四套语义图标轮换）+ 右上角 104px 半透明色圆（四色轮换，不全一样）
  + hover 描边/浮起；文案层级为标签 13px、数值 30px/600、副指标 12px。
  以全局 .audit-app 前缀覆盖各页 scoped 的旧卡片样式，不改页面模板。
*/
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  ) {
  --sc: var(--pv-primary);
  position: relative;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  grid-template-rows: auto auto auto;
  align-content: center;
  align-items: start;
  column-gap: 12px;
  padding: 18px;
  min-width: 0;
  overflow: hidden;
  text-align: left;
  background:
    radial-gradient(
      circle 52px at calc(100% + 18px) 18px,
      color-mix(in srgb, var(--sc) 10%, transparent) 99%,
      transparent 100%
    ),
    var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}
/* 左侧图标底块 */
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  )::before {
  content: '';
  /* 20261227-chenweihua：图标底块与字形统一相对卡片垂直居中，避免内容行数/换行不同导致底块位置漂移而图标错位 */
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  width: 44px;
  height: 44px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--sc) 12%, transparent);
}
/* 左侧图标字形（mask 着色，跟随 --sc） */
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  )::after {
  content: '';
  position: absolute;
  left: 29px;
  /* 20261227-chenweihua：与图标底块同一垂直中心（底块 left 18 + (44-22)/2 = 29） */
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  background: var(--sc);
  -webkit-mask-image: var(--kpi-ico);
  mask-image: var(--kpi-ico);
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: 22px 22px;
  mask-size: 22px 22px;
  pointer-events: none;
}
/* 四色 + 四图标轮换：右上角色圆与图标按第 1/2/3/4 张卡依次取主色/信息/警告/错误 */
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  ):nth-child(4n + 1) {
  --sc: var(--pv-primary);
  --kpi-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20V10M10 20V4M16 20v-8M22 20H2'/%3E%3C/svg%3E");
}
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  ):nth-child(4n + 2) {
  --sc: var(--pv-info);
  --kpi-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'/%3E%3Cpath d='M9 12l2 2 4-4'/%3E%3C/svg%3E");
}
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  ):nth-child(4n + 3) {
  --sc: var(--pv-warning);
  --kpi-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3l9 16H3z'/%3E%3Cpath d='M12 9v5M12 17h.01'/%3E%3C/svg%3E");
}
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  ):nth-child(4n + 4) {
  --sc: var(--pv-error);
  --kpi-ico: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 3h8l4 4v14H6z'/%3E%3Cpath d='M14 3v4h4M9 12h6M9 16h6'/%3E%3C/svg%3E");
}
/* 明确标了风险语义的卡片保持错误色 */
.audit-app .audit-main .kpi-grid > .kpi-card.kpi-danger,
.audit-app .audit-main .kpi-row > .kpi.kpi-danger {
  --sc: var(--pv-error);
}
/* 卡片左侧色条由统一图标块取代 */
.audit-app .audit-main .kpi-grid > .kpi-cell > .kpi-bar {
  display: none;
}
/* 20261227-chenweihua：统一所有表格【操作】列文字按钮容器的布局与左右间距。
   各页在 h() 渲染函数里写的 scoped .ops / .row-ops 样式不会命中 NDataTable 内部单元格，
   这里用全局规则同时兜底各页不同的容器类名与操作列 data-col-key 写法，避免按钮贴在一起。 */
.audit-app .audit-main :is(.ops, .row-ops, .ops-wrap, .ops-line, .ops-group, .ops-cell, .op-btns),
.audit-app
  .audit-main
  .n-data-table
  .n-data-table-td:is(
    [data-col-key='ops'],
    [data-col-key='op'],
    [data-col-key='operation'],
    [data-col-key='action'],
    [data-col-key='hitOps'],
    [data-col-key='__ops']
  )
  > div {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
}
/* 若操作列直接渲染按钮（无容器 div），用相邻按钮左间距兜底 */
.audit-app
  .audit-main
  .n-data-table
  .n-data-table-td:is(
    [data-col-key='ops'],
    [data-col-key='op'],
    [data-col-key='operation'],
    [data-col-key='action'],
    [data-col-key='hitOps'],
    [data-col-key='__ops']
  )
  > .n-button
  + .n-button {
  margin-left: 12px;
}
/* 文本层级与排布：标签第 1 行、数值第 2 行、副指标第 3 行，都在图标右侧 */
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  )
  > :is(.stat-label, .kpi-label, .kpi-k, .k-label) {
  grid-column: 2;
  grid-row: 1;
  margin: 0;
  font-size: 13px;
  line-height: 1.4;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  )
  > :is(.stat-num, .stat-value, .kpi-num, .kpi-value, .kpi-v, .k-num) {
  grid-column: 2;
  grid-row: 2;
  margin: 0;
  font-size: 30px;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  )
  > :is(.stat-sub, .kpi-sub, .kpi-s) {
  grid-column: 2;
  grid-row: 3;
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.4;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.audit-app
  .audit-main
  :is(
    .stats > .stat-card,
    .stats > .stat,
    .kpi-grid > .kpi-card:not(.kpi-def-card),
    .kpi-grid > .kpi-cell,
    .kpi-row > .kpi,
    .kpi-row > .kpi-card,
    .kpi-row > .kpi-cell,
    .kpi-row > .kpi-item,
    .kpis > .kpi,
    .kpis > .kpi-card
  ):hover {
  border-color: var(--sc);
}
/*
  20261227-chenweihua：主内容区铺满 main 高度，让审计端各页表格卡片（无论数据多少）都撑到底部：
  .audit-content 纵向 flex → 页面根节点撑满 → AuditPage(.ap-body) 与 NSpin 包装层逐级撑满 →
  含 NDataTable 的卡片（PanelCard/.card/.panel 等）拉伸为纵向 flex 容器，表格占满卡片剩余高度，分页条固定在卡片底部。
*/
.audit-app .audit-main .audit-content {
  display: flex;
  flex-direction: column;
}
.audit-app .audit-main .audit-content > * {
  flex: 1 0 auto;
  min-width: 0;
}
.audit-app .audit-main .ap-body {
  flex: 1 0 auto;
}
/* 整页内容由 NSpin 包裹时，让 spin 容器与内容层逐级撑满 */
.audit-app .audit-main .ap-body > .n-spin-container {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.audit-app .audit-main .ap-body > .n-spin-container > .n-spin-content {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/*
  仅拉伸包含表格的卡片，不影响统计卡、纯表单或提示卡片。
  20261227-chenweihua：用 :where 降低该规则特异性，避免覆盖页面自定义的 grid/flex 布局
  （如 biz-domain 的 .layout 左右分栏），页面自身的 display 声明仍可生效。
*/
:where(.audit-app .audit-main .ap-body, .audit-app .audit-main .ap-body > .n-spin-container > .n-spin-content)
  > :has(.n-data-table, .pager) {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
/* 卡片内部的 PanelCard 内容区 / NSpin 包装层继续撑满；表格自身占满剩余高度，分页条自然贴底 */
.audit-app .audit-main .ap-body :has(.n-data-table, .pager) .pc-body,
.audit-app .audit-main .ap-body :has(.n-data-table, .pager) > .n-spin-container,
.audit-app .audit-main .ap-body :has(.n-data-table, .pager) > .n-spin-container > .n-spin-content {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.audit-app .audit-main .ap-body :has(.n-data-table, .pager) .n-data-table {
  flex: 1 0 auto;
}
/*
 * 20261227-chenweihua：分页条固定在卡片底部。
 * 卡片 / NSpin 内容层已改为纵向 flex 并撑满视口剩余高度，margin-top:auto 会把分页条推到最底；
 * 同时覆盖仅用自定义列表（无 NDataTable）的页面，如 quality/kpi、rulebook/list。
 */
.audit-app .audit-main .ap-body .pager {
  margin-top: auto;
  flex-shrink: 0;
}

/* ===== 20261227-L5 可访问性：skip link / 动态播报 / 键盘焦点轮廓 ===== */
.audit-skip-link {
  position: fixed;
  left: 12px;
  top: -48px;
  z-index: 3000;
  padding: 8px 14px;
  border-radius: var(--pv-radius);
  /* L5 a11y：用正文/表面反转色，保证亮暗主题下均 ≥4.5:1（主色在暗色模式下配白字可能不足） */
  background: var(--pv-text);
  color: var(--pv-surface);
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  text-decoration: none;
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.12);
  transition: top 0.15s ease;
}
.audit-skip-link:focus-visible {
  top: 12px;
  outline: 2px solid #fff;
  outline-offset: 2px;
}
/* 视觉隐藏但保留给屏幕阅读器的 aria-live 播报区 */
.audit-live {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
/* 键盘导航统一清晰焦点轮廓；鼠标点击不触发 :focus-visible，不破坏现有外观 */
.audit-app :focus-visible {
  outline: 2px solid var(--pv-primary);
  outline-offset: 2px;
  border-radius: var(--pv-radius-sm);
}
.audit-app #audit-main:focus {
  outline: none;
}
.audit-app #audit-main:focus-visible {
  outline: 2px solid var(--pv-primary);
  outline-offset: -2px;
}
/* L5 a11y：暗色主题下分组标题回退到正文令牌，保证暗底对比度 ≥4.5:1。
   侧栏选中项（.nav-item.active）与工作台徽标 .pv-view__badge 保持同源：
   底色统一 --pv-primary-soft、文字色统一主题主色 --pv-primary，随主题色切换；
   暗色主题不再改写选中项文字色，避免按钮与徽标文字颜色不一致。 */
html.dark .audit-app .audit-side .nav-title {
  color: var(--pv-text-2);
}

/* ===== 20261227-L5 打印 / PDF 规范：隐藏壳层与操作区，仅输出页面主体 ===== */
@media print {
  .audit-app {
    display: block !important;
    height: auto !important;
    min-height: 0 !important;
    padding: 0 !important;
    overflow: visible !important;
    background: #fff !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  /* 仅保留 .audit-main，隐藏侧栏、skip link、live、Copilot 等直接子节点 */
  .audit-app > *:not(.audit-main) {
    display: none !important;
  }
  .audit-app .audit-main {
    display: block !important;
    height: auto !important;
    overflow: visible !important;
    background: #fff !important;
  }
  .audit-app .audit-top,
  .audit-app .ap-actions,
  .audit-app .ap-print-btn {
    display: none !important;
  }
  .audit-app .audit-content {
    overflow: visible !important;
    padding: 0 !important;
  }
  .audit-app .audit-main .ap-body {
    display: block !important;
    flex: none !important;
  }
  .audit-app .pv-panel,
  .audit-app .ap-body > * {
    break-inside: avoid;
  }
  @page {
    margin: 14mm 12mm;
  }
}
</style>

<style scoped>
.audit-app {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  --pv-warning: rgb(var(--warning-color));
  --pv-error: rgb(var(--error-color));
  --pv-info: rgb(var(--info-color));
  --pv-success: rgb(var(--success-color));
  --pv-surface: rgb(var(--container-bg-color));
  --pv-layout: rgb(var(--layout-bg-color));
  --pv-text: rgb(var(--base-text-color));
  --pv-text-2: rgb(var(--base-text-color) / 0.72);
  --pv-muted: rgb(var(--base-text-color) / 0.55);
  --pv-faint: rgb(var(--base-text-color) / 0.38);
  --pv-border: rgb(var(--base-text-color) / 0.12);
  --pv-border-soft: rgb(var(--base-text-color) / 0.08);
  --pv-fill: rgb(var(--base-text-color) / 0.045);
  /* 20261228-chenweihua：补齐工作台组件引用的令牌别名。
     之前 --pv-bg/--pv-hover/--pv-text-secondary 未定义，组件全部落到浅色兜底值
     （#f8fafc/#f1f5f9/#64748b），暗色主题下出现白块和低对比文字；改用主题色透出以随主题切换。 */
  --pv-bg: rgb(var(--base-text-color) / 0.045);
  --pv-hover: rgb(var(--base-text-color) / 0.08);
  --pv-text-secondary: rgb(var(--base-text-color) / 0.62);
  --pv-radius: 6px;
  --pv-radius-sm: 4px;

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
  padding: 12px;
  color: var(--pv-text);
  background: var(--pv-layout);
  font-family: inherit;
}
.audit-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--pv-layout);
}
.audit-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  /* 上/左 12px 与外框 .audit-app 的 12px 对齐；右侧交给外框留白；底部留 16px，滚到底部时最后一张卡片不贴边 */
  padding: 12px 0 16px 12px;
}
/* 20261227-W5：AI 工作台三栏自行管理滚动，内容区零内边距；工作台根节点 height:100%
   恰好铺满，不产生双滚动条；错误边界等非工作台内容仍可由 .audit-content 正常滚动。 */
.audit-app .audit-main .audit-content.audit-content--workspace {
  padding: 0;
}
.audit-app .audit-main .audit-content.audit-content--workspace > * {
  flex: 1 1 auto;
  min-height: 0;
}
.audit-app .audit-main .audit-content.audit-content--workspace .aeb-slot {
  display: contents;
}
/* L5 无权限状态卡：作为 .ap-body 撑满内容区，内部视角切换控件居中 */
.audit-forbidden {
  flex: 1 0 auto;
  min-height: 360px;
}
.forbidden-role {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  justify-content: center;
}
.forbidden-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.forbidden-select {
  width: 220px;
}
</style>
