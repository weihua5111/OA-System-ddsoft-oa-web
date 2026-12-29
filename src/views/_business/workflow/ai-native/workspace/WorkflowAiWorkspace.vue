<script setup lang="ts">
/**
 * 流程模块 AI 原生工作台（/workflow/workflow/workspace）。
 * - 三栏：左任务/会话栏 + 中对话与块画布 + 右上下文检查器（拆分为 Topbar/Palette/ContextPanel 子组件）；
 * - 交互：欢迎语 + 快捷任务 + 输入框 + 最近任务；运行阶段、取消、重试；
 *   写操作 approvalCard 确认/审批/拒绝/取消全部经真实 runtime 与 Action Gateway；
 * - 兜底：顶栏「传统视图 / 全部流程页面」、块内 fallbackRoute、AI 开关关闭面板，
 *   经典 /workflow/** 页面与 /ai/workflow 原样保留，不依赖工作台初始化成功。
 * - 会话仅 UI 内存态（刷新可新建），不写业务事实、不写 localStorage。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import type { AgentRun } from '../agent/types';
import { createWorkflowModelRuntime } from '../agent/model-runtime';
import type { WorkflowApprovalActionPayload, WorkflowBlockAction } from '../blocks/types';
import WorkflowBlockRenderer from '../blocks/WorkflowBlockRenderer.vue';
import { listCapabilities } from '../capabilities/registry';
import { WORKFLOW_DEFAULT_CLASSIC_ROUTE, normalizeClassicRoute } from '../semantic/objects';
import { type CommandItem, WORKFLOW_QUICK_TASKS, buildWorkflowCommandItems } from './commandItems';
import WorkspaceContextPanel from './WorkspaceContextPanel.vue';
import WorkspacePalette from './WorkspacePalette.vue';
import WorkspaceSidebar from './WorkspaceSidebar.vue';
import WorkspaceTopbar from './WorkspaceTopbar.vue';
import { computeStageSteps, stageLabelOf, stageToneOf } from './presenters';

defineOptions({ name: 'WorkflowAiWorkspace' });

const route = useRoute();

/* ---------------- runtime 与状态 ---------------- */
const runtime = createWorkflowModelRuntime();
let unsubscribe: (() => void) | null = null;
const tick = ref(0);
const activeRunId = ref('');
const inputText = ref('');
const actionError = ref('');
const aiEnabled = ref(true);

/* ---------------- 响应式抽屉 ---------------- */
const narrow = ref(typeof window !== 'undefined' ? window.innerWidth < 1200 : false);
const sidebarOpen = ref(false);
const contextOpen = ref(false);
const contextDesktopOpen = ref(true);

/* ---------------- 命令面板 ---------------- */
const paletteOpen = ref(false);

const capabilities = listCapabilities();
const commandItems = computed<CommandItem[]>(() => buildWorkflowCommandItems(capabilities));

/* ---------------- 运行快照 ---------------- */
const recentRuns = ref<Array<{ id: string; title: string; prompt: string; status: string; updatedAt: string }>>([]);

function syncRuns(): void {
  recentRuns.value = [...runtime.getRuns()].reverse().map(run => ({
    id: run.id,
    title: run.prompt ? run.prompt.slice(0, 28) : '未命名任务',
    prompt: run.prompt,
    status: run.status,
    updatedAt: run.updatedAt
  }));
}

const activeRun = computed<AgentRun | null>(() => {
  // tick 驱动重算：runtime 原地突变 run 对象，浅拷贝生成新引用供子组件更新
  const revision = tick.value;
  if (revision < 0) return null;
  if (!activeRunId.value) return null;
  const run = runtime.getRun(activeRunId.value);
  if (!run) return null;
  return {
    ...run,
    plan: [...run.plan],
    events: [...run.events],
    blocks: [...run.blocks],
    sourceRefs: [...run.sourceRefs],
    approvals: run.approvals ? [...run.approvals] : run.approvals
  };
});

const activeStatus = computed(() => activeRun.value?.status || 'idle');
const TERMINAL = ['completed', 'failed', 'cancelled'];
const isBusy = computed(() => ['planning', 'calling', 'streaming', 'executing'].includes(activeStatus.value));
const canCancel = computed(() => Boolean(activeRun.value) && !TERMINAL.includes(activeStatus.value));
const canRetry = computed(() => Boolean(activeRun.value) && ['failed', 'cancelled'].includes(activeStatus.value));
const activePrompt = computed(() => activeRun.value?.prompt || '');
const activeBlocks = computed(() => activeRun.value?.blocks ?? []);
const activeError = computed(() => activeRun.value?.error ?? null);
const activeSummary = computed(() => activeRun.value?.summary || '');

