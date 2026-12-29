<script setup lang="ts">
/**
 * 20261227-W5：AI 原生工作台根容器（规范 §7.2/§7.3/§10/§13）。
 *
 * 职责：
 * - 唯一与 agent runtime 交互的编排层（经 runtime-client 兼容包装），不 import
 *   任何业务 demo store；
 * - 三栏布局：左任务栏 260 / 中画布自适应 / 右上下文 320（可收起），平板抽屉、
 *   手机单列无横向溢出；
 * - 会话 UI 态仅内存保存（v1.1 B.1 白名单外不写 localStorage）；query.prompt 与 prompt-bus 两个入口；
 * - 审批流 confirm → approve / reject / cancel，全部经 runtime，失败不白屏；
 * - runtime 初始化异常或 AI 关闭时展示重试 + 打开全部 AI 页面目录，不阻断 AI 原生页面。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { AgentRun } from '../agent/types';
import { useAuditI18n, useAuditRole } from '../locales';
import { auditSideCollapsed } from '../shell/sidebar-bus';
import { type AuditRuntimeLike, buildRunContext, getCachedAuditRuntime, initAuditRuntime } from './runtime-client';
import { getRoleProfile } from './roles';
import { type WorkspaceSessionSummary, isAiDisabled, loadSessions, saveSessions, upsertSession } from './sessions';
import { workspacePromptRequest } from './prompt-bus';
import { useTraditionalView } from './useTraditionalView';
import type { WorkspaceApprovalAction, WorkspaceBlockAction, WorkspaceExportRecord } from './types';
import WorkspaceSidebar from './WorkspaceSidebar.vue';
import WorkspaceCanvas from './WorkspaceCanvas.vue';
import WorkspaceContextPanel from './WorkspaceContextPanel.vue';

defineOptions({ name: 'AuditAiNativeWorkspace' });

const route = useRoute();
const router = useRouter();
const { messages, locale } = useAuditI18n();
const { role } = useAuditRole();
// 20261228-AUDIT-FALLBACK：工作台错误兜底按钮进入显式传统视图，而非仅打开 AI 页面目录
const { goTraditionalFallback } = useTraditionalView();

const profile = computed(() => getRoleProfile(role.value));
const roleLabel = computed(() => messages.value.roles[role.value] ?? role.value);

/** 20261228-R4：主侧栏 6 入口共用 /audit/workspace，以 query.view 区分 AI 原生受控视图 */
const PRIMARY_VIEW_KEYS = ['workspace', 'tasks', 'objects', 'reports', 'governance', 'config'] as const;
type PrimaryViewKey = (typeof PRIMARY_VIEW_KEYS)[number];
const primaryView = computed<PrimaryViewKey>(() => {
  const view = String(route.query.view ?? 'workspace');
  return (PRIMARY_VIEW_KEYS as readonly string[]).includes(view) ? (view as PrimaryViewKey) : 'workspace';
});
const objectType = computed(() => String(route.query.type ?? 'risk'));

/* ---------------- runtime 状态 ---------------- */
const runtime = ref<AuditRuntimeLike | null>(getCachedAuditRuntime());
const runtimeReady = ref(false);
const initError = ref<string | null>(null);
let unsubscribe: (() => void) | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;

const aiDisabled = ref(
  isAiDisabled(route.fullPath.includes('?') ? route.fullPath.slice(route.fullPath.indexOf('?')) : undefined)
);

/* ---------------- 运行/会话/UI 状态 ---------------- */
const activeRunId = ref<string>('');
const tick = ref(0);
const sessions = ref<WorkspaceSessionSummary[]>(loadSessions());
const exportsList = ref<WorkspaceExportRecord[]>([]);
const sidebarMobileOpen = ref(false);
// R4：≤1440 笔记本宽度下四栏拥挤，上下文面板默认收起（用户仍可通过头部按钮展开）；
// ≤1199 时面板本身为右侧抽屉（见 WorkspaceContextPanel 媒体查询）。
const contextDesktopOpen = ref(typeof window === 'undefined' ? true : window.innerWidth >= 1440);
const contextMobileOpen = ref(false);
const historySummary = ref('');

