<script setup lang="ts">
/**
 * 20261228 任务 D：/audit 全路由统一 AI 原生路由页（契约 §3.4）。
 *
 * 职责：
 * - 挂载 / routePath 变化时自动执行「【本页解读】<fullPath>」并渲染 AuditBlockRenderer 块画布；
 * - 快捷任务 chips、自然语言追问、运行阶段条 / 取消 / 失败重试 / 错误兜底；
 * - approvalCard 审批 confirm/approve/reject/cancel；块 ROUTE/ASK/CAPABILITY 动作校验分发；
 * - 始终使用本地 DemoAgentRuntime（经 workspace/runtime-client 适配层），不读 AI 开关、
 *   不 import 业务 demo store、不渲染旧业务页面；runtime 初始化失败仅内联报错 + 重试，不白屏。
 *
 * 边界：只新建本文件与同目录 AiNativePage*.vue / page-shell.ts，不改既有文件。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { AgentRun } from '../agent/types';
import type { AuditBlockLike, BlockEmitPayload } from '../blocks/types';
import type { ApprovalActionPayload, AskPayload } from '../blocks/contracts';
import { useAuditI18n, useAuditRole } from '../locales';
import {
  type AuditRuntimeLike,
  buildRunContext,
  getCachedAuditRuntime,
  initAuditRuntime,
  isRegisteredCapability,
  resolveRunStage
} from '../workspace/runtime-client';
import AiNativePageHeader from './AiNativePageHeader.vue';
import AiNativePageComposer from './AiNativePageComposer.vue';
import AiNativePageRunPanel from './AiNativePageRunPanel.vue';
import { PAGE_COPY, isRealAuditRoute, queryToRecord, resolveAskPrompt, resolvePageDescriptor } from './page-shell';

const props = defineProps<{
  /** 可选：显式传入路由路径（不含 query）；未传则使用 useRoute().path */
  routePath?: string;
}>();

defineOptions({ name: 'AiNativeRoutePage' });

const route = useRoute();
const router = useRouter();
const { locale, tPath } = useAuditI18n();
const { role } = useAuditRole();

const copy = computed(() => PAGE_COPY[locale.value] ?? PAGE_COPY['zh-CN']);

/* ---------------- 页面描述器（A 交付，异常时 page-shell 内兜底） ---------------- */
const effectivePath = computed(() => props.routePath || route.path);
const queryRecord = computed(() => queryToRecord(route.query));
const descriptor = computed(() => resolvePageDescriptor(effectivePath.value, queryRecord.value));
const displayTitle = computed(() => {
  if (locale.value !== 'en-US') return descriptor.value.title;
  return tPath(descriptor.value.routePath || descriptor.value.fullPath, descriptor.value.title);
});

/* ---------------- runtime 与 run 快照（对齐 AiNativeWorkspace tick 机制） ---------------- */
const runtime = ref<AuditRuntimeLike | null>(getCachedAuditRuntime());
const runtimeReady = ref(false);
const initError = ref('');
const runError = ref('');
const activeRunId = ref('');
const starting = ref(false);
const tick = ref(0);
let unsubscribe: (() => void) | null = null;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let loadSeq = 0;
let disposed = false;
let exportTipTimer: ReturnType<typeof setTimeout> | null = null;
let actionTipTimer: ReturnType<typeof setTimeout> | null = null;

const ACTIVE_STATUSES = ['planning', 'calling', 'streaming', 'executing'];

const activeRun = computed<AgentRun | null>(() => {
  const currentTick = tick.value;
  if (!activeRunId.value || !runtime.value || currentTick < 0) return null;
  const run = runtime.value.getRun(activeRunId.value);
  if (!run) return null;
  // runtime 原地突变 run 对象，浅拷贝 + 数组复制驱动响应式刷新（同工作台）。
  return {
    ...run,
    plan: run.plan ? [...run.plan] : run.plan,
    events: run.events ? [...run.events] : run.events,
    blocks: run.blocks ? [...run.blocks] : run.blocks,
    sourceRefs: run.sourceRefs ? [...run.sourceRefs] : run.sourceRefs,
    approvals: run.approvals ? [...run.approvals] : run.approvals
  } as AgentRun;
});

const blocks = computed<AuditBlockLike[]>(() => activeRun.value?.blocks ?? []);
const runStatus = computed(() => activeRun.value?.status ?? 'idle');
const running = computed(() => starting.value || ACTIVE_STATUSES.includes(runStatus.value));
const stageIndex = computed(() => resolveRunStage(activeRun.value));
const errorMessage = computed(() => runError.value || activeRun.value?.error?.message || initError.value || '');
const pending = computed(() => running.value && blocks.value.length === 0);

