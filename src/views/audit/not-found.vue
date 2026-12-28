<script setup lang="ts">
// 20261227-chenweihua：内控审计子系统 404 页（未知 /audit/** 路由留在审计独立壳层内渲染）。
// 路由：routes/index.ts 中 audit 父路由最后一个子路由 audit_not_found（:pathMatch(.*)*）。
// 只读页：不修改任何业务数据；提供返回工作台 / 打开导航搜索 / 返回上一页三个出口与常用入口快捷链接，
// 6 个视角按 isItemAllowed 过滤快捷入口，明暗主题与响应式沿用壳层与 --pv-* 变量。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import AuditStatePanel from './components/AuditStatePanel.vue';
import { AUDIT_LEGACY_REDIRECTS, AUDIT_NAV_ALL, type AuditNavItem } from './nav';
import { useAuditI18n, useAuditRole } from './locales';

const route = useRoute();
const router = useRouter();
const { messages, tNav } = useAuditI18n();
const { isItemAllowed } = useAuditRole();

/** 快捷入口候选（按当前视角过滤，保证 6 个视角都有可用出口） */
const QUICK_PATHS = ['dashboard', 'risk/list', 'deficiency/list', 'special/center'];

const relPath = computed(() =>
  String(route.path ?? '')
    .replace(/^\/?audit\/?/, '')
    .replace(/^\/+|\/+$/g, '')
);

/** 旧地址重定向命中时只显示加载态，避免闪现 404（外壳 watcher 会立即 replace 到新地址） */
const redirecting = computed(() => Boolean(AUDIT_LEGACY_REDIRECTS[relPath.value]));

const requestedPath = computed(() => {
  const full = route.fullPath || route.path || '';
  return full.length > 160 ? `${full.slice(0, 160)}…` : full;
});

const quickLinks = computed<AuditNavItem[]>(() =>
  QUICK_PATHS.map(p => AUDIT_NAV_ALL.find(n => n.path === p)).filter(
    (n): n is AuditNavItem => n !== undefined && isItemAllowed(n)
  )
);

function goWorkbench(): void {
  // 20261227-W5：404 页返回 AI 原生工作台
  router.push('/audit/workspace');
}

function goBack(): void {
  if (typeof window !== 'undefined' && window.history.length > 1) router.back();
  else goWorkbench();
}

/** 打开命令面板/导航：优先聚焦 Ctrl+K 命令入口，回退侧栏首个可交互控件 */
function focusMenuSearch(): void {
  const el =
    document.querySelector<HTMLElement>('[data-testid="side-command-trigger"]') ||
    document.querySelector<HTMLElement>('.audit-side input, .audit-side a[href], .audit-side button');
  if (!el) {
    goWorkbench();
    return;
  }
  el.focus({ preventScroll: false });
  el.scrollIntoView({ block: 'nearest' });
}
</script>

<template>
  <AuditPage :title="messages.state.notFoundTitle">
    <AuditStatePanel v-if="redirecting" class="audit-redirecting" type="info" :description="messages.actions.loading" />
    <AuditStatePanel
      v-else
      class="audit-not-found"
      type="info"
      :title="messages.state.notFoundTitle"
      :description="messages.state.notFoundDesc"
    >
      <p class="anf-path">
        <span class="anf-path-label">{{ messages.state.notFoundPathLabel }}</span>
        <code class="anf-path-value">{{ requestedPath }}</code>
      </p>
      <div class="anf-actions">
        <NButton type="primary" @click="goWorkbench">{{ messages.state.backHome }}</NButton>
        <NButton @click="focusMenuSearch">{{ messages.state.notFoundOpenMenu }}</NButton>
        <NButton quaternary @click="goBack">{{ messages.state.notFoundBackPrev }}</NButton>
      </div>
      <div class="anf-quick">
        <span class="anf-quick-title">{{ messages.state.notFoundQuickTitle }}</span>
        <!-- 20261227-W5：快捷路径包含 AI 工作台（workspace 不在旧 nav 数据中，单独给出） -->
        <NButton
          size="small"
          type="primary"
          quaternary
          data-testid="not-found-workspace"
          @click="goWorkbench"
        >
          {{ messages.sidebar.workspace }}
        </NButton>
        <NButton
          v-for="item in quickLinks"
          :key="item.path"
          size="small"
          quaternary
          @click="router.push(`/audit/${item.path}`)"
        >
          {{ tNav(item) }}
        </NButton>
      </div>
    </AuditStatePanel>
  </AuditPage>
</template>

<style scoped>
.audit-not-found {
  flex: 1 0 auto;
  min-height: 360px;
}
.anf-path {
  flex: 1 0 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 0;
  min-width: 0;
  font-size: 13px;
  color: var(--pv-text-2);
}
.anf-path-label {
  color: var(--pv-muted);
}
.anf-path-value {
  padding: 2px 8px;
  max-width: 100%;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
  line-height: 1.6;
  word-break: break-all;
}
.anf-actions {
  flex: 1 0 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.anf-quick {
  flex: 1 0 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px dashed var(--pv-border-soft);
}
.anf-quick-title {
  margin-right: 2px;
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 640px) {
  .audit-not-found {
    padding: 28px 12px;
  }
}
</style>