const activeRun = computed<AgentRun | null>(() => {
  // tick 仅用于驱动 computed 重算（runtime 返回的是可变单例 run 对象，引用不变）。
  // 每次 tick 生成浅快照并复制数组，确保向 Canvas/ContextPanel 传递新 props 引用，
  // 否则子组件 computed 会缓存旧 status/审批态（runtime 原地突变不触发响应式）。
  const currentTick = tick.value;
  if (!activeRunId.value || !runtime.value || currentTick < 0) return null;
  const run = runtime.value.getRun(activeRunId.value);
  if (!run) return null;
  return {
    ...run,
    plan: run.plan ? [...run.plan] : run.plan,
    events: run.events ? [...run.events] : run.events,
    blocks: run.blocks ? [...run.blocks] : run.blocks,
    sourceRefs: run.sourceRefs ? [...run.sourceRefs] : run.sourceRefs,
    approvals: run.approvals ? [...run.approvals] : run.approvals
  } as AgentRun;
});

function bump() {
  tick.value += 1;
  syncSessionFromRun();
}

function syncSessionFromRun() {
  const run = activeRun.value;
  if (!run) return;
  const existing = sessions.value.find(item => item.id === activeRunId.value);
  const title = run.prompt ? run.prompt.slice(0, 28) : (existing?.title ?? messages.value.workspace.sessionUntitled);
  const next: WorkspaceSessionSummary = {
    id: activeRunId.value,
    title,
    prompt: run.prompt ?? existing?.prompt ?? '',
    runId: run.id,
    status: run.status,
    role: role.value,
    createdAt: existing?.createdAt ?? run.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  sessions.value = upsertSession(next);
}

async function initRuntime() {
  initError.value = null;
  if (aiDisabled.value) {
    runtimeReady.value = false;
    return;
  }
  try {
    const rt = await initAuditRuntime(true);
    runtime.value = rt;
    runtimeReady.value = true;
    if (!unsubscribe) {
      unsubscribe = rt.subscribe(() => bump());
    }
    bump();
  } catch (error) {
    runtimeReady.value = false;
    initError.value = error instanceof Error ? error.message : messages.value.workspace.error.runtimeUnavailable;
  }
}

/* ---------------- 启动/发送 ---------------- */
async function startRun(prompt: string) {
  const text = prompt.trim();
  if (!text) return;
  if (aiDisabled.value) return;
  if (!runtime.value) {
    await initRuntime();
    if (!runtime.value) return;
  }
  try {
    const previous = activeRun.value;
    if (previous && ['completed', 'failed', 'cancelled'].includes(previous.status)) {
      historySummary.value = summarizeRun(previous);
    }
    const context = buildRunContext({
      role: role.value,
      routePath: route.fullPath,
      locale: locale.value,
      historySummary: historySummary.value || undefined
    });
    const run = await runtime.value.start(text, context);
    activeRunId.value = run.id;
    sidebarMobileOpen.value = false;
    sessions.value = upsertSession({
      id: run.id,
      title: text.slice(0, 28),
      prompt: text,
      runId: run.id,
      status: run.status,
      role: role.value,
      createdAt: run.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    bump();
  } catch (error) {
    initError.value = error instanceof Error ? error.message : messages.value.workspace.error.runtimeUnavailable;
  }
}

function summarizeRun(run: AgentRun): string {
  const blockTitles = (run.blocks ?? [])
    .map(b => (b as { title?: string }).title)
    .filter(Boolean)
    .slice(0, 5)
    .join('；');
  return `上一轮任务：${run.prompt ?? ''}；状态：${run.status}；产出块：${blockTitles || '无'}`.slice(0, 600);
}

function onSend(prompt: string) {
  startRun(prompt).catch(() => undefined);
}

function onNewTask() {
  activeRunId.value = '';
  historySummary.value = '';
  sidebarMobileOpen.value = false;
}

function onSelectSession(id: string) {
  activeRunId.value = id;
  sidebarMobileOpen.value = false;
  bump();
}

/* ---------------- 运行控制 / 审批 ---------------- */
async function onCancel() {
  if (!runtime.value || !activeRunId.value) return;
  try {
    await runtime.value.cancel(activeRunId.value);
  } catch (error) {
    initError.value = error instanceof Error ? error.message : null;
  }
  bump();
}

async function onRetry() {
  if (!runtime.value) {
    await initRuntime();
    return;
  }
  if (activeRunId.value) {
    try {
      const run = await runtime.value.retry(activeRunId.value);
      if (run?.id) activeRunId.value = run.id;
    } catch (error) {
      initError.value = error instanceof Error ? error.message : null;
    }
  } else {
    await initRuntime();
  }
  bump();
}

async function onApprovalAction(action: WorkspaceApprovalAction) {
  if (!runtime.value || !activeRunId.value) return;
  const id = activeRunId.value;
  // W3 签名：approveProposal(runId, approver?: string)
  const approverName = '演示审计员';
  try {
    if (action.proposalAction === 'confirm') {
      await runtime.value.confirmProposal(id);
    } else if (action.proposalAction === 'approve') {
      await runtime.value.approveProposal(id, approverName);
    } else if (action.proposalAction === 'reject') {
      await runtime.value.rejectProposal(id);
    } else if (action.proposalAction === 'cancel') {
      await runtime.value.cancel(id);
    }
  } catch (error) {
    initError.value = error instanceof Error ? error.message : null;
  }
  bump();
}

function onBlockAction(_action: WorkspaceBlockAction) {
  // ROUTE / ASK / CAPABILITY 已在 WorkspaceCanvas 内处理；
  // 其余动作（如埋点/上下文记录）保留扩展点，不直接改业务数据。
}

function onDraftExport(record: WorkspaceExportRecord) {
  exportsList.value = [record, ...exportsList.value].slice(0, 30);
}

/* ---------------- 响应式抽屉 ---------------- */
function toggleSessions() {
  sidebarMobileOpen.value = !sidebarMobileOpen.value;
}
function toggleContext() {
  if (window.matchMedia('(max-width: 1199px)').matches) {
    contextMobileOpen.value = !contextMobileOpen.value;
  } else {
    contextDesktopOpen.value = !contextDesktopOpen.value;
  }
}
function closeContextDrawer() {
  contextMobileOpen.value = false;
}

/* ---------------- 外部入口：query.prompt / 命令面板 bus / AI 开关 ---------------- */
// 同值 prompt 只自动跑一次（挂载 + query watcher 双入口去重），运行后移除 query
const lastAutoPrompt = ref('');

function consumeQueryPrompt() {
  const prompt = route.query.prompt;
  if (typeof prompt !== 'string' || !prompt.trim()) return;
  const trimmed = prompt.trim();
  if (lastAutoPrompt.value === trimmed) return;
  lastAutoPrompt.value = trimmed;
  startRun(trimmed).catch(() => undefined);
  const query = { ...route.query };
  delete query.prompt;
  router.replace({ path: route.path, query }).catch(() => undefined);
}

watch(
  () => route.query.prompt,
  value => {
    if (typeof value === 'string' && value.trim()) {
      consumeQueryPrompt();
    } else {
      // query 已被消费并移除：重置同值去重，允许之后再次从命令面板/AI 页面带入相同 prompt
      lastAutoPrompt.value = '';
    }
  }
);

watch(workspacePromptRequest, request => {
  if (!request) return;
  if (request.role) role.value = request.role;
  startRun(request.prompt).catch(() => undefined);
});

watch(
  () => route.fullPath,
  fullPath => {
    aiDisabled.value = isAiDisabled(fullPath.includes('?') ? fullPath.slice(fullPath.indexOf('?')) : undefined);
    if (!aiDisabled.value && !runtimeReady.value) initRuntime().catch(() => undefined);
  }
);

watch(role, () => {
  // 角色切换后仅影响后续 run 的 context 与欢迎/快捷任务；不中断当前运行
});

/**
 * 显式进入 /audit/workspace 始终渲染 AI 工作台：
 * 规范 D-01 要求 /audit/workspace 是稳定直达入口，不能被历史视图偏好（audit-view-mode）改写跳转；
 * 视图切换只负责打开全部 AI 页面目录或返回工作台，不拦截用户之后显式访问工作台的深链/刷新。
 */
onMounted(() => {
  initRuntime().catch(() => undefined);
  consumeQueryPrompt();
  pollTimer = setInterval(() => {
    const run = activeRun.value;
    if (
      run &&
      ['planning', 'calling', 'streaming', 'executing', 'awaiting_confirm', 'awaiting_approval'].includes(run.status)
    ) {
      bump();
    }
  }, 700);
});

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer);
  unsubscribe?.();
  saveSessions(sessions.value);
});
</script>

