<script setup lang="ts">
// 20261225-chenweihua：内控审计独立子系统外壳（父路由常驻组件 → 侧栏 + 顶栏 + 内容路由出口）。
// 手法同 /crm（crm-shell.vue）与 /partner（partner-shell.vue）：子页只换内容区，跳转不重建整壳；
// 演示数据 / 后台接口的一键切换与主题抽屉都收在顶栏。视图登记见 store/modules/route/extended-views.ts。
import { computed, defineAsyncComponent, nextTick, onScopeDispose, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { registerAiFloatingProvider } from '@/views/_business/ai/embed/floatingProvider';
import { useAiPageBridge } from '@/views/_business/ai/embed/pageBridge';
import { backendReady, demoMode } from './demo/mode';
import { dataEpoch, ensureAuditData, toggleAuditDemo } from './demo/source';
import AuditSidebar from './shell/AuditSidebar.vue';
import AuditTopbar from './shell/AuditTopbar.vue';
import AuditCopilot from './components/copilot/AuditCopilot.vue';
import { copilotUi, openCopilot, requestCreateTask } from './components/copilot/copilot-ui';
import { AUDIT_NAV } from './nav';
import { buildAuditPageContext } from './ai/context';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

// 与伙伴域/CRM 同口径：small/medium 控件高度压到 30px，检索条按钮与输入框同高
const auditThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const pageTitle = computed(() => (route.meta.title as string) || '内控审计');

const contentEl = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);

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

function findAuditNav(args: Record<string, unknown>): (typeof AUDIT_NAV)[number] | undefined {
  const rel = normalizeAuditRel(args.path ?? args.navPath ?? '');
  if (rel) return AUDIT_NAV.find(n => n.path === rel);
  const title = String(args.title ?? args.name ?? '').trim();
  if (title) return AUDIT_NAV.find(n => n.title === title) || AUDIT_NAV.find(n => n.title.includes(title));
  const group = String(args.group ?? '').trim();
  if (group) return AUDIT_NAV.find(n => n.group === group);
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
        const nav = rel ? AUDIT_NAV.find(n => n.path === rel) : undefined;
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
    <AuditSidebar />

    <div class="audit-main">
      <AuditTopbar :title="pageTitle" :demo-mode="demoMode" @toggle-demo="onToggleDemo" @open-theme="openTheme" />

      <main ref="contentEl" class="audit-content">
        <NConfigProvider abstract :theme-overrides="auditThemeOverrides">
          <!-- key 带 dataEpoch：切换数据源后当前页重挂并重新取数；仅 query 变化不重挂 -->
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="`${leafRoute.path}:${dataEpoch}`" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <ThemeDrawer />

    <!-- 审计 Copilot 抽屉：由全站唯一的全局 AI 悬浮入口触发，315 个 /audit 页面常驻可用 -->
    <AuditCopilot />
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
  border-radius: 999px !important;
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
</style>