const approvalStateMap = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  const run = activeRun.value;
  if (!run) return map;
  const latest = run.approvals && run.approvals.length ? run.approvals[run.approvals.length - 1] : undefined;
  for (const block of run.blocks ?? []) {
    const dataState = (block.data as unknown as { state?: unknown } | undefined)?.state;
    if (typeof dataState === 'string') {
      map[block.id] = dataState;
    } else if (latest) {
      map[block.id] = latest.state;
    }
  }
  return map;
});

function bump() {
  tick.value += 1;
}

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

async function ensureRuntime(): Promise<AuditRuntimeLike | null> {
  if (runtime.value) {
    runtimeReady.value = true;
    return runtime.value;
  }
  try {
    const rt = await initAuditRuntime();
    if (disposed) return null;
    runtime.value = rt;
    runtimeReady.value = true;
    initError.value = '';
    if (!unsubscribe) {
      unsubscribe = rt.subscribe(() => bump());
    }
    return rt;
  } catch (error) {
    runtimeReady.value = false;
    initError.value = errorText(error, copy.value.initErrorFallback);
    return null;
  }
}

async function startRun(prompt: string, seq: number = loadSeq): Promise<void> {
  const text = prompt.trim();
  if (!text) return;
  runError.value = '';
  const rt = runtime.value ?? (await ensureRuntime());
  if (!rt || seq !== loadSeq || disposed) return;
  starting.value = true;
  try {
    const run = await rt.start(
      text,
      buildRunContext({
        role: role.value,
        routePath: descriptor.value.fullPath,
        locale: locale.value
      })
    );
    if (seq !== loadSeq || disposed) return;
    activeRunId.value = run.id;
    bump();
  } catch (error) {
    if (seq === loadSeq && !disposed) {
      runError.value = errorText(error, copy.value.initErrorFallback);
      bump();
    }
  } finally {
    if (seq === loadSeq) starting.value = false;
  }
}

/** 路由切换：重置当前 run 视图并自动执行本页解读（契约 §3.4）。 */
async function loadPage(): Promise<void> {
  loadSeq += 1;
  const seq = loadSeq;
  activeRunId.value = '';
  runError.value = '';
  initError.value = '';
  starting.value = false;
  bump();
  const rt = await ensureRuntime();
  if (seq !== loadSeq || disposed || !rt) return;
  await startRun(`【本页解读】${descriptor.value.fullPath}`, seq);
}

watch(
  effectivePath,
  () => {
    loadPage().catch(() => undefined);
  },
  { immediate: true }
);

onMounted(() => {
  pollTimer = setInterval(() => {
    const run = activeRun.value;
    if (run && [...ACTIVE_STATUSES, 'awaiting_confirm', 'awaiting_approval'].includes(run.status)) {
      bump();
    }
  }, 700);
});

onBeforeUnmount(() => {
  disposed = true;
  if (pollTimer) clearInterval(pollTimer);
  unsubscribe?.();
  if (exportTipTimer) clearTimeout(exportTipTimer);
  if (actionTipTimer) clearTimeout(actionTipTimer);
});

/* ---------------- 运行控制 / 审批 ---------------- */
async function onCancel(): Promise<void> {
  if (!runtime.value || !activeRunId.value) return;
  try {
    await runtime.value.cancel(activeRunId.value);
  } catch (error) {
    runError.value = errorText(error, copy.value.initErrorFallback);
  }
  bump();
}

async function onRetry(): Promise<void> {
  if (!runtime.value) {
    await loadPage();
    return;
  }
  if (activeRunId.value) {
    try {
      const run = await runtime.value.retry(activeRunId.value);
      if (run?.id) activeRunId.value = run.id;
    } catch (error) {
      runError.value = errorText(error, copy.value.initErrorFallback);
    }
  } else {
    await loadPage();
  }
  bump();
}

async function onApprovalAction(payload: ApprovalActionPayload): Promise<void> {
  const rt = runtime.value;
  const id = activeRunId.value;
  if (!rt || !id) return;
  try {
    if (payload.proposalAction === 'confirm') {
      await rt.confirmProposal(id);
    } else if (payload.proposalAction === 'approve') {
      await rt.approveProposal(id, '演示审计员');
    } else if (payload.proposalAction === 'reject') {
      await rt.rejectProposal(id, copy.value.rejectReason);
    } else if (payload.proposalAction === 'cancel') {
      await rt.cancel(id);
    }
  } catch (error) {
    runError.value = errorText(error, copy.value.initErrorFallback);
  }
  bump();
}