<template>
  <div
    class="audit-workspace"
    data-testid="workspace-root"
    :class="{
      'audit-workspace--context-collapsed': !contextDesktopOpen,
      'audit-workspace--side-collapsed': auditSideCollapsed
    }"
  >
    <WorkspaceSidebar
      :sessions="sessions"
      :active-session-id="activeRunId"
      :mobile-open="sidebarMobileOpen"
      @new-task="onNewTask"
      @select-session="onSelectSession"
      @close-drawer="sidebarMobileOpen = false"
    />

    <div v-if="sidebarMobileOpen" class="ws-drawer-mask ws-drawer-mask--left" @click="sidebarMobileOpen = false" />

    <WorkspaceCanvas
      :run="activeRun"
      :quick-tasks="profile.quickTasks"
      :welcome="profile.welcome[locale]"
      :welcome-hint="profile.hint[locale]"
      :role-label="roleLabel"
      :ai-disabled="aiDisabled"
      :init-error="initError"
      :runtime-ready="runtimeReady && !aiDisabled"
      :context-open="contextDesktopOpen"
      :primary-view="primaryView"
      :object-type="objectType"
      @send="onSend"
      @cancel="onCancel"
      @retry="onRetry"
      @approval-action="onApprovalAction"
      @block-action="onBlockAction"
      @draft-export="onDraftExport"
      @open-traditional="goTraditionalFallback"
      @toggle-sessions="toggleSessions"
      @toggle-context="toggleContext"
      @retry-init="initRuntime"
    />

    <!-- 20261228-chenweihua：小屏抽屉打开时桌面态可能为收起（contextDesktopOpen=false），需同时判断 contextMobileOpen，否则面板不会渲染 -->
    <WorkspaceContextPanel
      v-if="contextDesktopOpen || contextMobileOpen"
      :run="activeRun"
      :exports="exportsList"
      :mobile-open="contextMobileOpen"
      :mode="runtime?.mode ?? activeRun?.meta?.mode ?? 'demo'"
      @close="contextDesktopOpen = false"
      @close-drawer="closeContextDrawer"
    />
    <div v-if="contextMobileOpen" class="ws-drawer-mask ws-drawer-mask--right" @click="closeContextDrawer" />
  </div>