const stageLabel = computed(() => stageLabelOf(activeStatus.value));
const stageTone = computed(() => stageToneOf(activeStatus.value));
const stageSteps = computed(() => computeStageSteps(activeStatus.value, (activeRun.value?.plan.length ?? 0) > 0));

/* ---------------- 运行控制 ---------------- */
function runPrompt(rawPrompt: string): void {
  const prompt = rawPrompt.trim();
  if (!prompt || !aiEnabled.value) return;
  actionError.value = '';
  if (isBusy.value) {
    actionError.value = '当前任务仍在执行，请等待完成或先取消后再发起新任务。';
    return;
  }
  inputText.value = '';
  paletteOpen.value = false;
  const pending = runtime.start(prompt, { routePath: route.fullPath });
  const created = runtime.getRuns().at(-1);
  if (created) activeRunId.value = created.id;
  tick.value += 1;
  syncRuns();
  pending
    .then(run => {
      if (run && !activeRunId.value) activeRunId.value = run.id;
      tick.value += 1;
      syncRuns();
    })
    .catch(error => {
      actionError.value = error instanceof Error ? error.message : String(error);
      tick.value += 1;
    });
}

function send(): void {
  if (!inputText.value.trim()) return;
  runPrompt(inputText.value);
}

function onInputKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    send();
  }
}

function onSelectRun(id: string): void {
  activeRunId.value = id;
  actionError.value = '';
  sidebarOpen.value = false;
  tick.value += 1;
}

function onNewTask(): void {
  activeRunId.value = '';
  inputText.value = '';
  actionError.value = '';
  sidebarOpen.value = false;
  tick.value += 1;
}

async function onCancel(): Promise<void> {
  if (!activeRun.value) return;
  actionError.value = '';
  try {
    await runtime.cancel(activeRun.value.id);
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : String(error);
  }
  tick.value += 1;
  syncRuns();
}

async function onRetry(): Promise<void> {
  if (!activeRun.value) return;
  actionError.value = '';
  try {
    const next = await runtime.retry(activeRun.value.id);
    activeRunId.value = next.id;
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : String(error);
  }
  tick.value += 1;
  syncRuns();
}

async function onApprovalAction(payload: WorkflowApprovalActionPayload): Promise<void> {
  if (!activeRun.value) return;
  const runId = activeRun.value.id;
  actionError.value = '';
  try {
    if (payload.proposalAction === 'confirm') await runtime.confirmProposal(runId);
    else if (payload.proposalAction === 'approve') await runtime.approveProposal(runId);
    else if (payload.proposalAction === 'reject') await runtime.rejectProposal(runId);
    else if (payload.proposalAction === 'cancel') await runtime.cancel(runId);
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : String(error);
  }
  tick.value += 1;
  syncRuns();
}

/**
 * 20261229-chenweihua：块内动作、命令面板等所有站内页面跳转统一走 goClassic，
 * 在新浏览器窗口以 _full=1 无导航模式打开，不覆盖当前工作台窗口。
 */
function goRoute(routePath: string | undefined): void {
  if (!routePath || !routePath.startsWith('/')) return;
  goClassic(routePath);
}

function onBlockAction(payload: { blockId: string; action: WorkflowBlockAction }): void {
  const action = payload.action;
  if (action.kind === 'ROUTE' && action.route) {
    goRoute(action.route);
    return;
  }
  if (action.kind === 'CAPABILITY' && action.capabilityId) {
    const capability = capabilities.find(item => item.id === action.capabilityId);
    runPrompt(capability?.title || action.capabilityId);
    return;
  }
  if (action.kind === 'ASK' && action.prompt) {
    runPrompt(action.prompt);
    return;
  }
  // 失败块内“重试”入口：与顶栏重试同一 runtime 通道（远端 runCode 走 POST retry，409 等错误进 actionError）。
  if (action.kind === 'RETRY') {
    onRetry();
  }
}

function onAsk(payload: { blockId: string; prompt: string }): void {
  runPrompt(payload.prompt);
}

/* ---------------- 兜底 / AI 开关 / 面板 ---------------- */
/**
 * 20261229-chenweihua：经典页面入口改为在新浏览器窗口打开并带上 _full=1（无导航全屏模式），
 * 不覆盖当前工作台页面；window.open 只传两个参数，避免浏览器按弹窗策略拦截。
 */