/* ---------------- 块动作 / 导出 / 追问 ---------------- */
const actionTip = ref('');
const exportTip = ref('');

function showActionTip(text: string) {
  actionTip.value = text;
  if (actionTipTimer) clearTimeout(actionTipTimer);
  actionTipTimer = setTimeout(() => {
    actionTip.value = '';
  }, 3600);
}

function showExportTip() {
  exportTip.value = copy.value.exportRecorded;
  if (exportTipTimer) clearTimeout(exportTipTimer);
  exportTipTimer = setTimeout(() => {
    exportTip.value = '';
  }, 2600);
}

async function onBlockAction(payload: BlockEmitPayload): Promise<void> {
  const action = payload.action;
  const kind = action?.kind ?? '';

  if (kind === 'ROUTE' && action?.route) {
    if (!isRealAuditRoute(router, action.route)) {
      showActionTip(copy.value.actionRouteMissing.replace('{route}', action.route));
      return;
    }
    router.push(action.route).catch(() => undefined);
    return;
  }

  if (kind === 'ASK') {
    const askPrompt = resolveAskPrompt(payload, action);
    if (askPrompt) {
      startRun(askPrompt).catch(() => undefined);
    } else {
      showActionTip(copy.value.actionUnknown);
    }
    return;
  }

  if (kind === 'CAPABILITY' && action) {
    const paramsCap = typeof action.params?.capabilityId === 'string' ? action.params.capabilityId : '';
    const capId = action.capabilityId ?? paramsCap;
    if (!capId || !(await isRegisteredCapability(capId))) {
      showActionTip(copy.value.actionCapabilityUnregistered.replace('{id}', capId || '-'));
      return;
    }
    startRun(`请使用审计能力 ${capId}（${action.label || capId}）执行对应任务，并给出结果与来源引用。`).catch(
      () => undefined
    );
    return;
  }

  showActionTip(copy.value.actionUnknown);
}

function onAsk(payload: AskPayload): void {
  if (payload?.prompt) startRun(payload.prompt).catch(() => undefined);
}

function onDraftExport(): void {
  // 块内已完成安全下载/打印，这里仅做页面级「已导出/已记录」提示。
  showExportTip();
}

function goWorkspace(): void {
  router.push('/audit/workspace').catch(() => undefined);
}
</script>

<template>
  <div
    class="anp-page"
    data-testid="ai-native-route-page"
    :data-page-path="descriptor.fullPath"
    :data-page-domain="descriptor.domain"
  >
    <AiNativePageHeader :descriptor="descriptor" :locale="locale" :display-title="displayTitle" @back="goWorkspace" />

    <AiNativePageComposer
      :quick-prompts="descriptor.quickPrompts"
      :running="running"
      :runtime-ready="runtimeReady"
      :locale="locale"
      @send="startRun"
    />

    <AiNativePageRunPanel
      :status="runStatus"
      :stage-index="stageIndex"
      :running="running"
      :error-message="errorMessage"
      :blocks="blocks"
      :pending="pending"
      :approval-state-map="approvalStateMap"
      :locale="locale"
      @cancel="onCancel"
      @retry="onRetry"
      @approval-action="onApprovalAction"
      @block-action="onBlockAction"
      @draft-export="onDraftExport"
      @ask="onAsk"
    />

    <Transition name="anp-tip">
      <div v-if="exportTip" class="anp-toast" role="status" data-testid="ai-native-page-export-tip">
        {{ exportTip }}
      </div>
    </Transition>
    <Transition name="anp-tip">
      <div v-if="actionTip" class="anp-toast anp-toast--warn" role="alert" data-testid="ai-native-page-action-tip">
        {{ actionTip }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.anp-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 1280px;
  min-width: 0;
  margin: 0 auto;
  padding: 4px 4px 24px;
  box-sizing: border-box;
}
.anp-toast {
  position: fixed;
  left: 50%;
  bottom: 32px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 32px);
  padding: 10px 16px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.92);
  color: #fff;
  font-size: 12px;
  line-height: 1.5;
  z-index: 2000;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.28);
  word-break: break-word;
}
.anp-toast--warn {
  background: rgba(180, 83, 9, 0.96);
}
.anp-tip-enter-active,
.anp-tip-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.anp-tip-enter-from,
.anp-tip-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(6px);
}
@media (max-width: 767px) {
  .anp-page {
    padding: 0 0 16px;
  }
  .anp-toast {
    bottom: 16px;
    border-radius: 12px;
  }
}
</style>