</template>

<style scoped>
.audit-workspace {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 10px;
  width: 100%;
  height: 100%;
  min-height: 0;
  /* 20261228-chenweihua：展开态右侧与底部不留间距，左侧 10px、顶部 10px */
  padding: 10px 0 0 10px;
  box-sizing: border-box;
  overflow: hidden;
  background: var(--pv-layout, #f4f6fb);
}
/* 20261228-chenweihua：左侧「内控审计导航」收起后左右保留与上下一致的 12px 间距；展开态保持原间距 */
.audit-workspace.audit-workspace--side-collapsed {
  padding-left: 12px;
  padding-right: 12px;
}
.ws-drawer-mask {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 1250;
  background: rgba(15, 23, 42, 0.4);
}
@media (max-width: 1199px) {
  .audit-workspace {
    gap: 0;
    /* 20261228-chenweihua：窄屏同样保持右侧 0 间距，上下左 8px */
    padding: 8px 0 8px 8px;
  }
  /* 上下文面板仅 ≤1199 为抽屉 */
  .ws-drawer-mask--right {
    display: block;
  }
}
@media (max-width: 767px) {
  .audit-workspace {
    padding: 6px 0 6px 6px;
  }
  /* 20261228-chenweihua：任务栏抽屉仅用于手机（≤767），平板/桌面使用内联收起/展开 */
  .ws-drawer-mask--left {
    display: block;
  }
}
</style>