function goClassic(routePath?: string): void {
  const target = normalizeClassicRoute(routePath || WORKFLOW_DEFAULT_CLASSIC_ROUTE);
  const hashIndex = target.indexOf('#');
  const base = hashIndex >= 0 ? target.slice(0, hashIndex) : target;
  const hash = hashIndex >= 0 ? target.slice(hashIndex) : '';
  const url = `${window.location.origin}${base}${base.includes('?') ? '&' : '?'}_full=1${hash}`;
  window.open(url, '_blank');
}

function toggleAi(): void {
  aiEnabled.value = !aiEnabled.value;
  actionError.value = '';
}

function toggleContext(): void {
  if (narrow.value) contextOpen.value = !contextOpen.value;
  else contextDesktopOpen.value = !contextDesktopOpen.value;
}

function toggleSidebar(): void {
  sidebarOpen.value = !sidebarOpen.value;
}

/* ---------------- 命令面板 ---------------- */
function openPalette(): void {
  paletteOpen.value = true;
}

function closePalette(): void {
  paletteOpen.value = false;
}

function executeCommand(item: CommandItem): void {
  paletteOpen.value = false;
  if (item.kind === 'ROUTE' && item.route) goRoute(item.route);
  else if (item.kind === 'PROMPT' && item.prompt) runPrompt(item.prompt);
}

function onWindowKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (paletteOpen.value) closePalette();
    else openPalette();
    return;
  }
  if (event.key === 'Escape' && paletteOpen.value) closePalette();
}

function onWindowResize(): void {
  narrow.value = window.innerWidth < 1200;
  if (!narrow.value) {
    sidebarOpen.value = false;
    contextOpen.value = false;
  }
}

onMounted(() => {
  unsubscribe = runtime.subscribe(() => {
    tick.value += 1;
    syncRuns();
  });
  window.addEventListener('keydown', onWindowKeydown);
  window.addEventListener('resize', onWindowResize);
  syncRuns();
});

onBeforeUnmount(() => {
  if (unsubscribe) unsubscribe();
  unsubscribe = null;
  runtime.reset();
  window.removeEventListener('keydown', onWindowKeydown);
  window.removeEventListener('resize', onWindowResize);
});
</script>

<template>
  <div class="wfaw-root" :class="{ 'ctx-closed': !narrow && !contextDesktopOpen }" data-testid="workflow-ai-workspace">
    <WorkspaceTopbar @open-palette="openPalette" @toggle-sidebar="toggleSidebar" @toggle-context="toggleContext" />

    <div v-if="narrow && sidebarOpen" class="wfaw-mask" @click="sidebarOpen = false"></div>
    <div v-if="narrow && contextOpen" class="wfaw-mask" @click="contextOpen = false"></div>

    <!-- 左：任务/会话栏 -->
    <WorkspaceSidebar
      :recent-runs="recentRuns"
      :active-run-id="activeRunId"
      :open="sidebarOpen"
      @select="onSelectRun"
      @new-task="onNewTask"
    />

    <!-- 中：对话与块画布 -->
    <main class="wfaw-canvas">
      <template v-if="!aiEnabled">
        <section class="wfaw-ai-off" role="status">
          <h2>AI 入口已关闭</h2>
          <p>工作台不会发起任何 Action 调用；经典流程页面可完整办理全部业务。</p>
          <div class="wfaw-ai-off-actions">
            <button type="button" class="wfaw-top-btn" @click="goClassic()">打开传统视图</button>
            <button type="button" class="wfaw-top-btn" @click="toggleAi">重新开启 AI 入口</button>
          </div>
        </section>
      </template>

      <template v-else>
        <!-- 欢迎区 -->
        <section v-if="!activeRun" class="wfaw-welcome">
          <h1>你好，我可以帮你办理流程</h1>
          <p class="wfaw-welcome-sub">
            用自然语言描述任务：只读查询经真实
            <code>workflow.todo.list</code>
            等 Action 执行； 写操作经 Action Gateway 确认/审批；L3 动作只生成办理引导，回到经典页面人工确认。
          </p>
          <div class="wfaw-quick-grid">
            <button
              v-for="task in WORKFLOW_QUICK_TASKS"
              :key="task.id"
              type="button"
              class="wfaw-quick-btn"
              :data-quick-id="task.id"
              @click="runPrompt(task.prompt)"
            >
              <strong>{{ task.label }}</strong>
              <span>{{ task.hint }}</span>
            </button>
          </div>
          <ul class="wfaw-welcome-hints">
            <li>试试输入：「查看我的待办」「我已办 5 条」「查看流程详情 instId=…」</li>
            <li>「审批通过 / 驳回 / 转办 / 撤回」属于 L3 写操作，会引导到经典页面人工办理。</li>
            <li>
              按
              <code>Ctrl+K</code>
              打开命令面板，可搜索能力、快捷任务和全部传统页面。
            </li>
          </ul>
        </section>

        <!-- 运行区 -->
        <section v-if="activeRun" class="wfaw-run">
          <header class="wfaw-run-head">
            <div class="wfaw-run-prompt">
              <span class="wfaw-run-label">任务</span>
              <span class="wfaw-run-text">{{ activePrompt }}</span>
            </div>
            <div class="wfaw-run-status">
              <span class="wfaw-stage-badge" :class="`tone-${stageTone}`" data-testid="wfaw-stage">
                {{ stageLabel }}
              </span>
              <button v-if="canCancel" type="button" class="wfaw-top-btn" aria-label="取消当前任务" @click="onCancel">
                取消
              </button>
              <button
                v-if="canRetry"
                type="button"
                class="wfaw-top-btn"
                aria-label="重试当前任务"
                data-testid="wfaw-retry"
                @click="onRetry"
              >
                重试
              </button>
            </div>
          </header>

          <ol class="wfaw-stages" aria-label="运行阶段">
            <li v-for="step in stageSteps" :key="step.key" class="wfaw-stage" :class="`is-${step.state}`">
              <span class="wfaw-stage-dot" aria-hidden="true"></span>
              <span>{{ step.label }}</span>
            </li>
          </ol>

          <div class="wfaw-blocks" data-testid="wfaw-blocks">
            <WorkflowBlockRenderer
              v-for="block in activeBlocks"
              :key="block.id"
              :block="block"
              @block-action="onBlockAction"
              @ask="onAsk"
              @approval-action="onApprovalAction"
            />
            <p v-if="!activeBlocks.length && isBusy" class="wfaw-running-hint" role="status">
              正在理解请求并调用已登记能力，请稍候…
            </p>
          </div>

          <div v-if="activeError" class="wfaw-error" role="alert" data-testid="wfaw-error">
            <div class="wfaw-error-body">
              <strong>任务未完成：{{ activeError.code }}</strong>
              <span>{{ activeError.message }}</span>
            </div>
            <div class="wfaw-error-actions">
              <button
                v-if="activeError.retryable"
                type="button"
                class="wfaw-top-btn"
                aria-label="重试失败任务"
                @click="onRetry"
              >
                重试
              </button>
              <button type="button" class="wfaw-top-btn" aria-label="回传统视图办理" @click="goClassic()">
                打开传统视图
              </button>
            </div>
          </div>

          <p v-if="activeSummary" class="wfaw-summary" role="status">{{ activeSummary }}</p>
        </section>

        <!-- 输入区 -->
        <div class="wfaw-composer">
          <p v-if="actionError" class="wfaw-action-error" role="alert">{{ actionError }}</p>
          <div class="wfaw-composer-box">
            <textarea
              v-model="inputText"
              class="wfaw-input"
              rows="2"
              aria-label="输入流程任务"
              placeholder="例如：查看我的待办 / 我已办 5 条 / 查看流程详情 instId=… / 审批通过 taskId=…"
              @keydown="onInputKeydown"
            ></textarea>
            <button
              type="button"
              class="wfaw-send"
              :disabled="!inputText.trim() || isBusy"
              aria-label="发送任务"
              @click="send"
            >
              发送
            </button>
          </div>
          <div class="wfaw-composer-hint">
            <span>Enter 发送 · Shift+Enter 换行 · Ctrl+K 命令面板</span>
            <span>写操作不会自动执行，均由网关确认/审批后只执行一次</span>
          </div>
        </div>
      </template>
    </main>

    <!-- 右：上下文检查器 -->
    <WorkspaceContextPanel
      :run="activeRun"
      :planner-id="runtime.plannerId"
      :narrow="narrow"
      :panel-open="contextOpen"
      :desktop-open="contextDesktopOpen"
      @toggle="toggleContext"
      @route="goRoute"
    />

    <!-- 命令面板 -->
    <WorkspacePalette :open="paletteOpen" :items="commandItems" @close="closePalette" @execute="executeCommand" />
  </div>
</template>

<style src="./workflow-workspace.css"></style>
